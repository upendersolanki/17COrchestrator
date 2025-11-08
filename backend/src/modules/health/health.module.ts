import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'reminders',
    }),
    StorageModule,
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
