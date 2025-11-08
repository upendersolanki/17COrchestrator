const { Client } = require('pg');
require('dotenv').config();

async function fixTemplateMessageId() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Update the SMS template to use the correct 6-digit Fast2SMS message ID
    const result = await client.query(`
      UPDATE sms_templates
      SET
        template_id = '201542',
        updated_at = CURRENT_TIMESTAMP
      WHERE name = 'initial'
      RETURNING *
    `);

    if (result.rows.length > 0) {
      console.log('\n✅ Updated SMS template:');
      console.log(`  Name: ${result.rows[0].name}`);
      console.log(`  Template ID: ${result.rows[0].template_id} (was 1707176196918353805)`);
      console.log(`  Content: ${result.rows[0].content}`);
      console.log(`  Variables: ${JSON.stringify(result.rows[0].variables)}`);
    } else {
      console.log('\n⚠️ No template found with name "initial"');
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

fixTemplateMessageId();
