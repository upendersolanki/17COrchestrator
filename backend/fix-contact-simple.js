const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

client.connect().then(async () => {
  console.log('=== FIXING CONTACT CUSTOM FIELDS ===');

  // Get the contact used in the campaign
  const contact = await client.query(`
    SELECT id, name, phone_e164, custom_fields
    FROM sms_contacts
    WHERE phone_e164 = '+919871364683'
    LIMIT 1
  `);

  if (contact.rows.length === 0) {
    console.log('Contact with phone +919871364683 not found');
    await client.end();
    return;
  }

  console.log('\nFound contact:');
  console.log(`  Name: ${contact.rows[0].name}`);
  console.log(`  Phone: ${contact.rows[0].phone_e164}`);
  console.log(`  Current Custom Fields: ${JSON.stringify(contact.rows[0].custom_fields)}`);

  // Get a sample booth_uid to use
  const booth = await client.query(`
    SELECT booth_uid, booth_name
    FROM booths
    ORDER BY created_at DESC
    LIMIT 1
  `);

  let var1Value;
  if (booth.rows.length > 0) {
    var1Value = booth.rows[0].booth_uid;
    console.log(`\nUsing booth_uid from: ${booth.rows[0].booth_name} (${var1Value})`);
  } else {
    var1Value = 'SAMPLE_UID_123';
    console.log(`\nNo booths found, using sample value: ${var1Value}`);
  }

  // Update the contact with var1
  await client.query(`
    UPDATE sms_contacts
    SET custom_fields = jsonb_build_object('var1', $1::text)
    WHERE id = $2
  `, [var1Value, contact.rows[0].id]);

  console.log(`\n✅ Updated contact with custom_fields.var1 = "${var1Value}"`);

  // Verify
  const verification = await client.query(`
    SELECT name, phone_e164, custom_fields
    FROM sms_contacts
    WHERE id = $1
  `, [contact.rows[0].id]);

  console.log('\nVerification:');
  console.log(`  Name: ${verification.rows[0].name}`);
  console.log(`  Phone: ${verification.rows[0].phone_e164}`);
  console.log(`  Custom Fields: ${JSON.stringify(verification.rows[0].custom_fields)}`);

  // Show what the rendered message would look like
  const templateContent = `Dear BLA,

Please take clear photos of Form 17 (front and back) and share them on the link: https://incshakti.com/u/{#var#}

Bihar Connect Center
Indian National Congress`;

  const renderedMessage = templateContent.replace('{#var#}', var1Value);
  console.log('\nRendered Message:');
  console.log(renderedMessage);

  console.log('\nVariable Values for Fast2SMS:');
  console.log(`  variables_values: "${var1Value}"`);

  await client.end();
}).catch(err => {
  console.error('Error:', err);
  client.end();
});
