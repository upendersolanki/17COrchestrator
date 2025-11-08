const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkRecentSMS() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Checking SMS sent around 3:30 PM IST...\n');

    const result = await client.query(`
      SELECT id, phone_e164, status, error, created_at
      FROM outbound_sms
      WHERE created_at >= '2025-11-02T04:28:00'
        AND created_at <= '2025-11-02T04:32:00'
      ORDER BY created_at DESC
    `);

    const istOffset = (5 * 60 + 30) * 60 * 1000;

    if (result.rows.length > 0) {
      console.log(`Found ${result.rows.length} SMS sent around 3:30 PM IST:\n`);
      result.rows.forEach((sms, i) => {
        const istTime = new Date(sms.created_at.getTime() + istOffset);
        console.log(`${i + 1}. Phone: ${sms.phone_e164}`);
        console.log(`   Status: ${sms.status}`);
        console.log(`   Time: ${istTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
        if (sms.error) {
          console.log(`   Error: ${sms.error}`);
        }
        console.log('');
      });
    } else {
      console.log('No SMS found in this time range');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkRecentSMS();
