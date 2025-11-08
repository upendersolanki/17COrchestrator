const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function fixTEST45454() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get current rule state
    const checkResult = await client.query(
      `SELECT id, name, next_execution_at, trigger_config
       FROM sms_rules
       WHERE name = 'TEST45454'`
    );

    if (checkResult.rows.length === 0) {
      console.log('❌ Rule "TEST45454" not found');
      return;
    }

    const rule = checkResult.rows[0];
    console.log('Current rule state:');
    console.log(`  Name: ${rule.name}`);
    console.log(`  Current next_execution_at: ${rule.next_execution_at}`);
    console.log(`  Trigger config fixed_datetime: ${rule.trigger_config.fixed_datetime}`);

    // The trigger_config has the correct value: 2025-11-02T00:45
    // We need to parse it as UTC and update next_execution_at
    const fixedDatetimeStr = rule.trigger_config.fixed_datetime.endsWith('Z')
      ? rule.trigger_config.fixed_datetime
      : rule.trigger_config.fixed_datetime + 'Z';

    const correctDateTime = new Date(fixedDatetimeStr);

    console.log(`\nCorrect next_execution_at should be: ${correctDateTime.toISOString()}`);

    // Convert to IST to verify
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const istTime = new Date(correctDateTime.getTime() + istOffset);
    console.log(`Which is: ${istTime.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})} IST`);

    // Update the rule
    const result = await client.query(
      `UPDATE sms_rules
       SET next_execution_at = $1
       WHERE id = $2
       RETURNING id, name, next_execution_at`,
      [correctDateTime, rule.id]
    );

    if (result.rows.length > 0) {
      const updated = result.rows[0];
      console.log('\n✓ Rule updated successfully!');
      console.log(`  Next execution (UTC): ${updated.next_execution_at}`);

      const updatedISTTime = new Date(updated.next_execution_at.getTime() + istOffset);
      console.log(`  Next execution (IST): ${updatedISTTime.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

      // Check if time has passed
      const now = new Date();
      console.log(`\nCurrent time (UTC): ${now.toISOString()}`);
      const nowIST = new Date(now.getTime() + istOffset);
      console.log(`Current time (IST): ${nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

      if (updated.next_execution_at < now) {
        console.log('\n⚠️  Note: The execution time has already passed. The rule will execute on the next cron run (every minute).');
      } else {
        const minutesUntil = Math.round((updated.next_execution_at - now) / 60000);
        console.log(`\n✓ Rule will execute in approximately ${minutesUntil} minutes.`);
      }
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixTEST45454();
