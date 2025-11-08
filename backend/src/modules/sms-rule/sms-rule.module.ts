import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsRuleService } from './sms-rule.service';
import { SmsRuleController } from './sms-rule.controller';
import { BoothSmsSyncController } from './booth-sms-sync.controller';
import { BoothContactResolverService } from './booth-contact-resolver.service';
import { BoothSmsSyncService } from './booth-sms-sync.service';
import { SmsRule } from '../../entities/sms-rule.entity';
import { SmsRuleAcExecution } from '../../entities/sms-rule-ac-execution.entity';
import { SmsTemplate } from '../../entities/sms-template.entity';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { OutboundSMS } from '../../entities/outbound-sms.entity';
import { Contact } from '../../entities/contact.entity';
import { Booth } from '../../entities/booth.entity';
import { AC } from '../../entities/ac.entity';
import { SmsTemplateModule } from '../sms-template/sms-template.module';
import { SMSModule } from '../sms/sms.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SmsRule,
      SmsRuleAcExecution,
      SmsTemplate,
      SmsContact,
      SmsContactGroup,
      OutboundSMS,
      Contact,
      Booth,
      AC,
    ]),
    SmsTemplateModule,
    SMSModule,
  ],
  controllers: [SmsRuleController, BoothSmsSyncController],
  providers: [SmsRuleService, BoothContactResolverService, BoothSmsSyncService],
  exports: [SmsRuleService, BoothContactResolverService, BoothSmsSyncService],
})
export class SmsRuleModule {}
