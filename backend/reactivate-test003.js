const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function reactivateTest003() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Set for 8:35 AM IST today
    const targetISTTime = '2025-11-02 08:35:00';
    console.log(`Target time (IST): ${targetISTTime}`);

    const [datePart, timePart] = targetISTTime.split(' ');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);

    const istDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const utcTime = istDate.getTime() - (5 * 60 + 30) * 60 * 1000;
    const utcDate = new Date(utcTime);

    console.log(`Converted to UTC: ${utcDate.toISOString()}\n`);

    const result = await client.query(
      `UPDATE sms_rules
       SET status = $1, next_execution_at = $2
       WHERE name = 'TEST003'
       RETURNING id, name, status, next_execution_at`,
      ['active', utcDate]
    );

    if (result.rows.length > 0) {
      const rule = result.rows[0];
      console.log('✓ TEST003 reactivated!');
      console.log(`  Name: ${rule.name}`);
      console.log(`  Status: ${rule.status}`);
      console.log(`  Next execution (UTC): ${rule.next_execution_at}`);

      const istOffset = (5 * 60 + 30) * 60 * 1000;
      const execIST = new Date(rule.next_execution_at.getTime() + istOffset);
      console.log(`  Next execution (IST): ${execIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

      const now = new Date();
      const minutesUntil = Math.round((rule.next_execution_at.getTime() - now.getTime()) / 60000);
      if (minutesUntil > 0) {
        console.log(`\n✓ Rule will execute in approximately ${minutesUntil} minutes.`);
      } else {
        console.log(`\n⚠️  Execution time has passed by ${Math.abs(minutesUntil)} minutes. It will execute on next cron run.`);
      }
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

reactivateTest003();
