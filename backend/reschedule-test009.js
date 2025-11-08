const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function rescheduleTest009() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get current IST time
    const now = new Date();
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const nowIST = new Date(now.getTime() + istOffset);

    console.log('Current time (UTC):', now.toISOString());
    console.log('Current time (IST):', nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}));

    // Schedule for 5 minutes from now in IST
    const targetISTTime = new Date(nowIST.getTime() + 5 * 60 * 1000);
    const year = targetISTTime.getUTCFullYear();
    const month = targetISTTime.getUTCMonth() + 1;
    const day = targetISTTime.getUTCDate();
    const hour = targetISTTime.getUTCHours();
    const minute = targetISTTime.getUTCMinutes();

    console.log(`\nTarget IST time (+5 min): ${targetISTTime.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

    // Convert IST to UTC for database storage
    const istDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const utcDate = new Date(istDate.getTime() - istOffset);

    console.log(`UTC time for database: ${utcDate.toISOString()}\n`);

    // Update Test009
    const result = await client.query(
      `UPDATE sms_rules
       SET status = 'active', next_execution_at = $1
       WHERE name = 'Test009'
       RETURNING id, name, status, next_execution_at`,
      [utcDate]
    );

    if (result.rows.length > 0) {
      const rule = result.rows[0];
      console.log('✓ Test009 rescheduled!');
      console.log(`  Name: ${rule.name}`);
      console.log(`  Status: ${rule.status}`);
      console.log(`  Next execution (UTC): ${rule.next_execution_at.toISOString()}`);

      const execIST = new Date(rule.next_execution_at.getTime() + istOffset);
      console.log(`  Next execution (IST): ${execIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

      const minutesUntil = Math.round((rule.next_execution_at.getTime() - now.getTime()) / 60000);
      console.log(`\n✓ Rule will execute in approximately ${minutesUntil} minutes.`);
    } else {
      console.log('❌ Test009 not found');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

rescheduleTest009();
