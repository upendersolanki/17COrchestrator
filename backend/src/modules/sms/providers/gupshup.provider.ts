import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { ISMSProvider, SMSDeliveryResult, SMSStatusResult } from './sms-provider.interface';

@Injectable()
export class GupshupSMSProvider implements ISMSProvider {
  private readonly logger = new Logger(GupshupSMSProvider.name);
  private readonly apiKey: string;
  private readonly sender: string;
  private readonly baseUrl = 'https://enterprise.smsgupshup.com/GatewayAPI/rest';
  private readonly isConfigured: boolean;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('sms.gupshup.apikey') || '';
    this.sender = this.configService.get<string>('sms.gupshup.sender') || '';

    if (!this.apiKey || !this.sender) {
      this.logger.warn('Gupshup configuration is incomplete - SMS will not be sent via Gupshup');
      this.isConfigured = false;
      return;
    }

    this.isConfigured = true;
    this.logger.log('Gupshup SMS provider initialized');
  }

  async sendSMS(to: string, message: string, templateId?: string): Promise<SMSDeliveryResult> {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Gupshup is not configured',
      };
    }

    try {
      const params = new URLSearchParams({
        method: 'SendMessage',
        send_to: to,
        msg: message,
        msg_type: 'TEXT',
        userid: this.apiKey,
        auth_scheme: 'plain',
        v: '1.1',
        format: 'json',
        ...(templateId && { dlt_entity_id: templateId }),
      });

      const response = await axios.post(`${this.baseUrl}?${params.toString()}`);

      if (response.data.response.status === 'success') {
        this.logger.log(`SMS sent via Gupshup: ${response.data.response.id} to ${to}`);
        return {
          success: true,
          messageId: response.data.response.id,
        };
      } else {
        throw new Error(response.data.response.details);
      }
    } catch (error) {
      this.logger.error(`Failed to send SMS via Gupshup to ${to}`, error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async getDeliveryStatus(messageId: string): Promise<SMSStatusResult> {
    // Implement Gupshup status check API
    this.logger.warn('Gupshup delivery status check not implemented');
    return { status: 'sent' };
  }

  getProviderName(): string {
    return 'gupshup';
  }
}
