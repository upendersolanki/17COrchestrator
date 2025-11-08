import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsTemplate } from '../../entities/sms-template.entity';
import { SmsTemplateService } from './sms-template.service';
import { SmsTemplateController } from './sms-template.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SmsTemplate])],
  controllers: [SmsTemplateController],
  providers: [SmsTemplateService],
  exports: [SmsTemplateService],
})
export class SmsTemplateModule {}
