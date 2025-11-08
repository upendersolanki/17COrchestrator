import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppSettings } from '../../entities/app-settings.entity';
import { Booth } from '../../entities/booth.entity';
import { UpdateSettingDto } from './dto/update-setting.dto';

export const SETTING_KEYS = {
  BOOTH_BASE_URL: 'booth_base_url',
  GEMINI_API_KEY: 'gemini_api_key',
  UPLOAD_TOKEN_VALIDITY_DAYS: 'upload_token_validity_days',
  // SMS Provider Settings
  SMS_PROVIDER: 'sms_provider',
  FAST2SMS_API_KEY: 'fast2sms_api_key',
  FAST2SMS_SENDER_ID: 'fast2sms_sender_id',
  FAST2SMS_ENTITY_ID: 'fast2sms_entity_id',
  // Add more setting keys here as needed
} as const;

@Injectable()
export class AppSettingsService {
  private readonly logger = new Logger(AppSettingsService.name);

  constructor(
    @InjectRepository(AppSettings)
    private readonly settingsRepository: Repository<AppSettings>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
  ) {
    this.initializeDefaultSettings();
  }

  /**
   * Initialize default settings if they don't exist
   */
  private async initializeDefaultSettings() {
    const defaultSettings = [
      {
        setting_key: SETTING_KEYS.BOOTH_BASE_URL,
        setting_value: 'https://example.com',
        description: 'Base URL for generating booth links',
        category: 'booth',
      },
      {
        setting_key: SETTING_KEYS.UPLOAD_TOKEN_VALIDITY_DAYS,
        setting_value: '7',
        description: 'Number of days an upload token remains valid',
        category: 'general',
      },
      {
        setting_key: SETTING_KEYS.SMS_PROVIDER,
        setting_value: 'fast2sms',
        description: 'SMS provider to use (twilio, gupshup, msg91, fast2sms)',
        category: 'sms',
      },
      {
        setting_key: SETTING_KEYS.FAST2SMS_API_KEY,
        setting_value: '',
        description: 'Fast2SMS API Key for sending SMS',
        category: 'sms',
      },
      {
        setting_key: SETTING_KEYS.FAST2SMS_SENDER_ID,
        setting_value: '',
        description: 'Fast2SMS DLT-approved Sender ID',
        category: 'sms',
      },
      {
        setting_key: SETTING_KEYS.FAST2SMS_ENTITY_ID,
        setting_value: '',
        description: 'Fast2SMS DLT Principal Entity ID',
        category: 'sms',
      },
    ];

    for (const setting of defaultSettings) {
      const exists = await this.settingsRepository.findOne({
        where: { setting_key: setting.setting_key },
      });

      if (!exists) {
        await this.settingsRepository.save(this.settingsRepository.create(setting));
        this.logger.log(`Initialized default setting: ${setting.setting_key}`);
      }
    }
  }

  /**
   * Get all settings
   */
  async findAll(category?: string): Promise<AppSettings[]> {
    const query: any = {};
    if (category) {
      query.category = category;
    }
    return this.settingsRepository.find({ where: query });
  }

  /**
   * Get setting by key (returns null if not found)
   */
  async findByKey(key: string): Promise<AppSettings | null> {
    const setting = await this.settingsRepository.findOne({
      where: { setting_key: key },
    });

    return setting || null;
  }

  /**
   * Get setting value by key
   */
  async getValue(key: string): Promise<any> {
    const setting = await this.findByKey(key);

    if (!setting) {
      throw new NotFoundException(`Setting with key ${key} not found`);
    }

    return setting.setting_value;
  }

