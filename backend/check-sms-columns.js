const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkColumns() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Checking outbound_sms table columns...\n');

    const result = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'outbound_sms'
      ORDER BY ordinal_position
    `);

    console.log('outbound_sms columns:');
    result.rows.forEach(r => {
      console.log(`  ${r.column_name}: ${r.data_type}`);
    });

    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkColumns();
