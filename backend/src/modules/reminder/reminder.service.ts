import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Booth } from '../../entities/booth.entity';
import { Contact } from '../../entities/contact.entity';
import { SMSService } from '../sms/sms.service';
import { BoothService } from '../booth/booth.service';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectQueue('reminders')
    private readonly reminderQueue: Queue,
    private readonly boothService: BoothService,
    private readonly smsService: SMSService,
    private readonly uploadService: UploadService,
  ) {}

  /**
   * Run reminder cycle - main entry point
   */
  async runReminderCycle() {
    this.logger.log('Starting reminder cycle');

    // Find all pending booths past cutoff
    const booths = await this.boothService.findPendingPastCutoff();

    this.logger.log(`Found ${booths.length} booths requiring reminders`);

    const results = [];

    for (const booth of booths) {
      const result = await this.processBoothReminder(booth);
      results.push(result);
    }

    const totalReminders = results.reduce((sum, r) => sum + r.workers_notified, 0);
    const totalL1 = results.reduce((sum, r) => sum + r.l1_notified, 0);
    const totalL2 = results.reduce((sum, r) => sum + r.l2_notified, 0);

    this.logger.log(
      `Reminder cycle complete: ${totalReminders} reminders, ${totalL1} L1 escalations, ${totalL2} L2 escalations`,
    );

    return {
      ok: true,
      processed: booths.length,
      reminders_sent: totalReminders,
      escalations_sent: totalL1 + totalL2,
      details: results,
    };
  }

  /**
   * Process reminder for a single booth
   */
  private async processBoothReminder(booth: Booth) {
    const newCycle = booth.reminder_cycle + 1;

    this.logger.log(`Processing booth ${booth.booth_uid}, cycle ${newCycle}`);

    let workers_notified = 0;
    let l1_notified = 0;
    let l2_notified = 0;

    // Generate upload link
    const uploadLink = await this.uploadService.generateUploadLink(booth.booth_uid);

    // 1. Always notify workers
    const workers = await this.contactRepository.find({
      where: {
        booth_id: booth.id,
        role: 'worker',
        active: true,
      },
      order: { priority: 'ASC' },
    });

    const template = `reminder_${newCycle}`;
    const message = this.formatReminderMessage(newCycle, booth.booth_uid, uploadLink);

    for (const worker of workers) {
      const result = await this.smsService.sendSMS(
        booth.id,
        worker.phone_e164,
        message,
        template,
        'worker',
      );

      if (result.success) {
        workers_notified++;
      }
    }

    // 2. Escalate to L1 if cycle >= 2
    if (newCycle >= 2) {
      const l1Contacts = await this.contactRepository.find({
        where: {
          booth_id: booth.id,
          role: 'l1_supervisor',
          active: true,
        },
      });

      const l1Message = this.formatEscalationMessage('l1', booth.booth_uid, uploadLink);

      for (const contact of l1Contacts) {
        const result = await this.smsService.sendSMS(
          booth.id,
          contact.phone_e164,
          l1Message,
          'escalation_l1',
          'escalation_l1',
        );

        if (result.success) {
          l1_notified++;
        }
      }
    }

    // 3. Escalate to L2 if cycle >= 3
    if (newCycle >= 3) {
      const l2Contacts = await this.contactRepository.find({
        where: {
          booth_id: booth.id,
          role: 'l2_manager',
          active: true,
        },
      });

      const l2Message = this.formatEscalationMessage('l2', booth.booth_uid, uploadLink);

      for (const contact of l2Contacts) {
        const result = await this.smsService.sendSMS(
          booth.id,
          contact.phone_e164,
          l2Message,
          'escalation_l2',
          'escalation_l2',
        );

        if (result.success) {
          l2_notified++;
        }
      }
    }

    // 4. Update booth reminder cycle
    await this.boothService.update(booth.id, {});
    // Note: You'll need to add reminder_cycle update to booth service
    // For now, direct update:
    await this.boothService['boothRepository'].update(booth.id, {
      reminder_cycle: newCycle,
      last_cycle_at: new Date(),
    });

    return {
      booth_uid: booth.booth_uid,
      cycle: newCycle,
      workers_notified,
      l1_notified,
      l2_notified,
    };
  }

  /**
   * Format reminder message
   */
  private formatReminderMessage(cycle: number, boothUid: string, link: string): string {
    const templates = {
      1: `Reminder 1/3: Form 17C Part I still pending for booth ${boothUid}. Upload now: ${link}`,
      2: `URGENT Reminder 2/3: Booth ${boothUid} Part I missing. Upload immediately: ${link}`,
      3: `FINAL Reminder 3/3: Booth ${boothUid} Part I CRITICAL. Act now: ${link}`,
    };

    return templates[cycle as keyof typeof templates] || templates[1];
  }

  /**
   * Format escalation message
   */
  private formatEscalationMessage(level: 'l1' | 'l2', boothUid: string, link: string): string {
    const templates = {
      l1: `Escalation: Booth ${boothUid} pending after 2 reminders. Please assist: ${link}`,
      l2: `Level 2 Alert: Booth ${boothUid} still pending. Immediate action required: ${link}`,
    };

    return templates[level];
  }

  /**
   * Queue a reminder job (for async processing)
   */
  async queueReminderJob() {
    await this.reminderQueue.add('process-reminders', {
      timestamp: new Date().toISOString(),
    });

    this.logger.log('Reminder job queued');
  }
}
