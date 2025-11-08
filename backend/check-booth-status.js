const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkBoothStatus() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();

    const result = await client.query(`
      SELECT id, name, status, conditions
      FROM sms_rules
      WHERE trigger_type = 'booth_based'
      AND status = 'active'
      ORDER BY name
    `);

    console.log('Active booth-based rules:\n');
    for (const rule of result.rows) {
      console.log(`Rule: ${rule.name}`);
      if (rule.conditions && rule.conditions.booth_status) {
        console.log(`  booth_status: ${JSON.stringify(rule.conditions.booth_status)}`);
      } else {
        console.log(`  booth_status: (not set)`);
      }
      console.log('');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkBoothStatus();
