import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsCampaign } from '../../entities/sms-campaign.entity';
import { SmsTemplate } from '../../entities/sms-template.entity';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { OutboundSMS } from '../../entities/outbound-sms.entity';
import { SmsCampaignService } from './sms-campaign.service';
import { SmsCampaignController } from './sms-campaign.controller';
import { SmsTemplateModule } from '../sms-template/sms-template.module';
import { SMSModule } from '../sms/sms.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SmsCampaign,
      SmsTemplate,
      SmsContact,
      SmsContactGroup,
      OutboundSMS,
    ]),
    SmsTemplateModule,
    SMSModule,
  ],
  controllers: [SmsCampaignController],
  providers: [SmsCampaignService],
  exports: [SmsCampaignService],
})
export class SmsCampaignModule {}
