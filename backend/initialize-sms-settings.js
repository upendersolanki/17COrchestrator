const { Client } = require('pg');
require('dotenv').config();

async function initializeSmsSettings() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Read values from .env
    const smsProvider = process.env.SMS_PROVIDER || 'fast2sms';
    const fast2smsApiKey = process.env.FAST2SMS_APIKEY || '';
    const fast2smsSenderId = process.env.FAST2SMS_SENDER_ID || '';
    const fast2smsEntityId = process.env.FAST2SMS_ENTITY_ID || '';
    const geminiApiKey = process.env.GEMINI_API_KEY || '';

    console.log('Current .env values:');
    console.log(`  SMS_PROVIDER: ${smsProvider}`);
    console.log(`  FAST2SMS_APIKEY: ${fast2smsApiKey ? fast2smsApiKey.substring(0, 10) + '...' : 'NOT SET'}`);
    console.log(`  FAST2SMS_SENDER_ID: ${fast2smsSenderId}`);
    console.log(`  FAST2SMS_ENTITY_ID: ${fast2smsEntityId}`);
    console.log(`  GEMINI_API_KEY: ${geminiApiKey ? geminiApiKey.substring(0, 10) + '...' : 'NOT SET'}\n`);

    const settings = [
      {
        key: 'sms_provider',
        value: smsProvider,
        description: 'SMS provider to use (twilio, gupshup, msg91, fast2sms)',
        category: 'sms',
      },
      {
        key: 'fast2sms_api_key',
        value: fast2smsApiKey,
        description: 'Fast2SMS API Key for sending SMS',
        category: 'sms',
      },
      {
        key: 'fast2sms_sender_id',
        value: fast2smsSenderId,
        description: 'Fast2SMS DLT-approved Sender ID',
        category: 'sms',
      },
      {
        key: 'fast2sms_entity_id',
        value: fast2smsEntityId,
        description: 'Fast2SMS DLT Principal Entity ID',
        category: 'sms',
      },
      {
        key: 'gemini_api_key',
        value: geminiApiKey,
        description: 'Google Gemini API key for AI image validation',
        category: 'ai',
      },
    ];

    console.log('Initializing app_settings...\n');

    for (const setting of settings) {
      // Check if setting already exists
      const existing = await client.query(
        'SELECT * FROM app_settings WHERE setting_key = $1',
        [setting.key]
      );

      if (existing.rows.length > 0) {
        // Update existing setting (use JSON.stringify for jsonb column)
        await client.query(
          `UPDATE app_settings
           SET setting_value = $1::jsonb, description = $2, category = $3, updated_at = CURRENT_TIMESTAMP
           WHERE setting_key = $4`,
          [JSON.stringify(setting.value), setting.description, setting.category, setting.key]
        );
        console.log(`✅ Updated: ${setting.key}`);
      } else {
        // Insert new setting (use JSON.stringify for jsonb column)
        await client.query(
          `INSERT INTO app_settings (setting_key, setting_value, description, category, created_at, updated_at)
           VALUES ($1, $2::jsonb, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [setting.key, JSON.stringify(setting.value), setting.description, setting.category]
        );
        console.log(`✅ Created: ${setting.key}`);
      }
    }

    console.log('\n=== Settings initialized successfully ===');
    console.log('\nYou can now manage these settings through the admin UI!');
    console.log('Navigate to Settings in the admin panel to update them.');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

initializeSmsSettings();
