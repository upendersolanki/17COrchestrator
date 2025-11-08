import { Controller, Post } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReminderService } from './reminder.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('Reminders')
@ApiBearerAuth()
@Controller('sms/reminders')
export class ReminderController {
  constructor(private readonly reminderService: ReminderService) {}

  @Post('run')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Trigger reminder cycle (cron job endpoint)' })
  async runReminders() {
    return this.reminderService.runReminderCycle();
  }

  @Post('queue')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Queue reminder job for async processing' })
  async queueReminders() {
    await this.reminderService.queueReminderJob();
    return { ok: true, message: 'Reminder job queued' };
  }
}
