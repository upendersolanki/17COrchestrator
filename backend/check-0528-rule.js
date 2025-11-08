const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Find rules scheduled around 05:28 AM IST (which should be stored as 11/1/2025 23:58 UTC)
    const result = await client.query(`
      SELECT id, name, next_execution_at, trigger_config, conditions, status
      FROM sms_rules
      WHERE status = 'active'
      ORDER BY next_execution_at
    `);

    console.log(`Found ${result.rows.length} active rules:\n`);

    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const now = new Date();

    result.rows.forEach(rule => {
      console.log(`Rule: ${rule.name}`);
      console.log(`  ID: ${rule.id}`);
      console.log(`  Status: ${rule.status}`);
      if (rule.next_execution_at) {
        const nextExec = new Date(rule.next_execution_at);
        const nextExecIST = new Date(nextExec.getTime() + istOffset);
        console.log(`  Next execution (UTC): ${nextExec.toISOString()}`);
        console.log(`  Next execution (IST): ${nextExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
        console.log(`  Has passed? ${nextExec < now ? 'YES (should execute on next cron)' : 'NO (scheduled for future)'}`);
      } else {
        console.log(`  Next execution: NULL`);
      }
      console.log(`  Trigger config: ${JSON.stringify(rule.trigger_config)}`);
      console.log(`  Conditions: ${JSON.stringify(rule.conditions)}`);
      console.log('');
    });

    console.log(`\nCurrent time (UTC): ${now.toISOString()}`);
    const nowIST = new Date(now.getTime() + istOffset);
    console.log(`Current time (IST): ${nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
})();
