const { Client } = require('pg');
require('dotenv').config();

async function updateContactsWithToken() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Update all sms_contacts with upload_token instead of booth_uid
    const updateResult = await client.query(`
      UPDATE sms_contacts sc
      SET custom_fields = jsonb_build_object('var1', b.upload_token)
      FROM contacts c
      JOIN booths b ON b.id = c.booth_id
      WHERE sc.contact_id = c.id
        AND b.upload_token IS NOT NULL
      RETURNING sc.name, sc.phone_e164, sc.custom_fields, b.booth_uid, b.upload_token
    `);

    console.log(`Updated ${updateResult.rows.length} contacts with upload tokens:\n`);
    updateResult.rows.forEach(c => {
      console.log(`✅ ${c.name} (Booth: ${c.booth_uid})`);
      console.log(`   Token: ${c.upload_token}`);
      console.log(`   var1: ${c.custom_fields.var1}\n`);
    });

    // Check for any contacts without tokens
    const withoutToken = await client.query(`
      SELECT sc.name, sc.phone_e164, b.booth_uid
      FROM sms_contacts sc
      JOIN contacts c ON c.id = sc.contact_id
      JOIN booths b ON b.id = c.booth_id
      WHERE b.upload_token IS NULL
    `);

    if (withoutToken.rows.length > 0) {
      console.log(`\n⚠️  ${withoutToken.rows.length} contacts have booths without upload tokens:`);
      withoutToken.rows.forEach(c => {
        console.log(`   ${c.name} - Booth: ${c.booth_uid}`);
      });
    }

    // Verification
    console.log('\n=== Final Verification ===');
    const verification = await client.query(`
      SELECT
        sc.name,
        sc.phone_e164,
        sc.custom_fields,
        b.booth_uid,
        b.upload_token
      FROM sms_contacts sc
      LEFT JOIN contacts c ON c.id = sc.contact_id
      LEFT JOIN booths b ON b.id = c.booth_id
      ORDER BY sc.name
    `);

    verification.rows.forEach(c => {
      console.log(`${c.name}:`);
      console.log(`  Booth: ${c.booth_uid || 'NO BOOTH'}`);
      console.log(`  Token: ${c.upload_token || 'NO TOKEN'}`);
      console.log(`  var1: ${c.custom_fields?.var1 || 'MISSING'}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

updateContactsWithToken();
