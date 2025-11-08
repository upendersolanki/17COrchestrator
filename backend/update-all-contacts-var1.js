const { Client } = require('pg');
require('dotenv').config();

async function updateAllContactsWithVar1() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get all contacts that need var1 field
    const contactsQuery = await client.query(`
      SELECT
        sc.id as contact_id,
        sc.name,
        sc.phone_e164,
        sc.custom_fields,
        b.booth_uid
      FROM sms_contacts sc
      LEFT JOIN contacts c ON c.id = sc.contact_id
      LEFT JOIN booths b ON b.id = c.booth_id
      ORDER BY sc.id
    `);

    console.log(`Found ${contactsQuery.rows.length} contacts to update\n`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const contact of contactsQuery.rows) {
      if (!contact.booth_uid) {
        console.log(`⚠️  Skipping ${contact.name} (${contact.phone_e164}) - no booth found`);
        skippedCount++;
        continue;
      }

      // Update contact with var1 field
      await client.query(`
        UPDATE sms_contacts
        SET custom_fields = jsonb_build_object('var1', $1::text)
        WHERE id = $2
      `, [contact.booth_uid, contact.contact_id]);

      console.log(`✅ Updated ${contact.name} (${contact.phone_e164}) - var1: ${contact.booth_uid}`);
      updatedCount++;
    }

    console.log(`\n=== Summary ===`);
    console.log(`Total contacts: ${contactsQuery.rows.length}`);
    console.log(`Updated: ${updatedCount}`);
    console.log(`Skipped (no booth): ${skippedCount}`);

    // Verify a few samples
    console.log(`\n=== Verification (first 3 contacts) ===`);
    const verification = await client.query(`
      SELECT name, phone_e164, custom_fields
      FROM sms_contacts
      ORDER BY id
      LIMIT 3
    `);

    verification.rows.forEach(contact => {
      console.log(`${contact.name}: ${JSON.stringify(contact.custom_fields)}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

updateAllContactsWithVar1();
