import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ReminderService } from './reminder.service';

@Processor('reminders')
export class ReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(private readonly reminderService: ReminderService) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    this.logger.log(`Processing reminder job: ${job.id}`);

    try {
      const result = await this.reminderService.runReminderCycle();

      this.logger.log(`Reminder job ${job.id} completed successfully`);

      return result;
    } catch (error) {
      this.logger.error(`Reminder job ${job.id} failed`, error);
      throw error;
    }
  }
}
