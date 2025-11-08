export interface SMSDeliveryResult {
  success: boolean;
  messageId?: string;
  error?: string;
  status?: string;
  provider?: string;
}

export interface SMSStatusResult {
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'undelivered';
  error?: string;
}

export interface ISMSProvider {
  /**
   * Send an SMS message
   */
  sendSMS(
    to: string,
    message: string,
    templateId?: string,
  ): Promise<SMSDeliveryResult>;

  /**
   * Check delivery status of a sent message
   */
  getDeliveryStatus(messageId: string): Promise<SMSStatusResult>;

  /**
   * Get provider name
   */
  getProviderName(): string;
}
