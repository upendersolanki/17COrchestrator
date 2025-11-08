const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkSMSLogs() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Check recent SMS to +919108088777
    console.log('=== Recent SMS to +919108088777 ===');
    const smsResult = await client.query(`
      SELECT id, phone_e164, status, body, error, created_at
      FROM outbound_sms
      WHERE phone_e164 = '+919108088777'
      ORDER BY created_at DESC
      LIMIT 5
    `);

    if (smsResult.rows.length > 0) {
      smsResult.rows.forEach((sms, index) => {
        console.log(`\n--- SMS #${index + 1} ---`);
        console.log(`Phone: ${sms.phone_e164}`);
        console.log(`Status: ${sms.status}`);

        const istOffset = (5 * 60 + 30) * 60 * 1000;
        const createdIST = new Date(sms.created_at.getTime() + istOffset);
        console.log(`Sent At (IST): ${createdIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

        if (sms.error) {
          console.log(`Error: ${sms.error}`);
        }

        const bodyPreview = sms.body ? sms.body.substring(0, 100) : 'N/A';
        console.log(`Body Preview: ${bodyPreview}...`);
      });
    } else {
      console.log('No SMS found to this number');
    }

    // Check any recent successful SMS
    console.log('\n\n=== Recent Successful SMS (any number) ===');
    const successResult = await client.query(`
      SELECT id, phone_e164, status, created_at
      FROM outbound_sms
      WHERE status = 'sent'
      ORDER BY created_at DESC
      LIMIT 5
    `);

    if (successResult.rows.length > 0) {
      successResult.rows.forEach((sms, index) => {
        const istOffset = (5 * 60 + 30) * 60 * 1000;
        const createdIST = new Date(sms.created_at.getTime() + istOffset);
        console.log(`${index + 1}. ${sms.phone_e164} - ${sms.status} - ${createdIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
      });
    } else {
      console.log('No successful SMS found');
    }

    // Check recent failed SMS
    console.log('\n\n=== Recent Failed SMS ===');
    const failedResult = await client.query(`
      SELECT id, phone_e164, status, error, created_at
      FROM outbound_sms
      WHERE status IN ('failed', 'error')
      ORDER BY created_at DESC
      LIMIT 10
    `);

    if (failedResult.rows.length > 0) {
      failedResult.rows.forEach((sms, index) => {
        const istOffset = (5 * 60 + 30) * 60 * 1000;
        const createdIST = new Date(sms.created_at.getTime() + istOffset);
        console.log(`${index + 1}. ${sms.phone_e164} - ${sms.status} - ${createdIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
        console.log(`   Error: ${sms.error || 'N/A'}`);
      });
    } else {
      console.log('No failed Fast2SMS SMS found');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkSMSLogs();
