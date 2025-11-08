import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { ISMSProvider, SMSDeliveryResult, SMSStatusResult } from './sms-provider.interface';
import { AppSettingsService } from '../../app-settings/app-settings.service';

@Injectable()
export class Fast2SMSProvider implements ISMSProvider {
  private readonly logger = new Logger(Fast2SMSProvider.name);
  private readonly baseUrl = 'https://www.fast2sms.com/dev/bulkV2';
  private readonly reportUrl = 'https://www.fast2sms.com/dev/report';

  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => AppSettingsService))
    private readonly settingsService: AppSettingsService,
  ) {
    this.logger.log('Fast2SMS SMS provider initialized');
  }

  /**
   * Get API credentials from settings first, fallback to env variables
   */
  private async getCredentials() {
    // Try settings first
    const apiKeyFromSettings = await this.settingsService.getFast2SmsApiKey();
    const senderIdFromSettings = await this.settingsService.getFast2SmsSenderId();
    const entityIdFromSettings = await this.settingsService.getFast2SmsEntityId();

    // Fallback to env if settings are empty
    const apiKey = apiKeyFromSettings || this.configService.get<string>('sms.fast2sms.apikey') || '';
    const senderId = senderIdFromSettings || this.configService.get<string>('sms.fast2sms.sender_id') || '';
    const entityId = entityIdFromSettings || this.configService.get<string>('sms.fast2sms.entity_id') || '';
    const route = this.configService.get<string>('sms.fast2sms.route') || 'dlt';

    return { apiKey, senderId, entityId, route };
  }

  async sendSMS(to: string, message: string, templateId?: string): Promise<SMSDeliveryResult> {
    const { apiKey, senderId, entityId } = await this.getCredentials();

    if (!apiKey) {
      return {
        success: false,
        error: 'Fast2SMS is not configured',
        provider: 'fast2sms',
      };
    }

    try {
      // Remove country code if present (Fast2SMS expects 10-digit Indian mobile)
      // Only strip +91 or 91 prefix, not both - to avoid removing 91 that's part of the number
      let cleanNumber = to;
      if (cleanNumber.startsWith('+91')) {
        cleanNumber = cleanNumber.substring(3); // Remove +91
      } else if (cleanNumber.startsWith('91') && cleanNumber.length === 12) {
        // Only strip 91 if it's a 12-digit number (country code + 10 digits)
        cleanNumber = cleanNumber.substring(2); // Remove 91
      }

      // Prepare headers for POST request
      const headers = {
        'authorization': apiKey,
        'Content-Type': 'application/json',
      };

      let payload: any;

      // Use DLT template if provided, otherwise use quick transactional
      if (templateId) {
        // DLT Template SMS (as per Fast2SMS documentation)
        // Template ID goes in 'message' field, variables go in 'variables_values'
        payload = {
          route: 'dlt',
          sender_id: senderId,
          message: templateId, // Template ID (e.g., "201542")
          variables_values: message, // Variable values (e.g., "value1|value2")
          flash: 0,
          numbers: cleanNumber,
        };

        // Add entity_id if configured (required for DLT)
        if (entityId) {
          payload.entity_id = entityId;
        }
      } else {
        // Quick transactional SMS (no DLT required for testing)
        payload = {
          route: 'q', // Quick route
          sender_id: senderId || 'FSTSMS',
          message: message,
          flash: 0,
          numbers: cleanNumber,
        };
      }

      // Log the request payload for debugging
      this.logger.log(`Fast2SMS Request Payload: ${JSON.stringify(payload)}`);

      const response = await axios.post(this.baseUrl, payload, { headers });

      // Log the full response for debugging
      this.logger.log(`Fast2SMS Response: ${JSON.stringify(response.data)}`);

      if (response.data.return === true) {
        this.logger.log(`SMS sent via Fast2SMS to ${to} - Request ID: ${response.data.request_id}`);
        return {
          success: true,
          messageId: response.data.request_id || 'unknown',
          status: 'sent',
          provider: 'fast2sms',
        };
      } else {
        this.logger.error(`Fast2SMS API returned error: ${JSON.stringify(response.data)}`);
        return {
          success: false,
          error: response.data.message || 'Unknown Fast2SMS error',
          provider: 'fast2sms',
        };
      }
    } catch (error) {
      this.logger.error(`Failed to send SMS via Fast2SMS to ${to}`);
      this.logger.error(`Error message: ${error.message}`);
      if (error.response) {
        this.logger.error(`Fast2SMS Error Response: ${JSON.stringify(error.response.data)}`);
      }
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        provider: 'fast2sms',
      };
    }
  }

  async getDeliveryStatus(messageId: string): Promise<SMSStatusResult> {
    const { apiKey } = await this.getCredentials();

    if (!apiKey || !messageId) {
      return { status: 'pending', error: 'Invalid configuration or message ID' };
    }

    try {
      const response = await axios.get(this.reportUrl, {
        params: {
          authorization: apiKey,
          job_id: messageId,
        },
      });

      if (response.data.return === true && response.data.data) {
        const status = response.data.data.status?.toLowerCase();

        // Map Fast2SMS status to our status enum
        const statusMap: Record<string, SMSStatusResult['status']> = {
          'success': 'delivered',
          'delivered': 'delivered',
          'sent': 'sent',
          'pending': 'pending',
          'failed': 'failed',
          'undelivered': 'undelivered',
        };

        return {
          status: statusMap[status] || 'pending',
        };
      }

      return { status: 'pending' };
    } catch (error) {
      this.logger.error(`Failed to get delivery status from Fast2SMS for ${messageId}`, error.message);
      return {
        status: 'pending',
        error: error.message,
      };
    }
  }

  getProviderName(): string {
    return 'fast2sms';
  }
}
