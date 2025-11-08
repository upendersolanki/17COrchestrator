const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

client.connect().then(async () => {
  console.log('=== LATEST CAMPAIGN ERROR_LOG ===');
  const campaign = await client.query(`
    SELECT name, error_log
    FROM sms_campaigns
    WHERE status = 'failed' OR status = 'completed'
    ORDER BY updated_at DESC
    LIMIT 1
  `);

  if (campaign.rows[0]) {
    console.log(`Campaign: ${campaign.rows[0].name}`);
    console.log(`Error Log:`, JSON.stringify(campaign.rows[0].error_log, null, 2));
  }

  console.log('\n=== LATEST TEMPLATE ===');
  const template = await client.query(`
    SELECT name, variables, dlt_template_id, content
    FROM sms_templates
    WHERE status = 'active'
    ORDER BY created_at DESC
    LIMIT 1
  `);

  if (template.rows[0]) {
    console.log(`Name: ${template.rows[0].name}`);
    console.log(`DLT Template ID: ${template.rows[0].dlt_template_id}`);
    console.log(`Variables (type=${typeof template.rows[0].variables}):`, template.rows[0].variables);
    console.log(`Content: ${template.rows[0].content}`);
  }

  console.log('\n=== LATEST SMS CONTACT ===');
  const contact = await client.query(`
    SELECT name, phone_e164, custom_fields
    FROM sms_contacts
    WHERE active = true
    ORDER BY created_at DESC
    LIMIT 1
  `);

  if (contact.rows[0]) {
    console.log(`Name: ${contact.rows[0].name}`);
    console.log(`Phone: ${contact.rows[0].phone_e164}`);
    console.log(`Custom Fields:`, contact.rows[0].custom_fields);
  }

  await client.end();
}).catch(err => console.error(err));
