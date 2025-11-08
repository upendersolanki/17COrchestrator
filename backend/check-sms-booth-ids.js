const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkSMSBoothIds() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();

    const result = await client.query(`
      SELECT id, booth_id, phone_e164, template, sent_at
      FROM outbound_sms
      ORDER BY sent_at DESC
      LIMIT 20
    `);

    console.log('Recent SMS records:\n');
    result.rows.forEach((r, i) => {
      console.log(`${i + 1}. Phone: ${r.phone_e164}`);
      console.log(`   Booth ID: ${r.booth_id || 'NULL'}`);
      console.log(`   Template: ${r.template}`);
      console.log(`   Sent: ${r.sent_at}`);
      console.log('');
    });

    // Count NULL vs non-NULL booth_ids
    const counts = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE booth_id IS NULL) as null_count,
        COUNT(*) FILTER (WHERE booth_id IS NOT NULL) as non_null_count
      FROM outbound_sms
    `);

    console.log('Summary:');
    console.log(`  SMS with booth_id: ${counts.rows[0].non_null_count}`);
    console.log(`  SMS without booth_id (NULL): ${counts.rows[0].null_count}`);

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkSMSBoothIds();
