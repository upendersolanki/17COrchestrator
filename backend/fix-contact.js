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

    // Try to find any contact
    const anyContact = await client.query(`
      SELECT id, name, phone_e164, custom_fields
      FROM sms_contacts
      WHERE active = true
      ORDER BY created_at DESC
      LIMIT 1
    `);

    if (anyContact.rows.length === 0) {
      console.log('No active contacts found');
      await client.end();
      return;
    }

    console.log('\nFound contact:');
    console.log(`  Name: ${anyContact.rows[0].name}`);
    console.log(`  Phone: ${anyContact.rows[0].phone_e164}`);
    console.log(`  Custom Fields: ${JSON.stringify(anyContact.rows[0].custom_fields)}`);

    // Check if this contact has a booth assigned
    const boothAssignment = await client.query(`
      SELECT ba.booth_id, b.booth_uid, b.booth_name
      FROM booth_assignments ba
      JOIN booths b ON b.id = ba.booth_id
      WHERE ba.contact_id = $1
      LIMIT 1
    `, [anyContact.rows[0].id]);

    if (boothAssignment.rows.length > 0) {
      const boothUid = boothAssignment.rows[0].booth_uid;
      console.log(`\nFound booth assignment: ${boothAssignment.rows[0].booth_name} (${boothUid})`);

      // Update the contact with var1 = booth_uid
      await client.query(`
        UPDATE sms_contacts
        SET custom_fields = jsonb_build_object('var1', $1)
        WHERE id = $2
      `, [boothUid, anyContact.rows[0].id]);

      console.log(`✅ Updated contact with custom_fields.var1 = "${boothUid}"`);
    } else {
      // Use a sample value if no booth assigned
      const sampleValue = 'ABC123';
      await client.query(`
        UPDATE sms_contacts
        SET custom_fields = jsonb_build_object('var1', $1)
        WHERE id = $2
      `, [sampleValue, anyContact.rows[0].id]);

      console.log(`✅ Updated contact with sample custom_fields.var1 = "${sampleValue}"`);
      console.log('   (No booth assignment found, using sample value)');
    }

    // Verify
    const verification = await client.query(`
      SELECT name, phone_e164, custom_fields
      FROM sms_contacts
      WHERE id = $1
    `, [anyContact.rows[0].id]);

    console.log('\nVerification:');
    console.log(`  Name: ${verification.rows[0].name}`);
    console.log(`  Phone: ${verification.rows[0].phone_e164}`);
    console.log(`  Custom Fields: ${JSON.stringify(verification.rows[0].custom_fields)}`);

  } else {
    console.log('\nFound contact:');
    console.log(`  Name: ${contact.rows[0].name}`);
    console.log(`  Phone: ${contact.rows[0].phone_e164}`);
    console.log(`  Current Custom Fields: ${JSON.stringify(contact.rows[0].custom_fields)}`);

    // Check if this contact has a booth assigned
    const boothAssignment = await client.query(`
      SELECT ba.booth_id, b.booth_uid, b.booth_name
      FROM booth_assignments ba
      JOIN booths b ON b.id = ba.booth_id
      WHERE ba.contact_id = $1
      LIMIT 1
    `, [contact.rows[0].id]);

    if (boothAssignment.rows.length > 0) {
      const boothUid = boothAssignment.rows[0].booth_uid;
      console.log(`\nFound booth assignment: ${boothAssignment.rows[0].booth_name} (${boothUid})`);

      // Update the contact with var1 = booth_uid
      await client.query(`
        UPDATE sms_contacts
        SET custom_fields = jsonb_build_object('var1', $1)
        WHERE id = $2
      `, [boothUid, contact.rows[0].id]);

      console.log(`✅ Updated contact with custom_fields.var1 = "${boothUid}"`);
    } else {
      // Use a sample value if no booth assigned
      const sampleValue = 'ABC123';
      await client.query(`
        UPDATE sms_contacts
        SET custom_fields = jsonb_build_object('var1', $1)
        WHERE id = $2
      `, [sampleValue, contact.rows[0].id]);

      console.log(`✅ Updated contact with sample custom_fields.var1 = "${sampleValue}"`);
      console.log('   (No booth assignment found, using sample value)');
    }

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
  }

  await client.end();
}).catch(err => {
  console.error('Error:', err);
  client.end();
});
