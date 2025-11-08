import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth } from '../../entities/booth.entity';
import { OutboundSMS } from '../../entities/outbound-sms.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([AC, Booth, OutboundSMS])],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
