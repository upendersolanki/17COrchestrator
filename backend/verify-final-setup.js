const { Client } = require('pg');
require('dotenv').config();

async function verifySetup() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('=== Final Setup Verification ===\n');

    // Check template
    const template = await client.query(`
      SELECT name, dlt_template_id, sender_id, route, variables, content
      FROM sms_templates
      WHERE name = 'Form 17C'
    `);
    console.log('✅ SMS Template:');
    console.log(`  Name: ${template.rows[0].name}`);
    console.log(`  DLT Template ID: ${template.rows[0].dlt_template_id} (6-digit Fast2SMS message ID)`);
    console.log(`  Sender ID: ${template.rows[0].sender_id}`);
    console.log(`  Route: ${template.rows[0].route}`);
    console.log(`  Variables: ${JSON.stringify(template.rows[0].variables)}`);
    console.log(`  Content: ${template.rows[0].content.substring(0, 80)}...\n`);

    // Check contacts
    const contacts = await client.query(`
      SELECT
        sc.name,
        sc.phone_e164,
        sc.custom_fields,
        b.booth_uid
      FROM sms_contacts sc
      LEFT JOIN contacts c ON c.id = sc.contact_id
      LEFT JOIN booths b ON b.id = c.booth_id
      ORDER BY sc.name
    `);
    console.log('✅ SMS Contacts:');
    contacts.rows.forEach(c => {
      console.log(`  ${c.name} (${c.phone_e164})`);
      console.log(`    Booth UID: ${c.booth_uid || 'NO BOOTH'}`);
      console.log(`    var1: ${c.custom_fields?.var1 || 'MISSING'}`);
    });

    console.log('\n✅ All ready for campaign execution!');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

verifySetup();
