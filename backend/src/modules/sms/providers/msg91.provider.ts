import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { ISMSProvider, SMSDeliveryResult, SMSStatusResult } from './sms-provider.interface';

@Injectable()
export class MSG91SMSProvider implements ISMSProvider {
  private readonly logger = new Logger(MSG91SMSProvider.name);
  private readonly apiKey: string;
  private readonly sender: string;
  private readonly baseUrl = 'https://api.msg91.com/api';
  private readonly isConfigured: boolean;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('sms.msg91.apikey') || '';
    this.sender = this.configService.get<string>('sms.msg91.sender') || '';

    if (!this.apiKey || !this.sender) {
      this.logger.warn('MSG91 configuration is incomplete - SMS will not be sent via MSG91');
      this.isConfigured = false;
      return;
    }

    this.isConfigured = true;
    this.logger.log('MSG91 SMS provider initialized');
  }

  async sendSMS(to: string, message: string, templateId?: string): Promise<SMSDeliveryResult> {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'MSG91 is not configured',
      };
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/sendhttp.php`,
        null,
        {
          params: {
            authkey: this.apiKey,
            mobiles: to.replace('+', ''),
            message,
            sender: this.sender,
            route: '4',
            country: '91',
            ...(templateId && { DLT_TE_ID: templateId }),
          },
        },
      );

      this.logger.log(`SMS sent via MSG91 to ${to}`);
      return {
        success: true,
        messageId: response.data.request_id || 'unknown',
      };
    } catch (error) {
      this.logger.error(`Failed to send SMS via MSG91 to ${to}`, error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async getDeliveryStatus(messageId: string): Promise<SMSStatusResult> {
    // Implement MSG91 status check API
    this.logger.warn('MSG91 delivery status check not implemented');
    return { status: 'sent' };
  }

  getProviderName(): string {
    return 'msg91';
  }
}
