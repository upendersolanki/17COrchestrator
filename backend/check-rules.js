const { Client } = require('pg');
require('dotenv').config();

async function checkRules() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // First check what columns exist
    const columnsResult = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'sms_rules'
      ORDER BY ordinal_position
    `);

    console.log('\nColumns in sms_rules table:');
    columnsResult.rows.forEach(row => console.log(`  - ${row.column_name}`));
    console.log('');

    const result = await client.query(`
      SELECT
        id,
        name,
        status,
        trigger_type,
        frequency,
        next_execution_at,
        last_executed_at,
        created_at,
        trigger_config
      FROM sms_rules
      ORDER BY created_at DESC
      LIMIT 10
    `);

    console.log('\n=== SMS Rules in Database ===\n');

    if (result.rows.length === 0) {
      console.log('No SMS rules found in database');
    } else {
      result.rows.forEach((row, index) => {
        console.log(`Rule ${index + 1}:`);
        console.log(`  ID: ${row.id}`);
        console.log(`  Name: ${row.name}`);
        console.log(`  Status: ${row.status}`);
        console.log(`  Trigger Type: ${row.trigger_type}`);
        console.log(`  Frequency: ${row.frequency}`);
        console.log(`  Next Execution: ${row.next_execution_at}`);
        console.log(`  Last Executed: ${row.last_executed_at}`);
        console.log(`  Created At: ${row.created_at}`);
        console.log(`  Trigger Config: ${JSON.stringify(row.trigger_config)}`);
        console.log('');
      });
    }

    // Check current time
    const now = new Date();
    console.log(`Current server time: ${now.toISOString()}`);
    console.log(`Current server time (local): ${now.toString()}`);

    // Check IST time
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const istNow = new Date(utc + istOffset);
    console.log(`Current IST time: ${istNow.toISOString().replace('T', ' ').substring(0, 19)} IST`);

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await client.end();
  }
}

checkRules();
