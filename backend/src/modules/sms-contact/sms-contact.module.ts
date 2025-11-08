import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsContact } from '../../entities/sms-contact.entity';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { Contact } from '../../entities/contact.entity';
import { SmsContactService } from './sms-contact.service';
import { SmsContactController } from './sms-contact.controller';
import { SmsContactGroupService } from './sms-contact-group.service';
import { SmsContactGroupController } from './sms-contact-group.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SmsContact, SmsContactGroup, Contact])],
  controllers: [SmsContactController, SmsContactGroupController],
  providers: [SmsContactService, SmsContactGroupService],
  exports: [SmsContactService, SmsContactGroupService],
})
export class SmsContactModule {}
