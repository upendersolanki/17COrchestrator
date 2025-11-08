import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutboundSMS, SMSStatus } from '../../entities/outbound-sms.entity';
import { Booth } from '../../entities/booth.entity';
import { Contact } from '../../entities/contact.entity';
import { ISMSProvider } from './providers/sms-provider.interface';
import { TwilioSMSProvider } from './providers/twilio.provider';
import { GupshupSMSProvider } from './providers/gupshup.provider';
import { MSG91SMSProvider } from './providers/msg91.provider';
import { Fast2SMSProvider } from './providers/fast2sms.provider';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class SMSService {
  private readonly logger = new Logger(SMSService.name);
  private readonly provider: ISMSProvider;

  constructor(
    @InjectRepository(OutboundSMS)
    private readonly smsRepository: Repository<OutboundSMS>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly configService: ConfigService,
    private readonly uploadService: UploadService,
    private readonly twilioProvider: TwilioSMSProvider,
    private readonly gupshupProvider: GupshupSMSProvider,
    private readonly msg91Provider: MSG91SMSProvider,
    private readonly fast2smsProvider: Fast2SMSProvider,
  ) {
    // Select provider based on configuration
    const providerName = this.configService.get<string>('sms.provider') || 'fast2sms';
    const providers: Record<string, ISMSProvider> = {
      twilio: this.twilioProvider,
      gupshup: this.gupshupProvider,
      msg91: this.msg91Provider,
      fast2sms: this.fast2smsProvider,
    };

    this.provider = providers[providerName];
    if (!this.provider) {
      throw new Error(`SMS provider "${providerName}" not found`);
    }

    this.logger.log(`SMS service initialized with provider: ${this.provider.getProviderName()}`);
  }

  /**
   * Send initial upload link SMS to booth workers
   */
  async sendInitialSMS(boothIds: string[]): Promise<{
    total_sent: number;
    failed: number;
  }> {
    let total_sent = 0;
    let failed = 0;

    for (const boothId of boothIds) {
      const booth = await this.boothRepository.findOne({
        where: { id: boothId },
      });

      if (!booth) {
        failed++;
        continue;
      }

      // Get worker contacts
      const workers = await this.contactRepository.find({
        where: {
          booth_id: boothId,
          role: 'worker',
          active: true,
        },
      });

      // Generate upload link
      const uploadLink = await this.uploadService.generateUploadLink(booth.booth_uid);

      // Send SMS to each worker
      for (const worker of workers) {
        const message = this.formatMessage('initial', {
          link: uploadLink,
          booth_uid: booth.booth_uid,
        });

        const result = await this.sendSMS(
          boothId,
          worker.phone_e164,
          message,
          'initial',
          worker.role,
        );

        if (result.success) {
          total_sent++;
        } else {
          failed++;
        }
      }
    }

    this.logger.log(`Initial SMS blast: ${total_sent} sent, ${failed} failed`);

    return { total_sent, failed };
  }

  /**
   * Send SMS to a specific phone number
   */
  async sendSMS(
    boothId: string,
    phone: string,
    message: string,
    template: string,
    role?: string,
  ): Promise<{ success: boolean; error?: string }> {
    const smsRecord = this.smsRepository.create({
      booth_id: boothId,
      phone_e164: phone,
      role,
      template,
      body: message,
      sent_at: new Date(),
      status: SMSStatus.PENDING,
    });

    await this.smsRepository.save(smsRecord);

    try {
      const templateId = this.getTemplateId(template);
      const result = await this.provider.sendSMS(phone, message, templateId);

      if (result.success) {
        await this.smsRepository.update(smsRecord.id, {
          status: SMSStatus.DELIVERED,
          provider_message_id: result.messageId,
        });

        this.logger.log(`SMS sent to ${phone} for booth ${boothId}`);
        return { success: true };
      } else {
        await this.smsRepository.update(smsRecord.id, {
          status: SMSStatus.FAILED,
          error: result.error,
        });

        this.logger.error(`SMS failed for ${phone}: ${result.error}`);
        return { success: false, error: result.error };
      }
    } catch (error) {
      await this.smsRepository.update(smsRecord.id, {
        status: SMSStatus.FAILED,
        error: error.message,
      });

      this.logger.error(`SMS error for ${phone}`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Format message template
   */
  private formatMessage(template: string, vars: Record<string, string>): string {
    const templates = {
      initial: `17C Part I upload: open your booth link and send a clear photo now: {{link}}`,
      reminder_1: `Reminder 1/3: Form 17C Part I still pending for booth {{booth_uid}}. Upload now: {{link}}`,
      reminder_2: `URGENT Reminder 2/3: Booth {{booth_uid}} Part I missing. Upload immediately: {{link}}`,
      reminder_3: `FINAL Reminder 3/3: Booth {{booth_uid}} Part I CRITICAL. Act now: {{link}}`,
      escalation_l1: `Escalation: Booth {{booth_uid}} pending after 2 reminders. Please assist: {{link}}`,
      escalation_l2: `Level 2 Alert: Booth {{booth_uid}} still pending. Immediate action required: {{link}}`,
    };

    let message = templates[template as keyof typeof templates] || template;

    // Replace variables
    Object.keys(vars).forEach((key) => {
      message = message.replace(new RegExp(`{{${key}}}`, 'g'), vars[key]);
    });

    return message;
  }

  /**
   * Get template ID for provider
   */
  private getTemplateId(template: string): string | undefined {
    const templates = this.configService.get('sms.templates');
    return templates?.[template];
  }

  /**
   * Get SMS logs for a booth
   */
  async getSMSLogs(boothId: string) {
    return this.smsRepository.find({
      where: { booth_id: boothId },
      order: { sent_at: 'DESC' },
    });
  }

  /**
   * Update SMS delivery status
   */
  async updateDeliveryStatus(smsId: string) {
    const sms = await this.smsRepository.findOne({ where: { id: smsId } });

    if (!sms || !sms.provider_message_id) {
      return;
    }

    try {
      const status = await this.provider.getDeliveryStatus(sms.provider_message_id);

      await this.smsRepository.update(smsId, {
        status: status.status as SMSStatus,
        error: status.error,
      });
    } catch (error) {
      this.logger.error(`Failed to update delivery status for ${smsId}`, error);
    }
  }

  /**
   * Send custom SMS to phone number(s)
   */
  async sendCustomSMS(
    phones: string[],
    message: string,
    templateId?: string,
  ): Promise<{
    total: number;
    sent: number;
    failed: number;
    results: Array<{ phone: string; success: boolean; error?: string; smsId?: string }>;
  }> {
    const results = [];
    let sent = 0;
    let failed = 0;

    for (const phone of phones) {
      // Create SMS record without booth association
      const smsRecord = this.smsRepository.create({
        phone_e164: phone,
        role: 'manual',
        template: 'custom',
        body: message,
        sent_at: new Date(),
        status: SMSStatus.PENDING,
      });

      await this.smsRepository.save(smsRecord);

      try {
        const result = await this.provider.sendSMS(phone, message, templateId);

        if (result.success) {
          await this.smsRepository.update(smsRecord.id, {
            status: SMSStatus.DELIVERED,
            provider_message_id: result.messageId,
          });

          sent++;
          results.push({ phone, success: true, smsId: smsRecord.id });
          this.logger.log(`Custom SMS sent to ${phone}`);
        } else {
          await this.smsRepository.update(smsRecord.id, {
            status: SMSStatus.FAILED,
            error: result.error,
          });

          failed++;
          results.push({ phone, success: false, error: result.error });
          this.logger.error(`Custom SMS failed for ${phone}: ${result.error}`);
        }
      } catch (error) {
        await this.smsRepository.update(smsRecord.id, {
          status: SMSStatus.FAILED,
          error: error.message,
        });

        failed++;
        results.push({ phone, success: false, error: error.message });
        this.logger.error(`Custom SMS error for ${phone}`, error);
      }
    }

    return {
      total: phones.length,
      sent,
      failed,
      results,
    };
  }

  /**
   * Get all SMS logs with pagination and filtering
   */
  async getAllSMSLogs(params: {
    page?: number;
    limit?: number;
    status?: SMSStatus;
    phone?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const page = params.page || 1;
    const limit = params.limit || 50;
    const skip = (page - 1) * limit;

    const queryBuilder = this.smsRepository
      .createQueryBuilder('sms')
      .leftJoinAndSelect('sms.booth', 'booth')
      .leftJoinAndSelect('booth.ac', 'ac')
      .leftJoinAndSelect('sms.campaign', 'campaign')
      .leftJoinAndSelect('sms.rule', 'rule');

    // Apply filters
    if (params.status) {
      queryBuilder.andWhere('sms.status = :status', { status: params.status });
    }

    if (params.phone) {
      queryBuilder.andWhere('sms.phone_e164 LIKE :phone', {
        phone: `%${params.phone}%`,
      });
    }

    if (params.startDate) {
      queryBuilder.andWhere('sms.sent_at >= :startDate', {
        startDate: params.startDate,
      });
    }

    if (params.endDate) {
      queryBuilder.andWhere('sms.sent_at <= :endDate', {
        endDate: params.endDate,
      });
    }

    // Get total count
    const total = await queryBuilder.getCount();

    // Get paginated results
    const data = await queryBuilder
      .orderBy('sms.sent_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getMany();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Resend a failed SMS
   */
  async resendSMS(smsId: string): Promise<{ success: boolean; error?: string }> {
    const sms = await this.smsRepository.findOne({ where: { id: smsId } });

    if (!sms) {
      return { success: false, error: 'SMS record not found' };
    }

    // Update status to pending
    await this.smsRepository.update(smsId, {
      status: SMSStatus.PENDING,
      error: null,
      provider_message_id: null,
    });

    try {
      const result = await this.provider.sendSMS(sms.phone_e164, sms.body);

      if (result.success) {
        await this.smsRepository.update(smsId, {
          status: SMSStatus.DELIVERED,
          provider_message_id: result.messageId,
          sent_at: new Date(),
        });

        this.logger.log(`SMS resent successfully to ${sms.phone_e164}`);
        return { success: true };
      } else {
        await this.smsRepository.update(smsId, {
          status: SMSStatus.FAILED,
          error: result.error,
        });

        return { success: false, error: result.error };
      }
    } catch (error) {
      await this.smsRepository.update(smsId, {
        status: SMSStatus.FAILED,
        error: error.message,
      });

      return { success: false, error: error.message };
    }
  }

  /**
   * Get SMS statistics across all logs (not just current page)
   */
  async getSMSStatistics(params: {
    status?: SMSStatus;
    phone?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{
    total: number;
    delivered: number;
    sent: number;
    failed: number;
    pending: number;
    undelivered: number;
  }> {
    const queryBuilder = this.smsRepository.createQueryBuilder('sms');

    // Apply same filters as getAllSMSLogs
    if (params.status) {
      queryBuilder.andWhere('sms.status = :status', { status: params.status });
    }

    if (params.phone) {
      queryBuilder.andWhere('sms.phone_e164 LIKE :phone', {
        phone: `%${params.phone}%`,
      });
    }

    if (params.startDate) {
      queryBuilder.andWhere('sms.sent_at >= :startDate', {
        startDate: params.startDate,
      });
    }

    if (params.endDate) {
      queryBuilder.andWhere('sms.sent_at <= :endDate', {
        endDate: params.endDate,
      });
    }

    // Get status counts
    const result = await queryBuilder
      .select('sms.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('sms.status')
      .getRawMany();

    // Initialize statistics
    const stats = {
      total: 0,
      delivered: 0,
      sent: 0,
      failed: 0,
      pending: 0,
      undelivered: 0,
    };

    // Process results
    result.forEach((row) => {
      const count = parseInt(row.count);
      stats.total += count;

      switch (row.status) {
        case SMSStatus.DELIVERED:
          stats.delivered = count;
          break;
        case SMSStatus.SENT:
          stats.sent = count;
          break;
        case SMSStatus.FAILED:
          stats.failed = count;
          break;
        case SMSStatus.PENDING:
          stats.pending = count;
          break;
        case SMSStatus.UNDELIVERED:
          stats.undelivered = count;
          break;
      }
    });

    return stats;
  }

  /**
   * Bulk delete SMS logs
   */
  async bulkDeleteSMS(ids: string[]): Promise<{
    deleted: number;
    failed: number;
    errors: string[];
  }> {
    if (!ids || ids.length === 0) {
      return { deleted: 0, failed: 0, errors: ['No IDs provided'] };
    }

    const errors: string[] = [];
    let deleted = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        const result = await this.smsRepository.delete(id);
        if (result.affected && result.affected > 0) {
          deleted++;
        } else {
          failed++;
          errors.push(`SMS record ${id} not found`);
        }
      } catch (error) {
        failed++;
        errors.push(`Failed to delete ${id}: ${error.message}`);
        this.logger.error(`Error deleting SMS ${id}`, error);
      }
    }

    this.logger.log(`Bulk delete completed: ${deleted} deleted, ${failed} failed`);

    return {
      deleted,
      failed,
      errors,
    };
  }
}
