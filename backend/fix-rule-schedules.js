const { Client } = require('pg');
require('dotenv').config();

async function fixRuleSchedules() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Find booth-based rules with fixed_datetime in trigger_config
    const result = await client.query(`
      SELECT id, name, trigger_config, next_execution_at, scheduling_mode
      FROM sms_rules
      WHERE trigger_type = 'booth_based'
        AND status = 'active'
        AND next_execution_at IS NULL
    `);

    console.log(`Found ${result.rows.length} booth-based rules without next_execution_at\n`);

    for (const rule of result.rows) {
      const triggerConfig = rule.trigger_config;

      if (triggerConfig.fixed_datetime) {
        const fixedDateTime = new Date(triggerConfig.fixed_datetime);

        console.log(`Updating rule: ${rule.name}`);
        console.log(`  Current next_execution_at: ${rule.next_execution_at}`);
        console.log(`  Fixed datetime from config: ${triggerConfig.fixed_datetime}`);
        console.log(`  Setting next_execution_at to: ${fixedDateTime.toISOString()}`);
        console.log(`  Scheduling mode: ${rule.scheduling_mode}`);

        await client.query(
          `UPDATE sms_rules SET next_execution_at = $1 WHERE id = $2`,
          [fixedDateTime, rule.id]
        );

        console.log(`  ✓ Updated successfully\n`);
      } else {
        console.log(`Skipping rule: ${rule.name} (no fixed_datetime in trigger_config)\n`);
      }
    }

    console.log('\n=== Verification ===');
    const verifyResult = await client.query(`
      SELECT id, name, next_execution_at, trigger_config
      FROM sms_rules
      WHERE trigger_type = 'booth_based'
        AND status = 'active'
      ORDER BY next_execution_at
    `);

    console.log(`\nActive booth-based rules after update:`);
    verifyResult.rows.forEach(row => {
      console.log(`  - ${row.name}: next_execution_at = ${row.next_execution_at}`);
    });

    // Check current time
    const now = new Date();
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const istNow = new Date(utc + istOffset);

    console.log(`\nCurrent IST time: ${istNow.toISOString().replace('T', ' ').substring(0, 19)} IST`);
    console.log(`Note: Rules with next_execution_at in the past will be executed on the next cron job run (every minute)`);

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixRuleSchedules();
