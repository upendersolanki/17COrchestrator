const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkTest009() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get current time
    const now = new Date();
    const istOffset = (5 * 60 + 30) * 60 * 1000;
    const nowIST = new Date(now.getTime() + istOffset);
    console.log('Current Time (UTC):', now.toISOString());
    console.log('Current Time (IST):', nowIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}));
    console.log('');

    // Check TEST009 rule
    console.log('=== TEST009 Rule Details ===');
    const ruleResult = await client.query(`
      SELECT id, name, status, trigger_type, scheduling_mode,
             trigger_config, next_execution_at, last_executed_at,
             total_executions, total_sent, total_failed,
             created_at, updated_at
      FROM sms_rules
      WHERE name = 'Test009'
      ORDER BY created_at DESC
      LIMIT 1
    `);

    if (ruleResult.rows.length > 0) {
      const rule = ruleResult.rows[0];
      console.log(`ID: ${rule.id}`);
      console.log(`Name: ${rule.name}`);
      console.log(`Status: ${rule.status}`);
      console.log(`Trigger Type: ${rule.trigger_type}`);
      console.log(`Scheduling Mode: ${rule.scheduling_mode}`);
      console.log(`Trigger Config:`, JSON.stringify(rule.trigger_config, null, 2));

      if (rule.next_execution_at) {
        const nextExecUTC = new Date(rule.next_execution_at);
        const nextExecIST = new Date(nextExecUTC.getTime() + istOffset);
        console.log(`\nNext Execution (UTC): ${nextExecUTC.toISOString()}`);
        console.log(`Next Execution (IST): ${nextExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
        console.log(`Next Execution Timestamp: ${nextExecUTC.getTime()}`);
        console.log(`Current Timestamp: ${now.getTime()}`);
        console.log(`Time Difference: ${((now.getTime() - nextExecUTC.getTime()) / 60000).toFixed(2)} minutes`);
        console.log(`Should Have Executed: ${now > nextExecUTC ? 'YES' : 'NO'}`);
      } else {
        console.log(`\nNext Execution: NULL (not scheduled or completed)`);
      }

      if (rule.last_executed_at) {
        const lastExecUTC = new Date(rule.last_executed_at);
        const lastExecIST = new Date(lastExecUTC.getTime() + istOffset);
        console.log(`\nLast Execution (UTC): ${lastExecUTC.toISOString()}`);
        console.log(`Last Execution (IST): ${lastExecIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}`);
      } else {
        console.log(`\nLast Execution: Never`);
      }

      console.log(`\nExecution Stats:`);
      console.log(`  Total Executions: ${rule.total_executions}`);
      console.log(`  Total Sent: ${rule.total_sent}`);
      console.log(`  Total Failed: ${rule.total_failed}`);

      // Check template
      console.log('\n=== Template Details ===');
      const templateResult = await client.query(`
        SELECT st.id, st.name, st.status, st.body, st.fast2sms_template_id
        FROM sms_templates st
        JOIN sms_rules sr ON sr.template_id = st.id
        WHERE sr.name = 'Test009'
      `);

      if (templateResult.rows.length > 0) {
        const template = templateResult.rows[0];
        console.log(`Template ID: ${template.id}`);
        console.log(`Template Name: ${template.name}`);
        console.log(`Template Status: ${template.status}`);
        console.log(`Fast2SMS Template ID: ${template.fast2sms_template_id || 'N/A'}`);
        console.log(`Body Preview: ${template.body ? template.body.substring(0, 100) : 'N/A'}...`);
      } else {
        console.log('Template not found!');
      }

      // Check recent SMS logs for this rule
      console.log('\n=== Recent SMS Logs (around scheduled time) ===');
      if (rule.next_execution_at) {
        const scheduledTime = new Date(rule.next_execution_at);
        const smsResult = await client.query(`
          SELECT id, phone_e164, status, error, created_at
          FROM outbound_sms
          WHERE created_at >= ($1::timestamp - interval '10 minutes')
            AND created_at <= ($1::timestamp + interval '10 minutes')
          ORDER BY created_at DESC
          LIMIT 10
        `, [scheduledTime]);

        if (smsResult.rows.length > 0) {
          smsResult.rows.forEach((sms, index) => {
            const smsIST = new Date(sms.created_at.getTime() + istOffset);
            console.log(`${index + 1}. ${sms.phone_e164} - ${sms.status} - ${smsIST.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}${sms.error ? ` - Error: ${sms.error}` : ''}`);
          });
        } else {
          console.log('No SMS found around scheduled time');
        }
      }

    } else {
      console.log('❌ Test009 rule not found');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  }
}

checkTest009();
