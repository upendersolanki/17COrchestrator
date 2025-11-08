const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function fixTEST4434Time() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // The user wants the rule to execute at 5:28 AM IST on Nov 2, 2025
    // IST is UTC+5:30
    // So 5:28 AM IST = 11:58 PM UTC on Nov 1
    // In ISO format: 2025-11-01T23:58:00.000Z

    const targetISTTime = '2025-11-02 05:28:00'; // 5:28 AM IST on Nov 2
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
    console.log(`This is stored as: ${utcDate.toISOString().slice(0, 19).replace('T', ' ')}\n`);

    // Update the TEST4434 rule
    const result = await client.query(
      `UPDATE sms_rules
       SET next_execution_at = $1,
           trigger_config = jsonb_set(trigger_config, '{fixed_datetime}', $2::jsonb)
       WHERE name = 'TEST4434'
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
      console.log(`  Next execution (IST): ${execISTTime.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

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
      console.log('❌ Rule "TEST4434" not found');
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixTEST4434Time();
