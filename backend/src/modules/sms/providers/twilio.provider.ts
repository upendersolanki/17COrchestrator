import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';
import { ISMSProvider, SMSDeliveryResult, SMSStatusResult } from './sms-provider.interface';

@Injectable()
export class TwilioSMSProvider implements ISMSProvider {
  private readonly logger = new Logger(TwilioSMSProvider.name);
  private readonly client: ReturnType<typeof Twilio>;
  private readonly fromNumber: string;

  constructor(private readonly configService: ConfigService) {
    const sid = this.configService.get<string>('sms.twilio.sid');
    const token = this.configService.get<string>('sms.twilio.token');
    this.fromNumber = this.configService.get<string>('sms.twilio.from') || '';

    // Only initialize if we have real credentials (not placeholders)
    if (!sid || !token || !this.fromNumber ||
        sid.startsWith('your_') || token.startsWith('your_')) {
      this.logger.warn('Twilio configuration is incomplete or using placeholder values - SMS will not be sent');
      this.client = null as any;
      return;
    }

    this.client = Twilio(sid, token);
    this.logger.log('Twilio SMS provider initialized');
  }

  async sendSMS(to: string, message: string, templateId?: string): Promise<SMSDeliveryResult> {
    if (!this.client) {
      this.logger.warn(`Skipping SMS to ${to} - Twilio not configured`);
      return {
        success: false,
        messageId: 'test-' + Date.now(),
        status: 'failed',
        provider: 'twilio',
      };
    }

    try {
      const result = await this.client.messages.create({
        to,
        from: this.fromNumber,
        body: message,
        // Note: Twilio doesn't use templateId directly, included for interface consistency
      });

      this.logger.log(`SMS sent via Twilio: ${result.sid} to ${to}`);

      return {
        success: true,
        messageId: result.sid,
      };
    } catch (error) {
      this.logger.error(`Failed to send SMS via Twilio to ${to}`, error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async getDeliveryStatus(messageId: string): Promise<SMSStatusResult> {
    try {
      const message = await this.client.messages(messageId).fetch();

      const statusMap: Record<string, SMSStatusResult['status']> = {
        queued: 'pending',
        sending: 'sent',
        sent: 'sent',
        delivered: 'delivered',
        failed: 'failed',
        undelivered: 'undelivered',
      };

      return {
        status: statusMap[message.status] || 'pending',
      };
    } catch (error) {
      this.logger.error(`Failed to fetch status for ${messageId}`, error);
      return {
        status: 'failed',
        error: error.message,
      };
    }
  }

  getProviderName(): string {
    return 'twilio';
  }
}
