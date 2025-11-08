const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkTest003() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    const result = await client.query(`
      SELECT id, name, status, trigger_type, next_execution_at, trigger_config, conditions, scheduling_mode
      FROM sms_rules
      WHERE name ILIKE '%test003%'
    `);

    if (result.rows.length === 0) {
      console.log('❌ No rule found matching "Test003"');
      console.log('\nSearching for all rules with "test" in name:');

      const allTests = await client.query(`
        SELECT id, name, status, trigger_type, next_execution_at
        FROM sms_rules
        WHERE name ILIKE '%test%'
        ORDER BY created_at DESC
      `);

      allTests.rows.forEach(rule => {
        console.log(`  - ${rule.name} (${rule.status})`);
      });
      return;
    }

    const rule = result.rows[0];
    console.log('Found Rule: TEST003');
    console.log(`  ID: ${rule.id}`);
    console.log(`  Name: ${rule.name}`);
    console.log(`  Status: ${rule.status}`);
    console.log(`  Trigger Type: ${rule.trigger_type}`);
    console.log(`  Scheduling Mode: ${rule.scheduling_mode}`);
    console.log(`  Next Execution (UTC): ${rule.next_execution_at}`);

    // Convert to IST
    if (rule.next_execution_at) {
      const utcDate = new Date(rule.next_execution_at);
      const istOffset = (5 * 60 + 30) * 60 * 1000;
      const istDate = new Date(utcDate.getTime() + istOffset);
      console.log(`  Next Execution (IST): ${istDate.toISOString().replace('T', ' ').slice(0, 19)} IST`);

      const now = new Date();
      const diff = (now - utcDate) / 60000; // minutes
      console.log(`  Time difference: ${Math.round(diff)} minutes ${diff > 0 ? 'past' : 'until'} execution`);
    }

    console.log(`\n  Trigger Config: ${JSON.stringify(rule.trigger_config, null, 2)}`);
    console.log(`\n  Conditions: ${JSON.stringify(rule.conditions, null, 2)}`);

    // Current time
    const now = new Date();
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    console.log(`\nCurrent time (UTC): ${now.toISOString()}`);
    console.log(`Current time (IST): ${istNow.toISOString().replace('T', ' ').slice(0, 19)} IST`);

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

checkTest003();
