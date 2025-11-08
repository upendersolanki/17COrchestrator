import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboundSMS } from '../../entities/outbound-sms.entity';
import { Booth } from '../../entities/booth.entity';
import { Contact } from '../../entities/contact.entity';
import { SMSController } from './sms.controller';
import { SMSService } from './sms.service';
import { TwilioSMSProvider } from './providers/twilio.provider';
import { GupshupSMSProvider } from './providers/gupshup.provider';
import { MSG91SMSProvider } from './providers/msg91.provider';
import { Fast2SMSProvider } from './providers/fast2sms.provider';
import { UploadModule } from '../upload/upload.module';
import { AppSettingsModule } from '../app-settings/app-settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OutboundSMS, Booth, Contact]),
    UploadModule,
    forwardRef(() => AppSettingsModule),
  ],
  controllers: [SMSController],
  providers: [
    SMSService,
    TwilioSMSProvider,
    GupshupSMSProvider,
    MSG91SMSProvider,
    Fast2SMSProvider,
  ],
  exports: [SMSService, Fast2SMSProvider],
})
export class SMSModule {}