  /**
   * Update setting by key (creates if doesn't exist - upsert)
   */
  async updateByKey(key: string, updateSettingDto: UpdateSettingDto): Promise<AppSettings> {
    // Try to find existing setting
    let setting = await this.settingsRepository.findOne({
      where: { setting_key: key },
    });

    if (!setting) {
      // Create new setting if it doesn't exist
      setting = this.settingsRepository.create({
        setting_key: key,
        setting_value: updateSettingDto.setting_value,
        description: updateSettingDto.description || '',
        category: updateSettingDto.category || 'general',
      });
      const created = await this.settingsRepository.save(setting);
      this.logger.log(`Setting created: ${key}`);
      return created;
    }

    // Update existing setting
    if (updateSettingDto.setting_value !== undefined) {
      setting.setting_value = updateSettingDto.setting_value;
    }

    if (updateSettingDto.description !== undefined) {
      setting.description = updateSettingDto.description;
    }

    if (updateSettingDto.category !== undefined) {
      setting.category = updateSettingDto.category;
    }

    const updated = await this.settingsRepository.save(setting);
    this.logger.log(`Setting updated: ${key}`);

    return updated;
  }

  /**
   * Get booth base URL
   */
  async getBoothBaseUrl(): Promise<string> {
    try {
      return await this.getValue(SETTING_KEYS.BOOTH_BASE_URL);
    } catch (error) {
      // Return default if not found
      return 'https://example.com';
    }
  }

  /**
   * Generate booth URL using upload token
   */
  async generateBoothUrl(boothUid: string): Promise<string> {
    if (!boothUid) {
      throw new Error('Booth UID is required');
    }

    // Find booth to get its upload token
    const booth = await this.boothRepository.findOne({
      where: { booth_uid: boothUid },
    });

    if (!booth) {
      throw new NotFoundException(`Booth with UID ${boothUid} not found`);
    }

    if (!booth.upload_token) {
      throw new Error(`Booth ${boothUid} does not have an upload token. Please generate one first.`);
    }

    const baseUrl = await this.getBoothBaseUrl();

    // Normalize base URL (remove trailing slash)
    const normalizedBaseUrl = baseUrl.replace(/\/$/, '');

    // Use token-based URL format
    return `${normalizedBaseUrl}/u/${booth.upload_token}`;
  }

  /**
   * Get Gemini API key for AI image validation
   */
  async getGeminiApiKey(): Promise<string | null> {
    try {
      const value = await this.getValue(SETTING_KEYS.GEMINI_API_KEY);
      // The value is stored as JSON string, so it might be wrapped in quotes
      if (typeof value === 'string' && value.length > 0 && value !== '""') {
        return value;
      }
      return null;
    } catch (error) {
      // Setting not found or error
      this.logger.warn('Gemini API key not configured in settings');
      return null;
    }
  }

  /**
   * Get SMS provider
   */
  async getSmsProvider(): Promise<string> {
    try {
      const value = await this.getValue(SETTING_KEYS.SMS_PROVIDER);
      return value || 'fast2sms';
    } catch (error) {
      return 'fast2sms';
    }
  }

  /**
   * Get Fast2SMS API key
   */
  async getFast2SmsApiKey(): Promise<string | null> {
    try {
      const value = await this.getValue(SETTING_KEYS.FAST2SMS_API_KEY);
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
      return null;
    } catch (error) {
      this.logger.warn('Fast2SMS API key not configured in settings');
      return null;
    }
  }

  /**
   * Get Fast2SMS Sender ID
   */
  async getFast2SmsSenderId(): Promise<string | null> {
    try {
      const value = await this.getValue(SETTING_KEYS.FAST2SMS_SENDER_ID);
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
      return null;
    } catch (error) {
      this.logger.warn('Fast2SMS Sender ID not configured in settings');
      return null;
    }
  }

  /**
   * Get Fast2SMS Entity ID
   */
  async getFast2SmsEntityId(): Promise<string | null> {
    try {
      const value = await this.getValue(SETTING_KEYS.FAST2SMS_ENTITY_ID);
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
      return null;
    } catch (error) {
      this.logger.warn('Fast2SMS Entity ID not configured in settings');
      return null;
    }
  }
}
