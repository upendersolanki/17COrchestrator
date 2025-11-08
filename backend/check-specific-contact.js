const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

client.connect().then(async () => {
  console.log('=== CHECKING CONTACT USED IN FAILED CAMPAIGN ===');

  const contact = await client.query(`
    SELECT id, name, phone_e164, custom_fields
    FROM sms_contacts
    WHERE phone_e164 = '+919871364683'
    LIMIT 1
  `);

  if (contact.rows.length > 0) {
    console.log(`Name: ${contact.rows[0].name}`);
    console.log(`Phone: ${contact.rows[0].phone_e164}`);
    console.log(`Custom Fields: ${JSON.stringify(contact.rows[0].custom_fields)}`);
    console.log(`Custom Fields Type: ${typeof contact.rows[0].custom_fields}`);

    if (contact.rows[0].custom_fields && contact.rows[0].custom_fields.var1) {
      console.log(`\n✅ var1 is present: "${contact.rows[0].custom_fields.var1}"`);
    } else {
      console.log(`\n❌ var1 is missing or empty!`);
    }
  } else {
    console.log('Contact not found');
  }

  await client.end();
}).catch(err => {
  console.error('Error:', err);
  client.end();
});
