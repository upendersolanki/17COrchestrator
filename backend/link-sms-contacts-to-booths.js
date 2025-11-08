const { Client } = require('pg');
require('dotenv').config();

async function linkContactsToBooths() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // First, let's see what we have
    console.log('=== Checking sms_contacts ===');
    const smsContacts = await client.query(`
      SELECT id, name, phone_e164, contact_id
      FROM sms_contacts
      ORDER BY id
    `);
    console.log(`Found ${smsContacts.rows.length} SMS contacts:`);
    smsContacts.rows.forEach(c => {
      console.log(`  ${c.name} (${c.phone_e164}) - contact_id: ${c.contact_id || 'NULL'}`);
    });

    console.log('\n=== Checking contacts table ===');
    const contacts = await client.query(`
      SELECT c.id, c.contact_name, c.phone_e164, b.booth_uid
      FROM contacts c
      LEFT JOIN booths b ON b.id = c.booth_id
      ORDER BY c.id
    `);
    console.log(`Found ${contacts.rows.length} contacts:`);
    contacts.rows.forEach(c => {
      console.log(`  ${c.contact_name} (${c.phone_e164}) - booth: ${c.booth_uid || 'NULL'}`);
    });

    // Try to link sms_contacts to contacts by phone number
    console.log('\n=== Linking sms_contacts to contacts ===');
    let linkedCount = 0;

    for (const smsContact of smsContacts.rows) {
      const matchingContact = await client.query(`
        SELECT id
        FROM contacts
        WHERE phone_e164 = $1
        LIMIT 1
      `, [smsContact.phone_e164]);

      if (matchingContact.rows.length > 0) {
        await client.query(`
          UPDATE sms_contacts
          SET contact_id = $1
          WHERE id = $2
        `, [matchingContact.rows[0].id, smsContact.id]);

        console.log(`✅ Linked ${smsContact.name} to contact`);
        linkedCount++;
      } else {
        console.log(`⚠️  No matching contact found for ${smsContact.name} (${smsContact.phone_e164})`);
      }
    }

    console.log(`\n=== Summary ===`);
    console.log(`Linked: ${linkedCount}`);
    console.log(`Not linked: ${smsContacts.rows.length - linkedCount}`);

    // Now update var1 for all linked contacts
    console.log('\n=== Updating var1 for linked contacts ===');
    const updateResult = await client.query(`
      UPDATE sms_contacts sc
      SET custom_fields = jsonb_build_object('var1', b.booth_uid)
      FROM contacts c
      JOIN booths b ON b.id = c.booth_id
      WHERE sc.contact_id = c.id
      RETURNING sc.name, sc.phone_e164, sc.custom_fields
    `);

    console.log(`Updated ${updateResult.rows.length} contacts:`);
    updateResult.rows.forEach(c => {
      console.log(`  ${c.name}: ${JSON.stringify(c.custom_fields)}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

linkContactsToBooths();
