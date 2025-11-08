const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkTest009Execution() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    const now = new Date();
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const nowIST = new Date(now.getTime() + istOffset);

    console.log('Current time (UTC):', now.toISOString());
    console.log('Current time (IST):', nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}));
    console.log('');

    // Check Test009 current status
    console.log('=== Test009 Current Status ===');
    const ruleResult = await client.query(`
      SELECT id, name, status, next_execution_at, total_executions, last_executed_at
      FROM sms_rules
      WHERE name = 'Test009'
    `);

    if (ruleResult.rows.length > 0) {
      const rule = ruleResult.rows[0];
      console.log('Name:', rule.name);
      console.log('Status:', rule.status);
      console.log('Total Executions:', rule.total_executions);

      if (rule.next_execution_at) {
        const nextExecIST = new Date(rule.next_execution_at.getTime() + istOffset);
        console.log('Next execution (UTC):', rule.next_execution_at.toISOString());
        console.log('Next execution (IST):', nextExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}));
      }

      if (rule.last_executed_at) {
        const lastExecIST = new Date(rule.last_executed_at.getTime() + istOffset);
        console.log('Last executed (UTC):', rule.last_executed_at.toISOString());
        console.log('Last executed (IST):', lastExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}));
      } else {
        console.log('Last executed: Never');
      }
    } else {
      console.log('Test009 not found');
    }

    // Check recent SMS sent by Test009
    console.log('\n=== Recent SMS from Test009 ===');
    const smsResult = await client.query(`
      SELECT id, phone_e164, status, body, error, created_at
      FROM outbound_sms
      WHERE rule_name = 'Test009'
      ORDER BY created_at DESC
      LIMIT 10
    `);

    if (smsResult.rows.length > 0) {
      smsResult.rows.forEach((sms, index) => {
        const createdIST = new Date(sms.created_at.getTime() + istOffset);
        console.log(`\n--- SMS #${index + 1} ---`);
        console.log(`Phone: ${sms.phone_e164}`);
        console.log(`Status: ${sms.status}`);
        console.log(`Sent at (IST): ${createdIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
        if (sms.error) {
          console.log(`Error: ${sms.error}`);
        }
        const bodyPreview = sms.body ? sms.body.substring(0, 60) : 'N/A';
        console.log(`Body: ${bodyPreview}...`);
      });
    } else {
      console.log('No SMS sent by Test009 yet');
    }

    // Check execution logs
    console.log('\n=== Test009 Execution Logs ===');
    const logsResult = await client.query(`
      SELECT id, status, error_message, recipients_sent, recipients_failed, executed_at
      FROM sms_rule_executions
      WHERE rule_id = (SELECT id FROM sms_rules WHERE name = 'Test009')
      ORDER BY executed_at DESC
      LIMIT 5
    `);

    if (logsResult.rows.length > 0) {
      logsResult.rows.forEach((log, index) => {
        const executedIST = new Date(log.executed_at.getTime() + istOffset);
        console.log(`\n--- Execution #${index + 1} ---`);
        console.log(`Status: ${log.status}`);
        console.log(`Executed at (IST): ${executedIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
        console.log(`Recipients sent: ${log.recipients_sent}`);
        console.log(`Recipients failed: ${log.recipients_failed}`);
        if (log.error_message) {
          console.log(`Error: ${log.error_message}`);
        }
      });
    } else {
      console.log('No execution logs found for Test009');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  }
}

checkTest009Execution();
