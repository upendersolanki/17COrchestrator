import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contact } from '../../entities/contact.entity';
import { ReminderController } from './reminder.controller';
import { ReminderService } from './reminder.service';
import { ReminderProcessor } from './reminder.processor';
import { SMSModule } from '../sms/sms.module';
import { BoothModule } from '../booth/booth.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Contact]),
    BullModule.registerQueue({
      name: 'reminders',
    }),
    SMSModule,
    BoothModule,
    UploadModule,
  ],
  controllers: [ReminderController],
  providers: [ReminderService, ReminderProcessor],
  exports: [ReminderService],
})
export class ReminderModule {}
