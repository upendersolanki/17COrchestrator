const { Client } = require('pg');
require('dotenv').config();

async function updateTemplateId() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Update the DLT template ID from 19-digit to 6-digit Fast2SMS message ID
    const result = await client.query(`
      UPDATE sms_templates
      SET
        dlt_template_id = '201542',
        updated_at = CURRENT_TIMESTAMP
      WHERE name = 'Form 17C'
      RETURNING *
    `);

    if (result.rows.length > 0) {
      const template = result.rows[0];
      console.log('✅ Successfully updated template:');
      console.log(`  Name: ${template.name}`);
      console.log(`  DLT Template ID: ${template.dlt_template_id} (was: 1707176196918353805)`);
      console.log(`  Sender ID: ${template.sender_id}`);
      console.log(`  Route: ${template.route}`);
      console.log(`  Variables: ${JSON.stringify(template.variables)}`);
      console.log(`  Content: ${template.content.substring(0, 100)}...`);
    } else {
      console.log('⚠️ No template found with name "Form 17C"');
    }

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await client.end();
  }
}

updateTemplateId();
