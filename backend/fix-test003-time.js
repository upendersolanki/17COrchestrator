const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function fixTest003Time() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // The user wants it scheduled for TODAY (Nov 2, 2025) at 07:31 AM IST
    // IST = UTC+5:30
    // 07:31 AM IST = 02:01 AM UTC
    // So: 2025-11-02 07:31 AM IST = 2025-11-02T02:01:00.000Z

    const targetISTTime = '2025-11-02 07:31:00'; // Today at 7:31 AM IST
    console.log(`Target time (IST): ${targetISTTime}`);

    // Parse the IST time
    const [datePart, timePart] = targetISTTime.split(' ');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);

    // Create UTC time by subtracting IST offset (5:30)
    const istDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const utcTime = istDate.getTime() - (5 * 60 + 30) * 60 * 1000;
    const utcDate = new Date(utcTime);

    console.log(`Converted to UTC: ${utcDate.toISOString()}`);
    console.log(`Stored as: ${utcDate.toISOString().slice(0, 16)}\n`);

    // Update the TEST003 rule
    const result = await client.query(
      `UPDATE sms_rules
       SET next_execution_at = $1,
           trigger_config = jsonb_set(trigger_config, '{fixed_datetime}', $2::jsonb)
       WHERE name = 'TEST003'
       RETURNING id, name, next_execution_at, trigger_config`,
      [utcDate, JSON.stringify(utcDate.toISOString().slice(0, 16))]
    );

    if (result.rows.length > 0) {
      const rule = result.rows[0];
      console.log('✓ Rule updated successfully!');
      console.log(`  Name: ${rule.name}`);
      console.log(`  Next execution (UTC): ${rule.next_execution_at}`);
      console.log(`  Fixed datetime in config: ${rule.trigger_config.fixed_datetime}`);

      // Verify by converting back to IST
      const execTime = new Date(rule.next_execution_at);
      const istOffset = (5 * 60 + 30) * 60 * 1000;
      const execISTTime = new Date(execTime.getTime() + istOffset);
      console.log(`  Next execution (IST): ${execISTTime.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`)

;

      // Check if time has passed
      const now = new Date();
      console.log(`\nCurrent time (UTC): ${now.toISOString()}`);
      const nowIST = new Date(now.getTime() + istOffset);
      console.log(`Current time (IST): ${nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

      if (execTime.getTime() < now.getTime()) {
        console.log('\n⚠️  Note: The execution time has already passed. The rule will execute on the next cron run (every minute).');
      } else {
        const minutesUntil = Math.round((execTime.getTime() - now.getTime()) / 60000);
        console.log(`\n✓ Rule will execute in approximately ${minutesUntil} minutes.`);
      }
    } else {
      console.log('❌ Rule "TEST003" not found');
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixTest003Time();
