const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function verifyTest003Execution() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Check TEST003 execution statistics
    console.log('=== TEST003 Rule Statistics ===');
    const ruleResult = await client.query(`
      SELECT id, name, status, total_executions, total_sent, total_failed,
             last_executed_at, next_execution_at
      FROM sms_rules
      WHERE name = 'TEST003'
    `);

    if (ruleResult.rows.length > 0) {
      const rule = ruleResult.rows[0];
      console.log(`Name: ${rule.name}`);
      console.log(`Status: ${rule.status}`);
      console.log(`Total Executions: ${rule.total_executions}`);
      console.log(`Total Sent: ${rule.total_sent}`);
      console.log(`Total Failed: ${rule.total_failed}`);

      if (rule.last_executed_at) {
        const istOffset = (5 * 60 + 30) * 60 * 1000;
        const lastExecIST = new Date(rule.last_executed_at.getTime() + istOffset);
        console.log(`Last Executed (IST): ${lastExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
      } else {
        console.log(`Last Executed: Never`);
      }

      if (rule.next_execution_at) {
        const istOffset = (5 * 60 + 30) * 60 * 1000;
        const nextExecIST = new Date(rule.next_execution_at.getTime() + istOffset);
        console.log(`Next Execution (IST): ${nextExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
      } else {
        console.log(`Next Execution: None (paused or one-time rule completed)`);
      }

      console.log('\n=== Recent SMS Sent (around last execution time) ===');
      // Get SMS sent around the last execution time
      const smsLogsResult = await client.query(`
        SELECT id, phone_e164, status, body, error, role, created_at
        FROM outbound_sms
        WHERE created_at >= ($1::timestamp - interval '5 minutes')
          AND created_at <= ($1::timestamp + interval '5 minutes')
        ORDER BY created_at DESC
        LIMIT 10
      `, [rule.last_executed_at]);

      if (smsLogsResult.rows.length > 0) {
        smsLogsResult.rows.forEach((log, index) => {
          console.log(`\n--- SMS #${index + 1} ---`);
          console.log(`Recipient: ${log.phone_e164}`);
          console.log(`Role: ${log.role}`);
          console.log(`Status: ${log.status}`);

          const istOffset = (5 * 60 + 30) * 60 * 1000;
          const createdIST = new Date(log.created_at.getTime() + istOffset);
          console.log(`Sent At (IST): ${createdIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);

          if (log.status === 'failed' || log.status === 'error') {
            console.log(`Error: ${log.error || 'N/A'}`);
          }

          // Show first 150 chars of body to verify token is included
          const bodyPreview = log.body ? log.body.substring(0, 150) : 'N/A';
          console.log(`Body Preview: ${bodyPreview}${log.body && log.body.length > 150 ? '...' : ''}`);
        });
      } else {
        console.log('No SMS found around last execution time');
      }

      // Summary
      console.log('\n=== Summary ===');
      if (rule.total_executions === 0) {
        console.log('⚠️  Rule has not executed yet since reactivation');
      } else if (rule.total_sent > 0) {
        console.log(`✅ SUCCESS! ${rule.total_sent} SMS sent successfully`);
        if (rule.total_failed > 0) {
          console.log(`⚠️  ${rule.total_failed} SMS failed`);
        }
      } else if (rule.total_failed > 0) {
        console.log(`❌ All ${rule.total_failed} SMS failed. Check error logs above.`);
      }

    } else {
      console.log('❌ TEST003 rule not found');
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

verifyTest003Execution();
