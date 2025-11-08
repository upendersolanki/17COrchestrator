const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkReminderStats() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Checking reminder statistics data...\n');

    // Check total booths
    const totalBooths = await client.query('SELECT COUNT(*) as count FROM booths');
    console.log('Total booths:', totalBooths.rows[0].count);

    // Check total SMS
    const totalSMS = await client.query('SELECT COUNT(*) as count FROM outbound_sms');
    console.log('Total SMS sent:', totalSMS.rows[0].count);

    // Check SMS per booth
    const smsPerBooth = await client.query(`
      SELECT
        b.id as booth_id,
        b.booth_number,
        b.status,
        COUNT(sms.id) as sms_count
      FROM booths b
      LEFT JOIN outbound_sms sms ON sms.booth_id = b.id
      GROUP BY b.id, b.booth_number, b.status
      ORDER BY sms_count DESC
      LIMIT 20
    `);

    console.log('\nTop 20 booths by SMS count:');
    smsPerBooth.rows.forEach(r => {
      console.log(`  Booth ${r.booth_number} (${r.status}): ${r.sms_count} SMS`);
    });

    // Count booths by SMS count
    const distribution = await client.query(`
      SELECT
        CASE
          WHEN sms_count = 0 THEN '0 SMS'
          WHEN sms_count = 1 THEN '1 SMS'
          WHEN sms_count = 2 THEN '2 SMS'
          WHEN sms_count >= 3 THEN '3+ SMS'
        END as category,
        COUNT(*) as booth_count
      FROM (
        SELECT
          b.id,
          COUNT(sms.id) as sms_count
        FROM booths b
        LEFT JOIN outbound_sms sms ON sms.booth_id = b.id
        GROUP BY b.id
      ) counts
      GROUP BY category
      ORDER BY category
    `);

    console.log('\nDistribution of booths by SMS count:');
    distribution.rows.forEach(r => {
      console.log(`  ${r.category}: ${r.booth_count} booths`);
    });

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  }
}

checkReminderStats();
