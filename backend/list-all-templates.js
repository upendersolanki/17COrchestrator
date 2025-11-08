const { Client } = require('pg');
require('dotenv').config();

async function listTemplates() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get all templates
    const result = await client.query(`
      SELECT *
      FROM sms_templates
      ORDER BY created_at DESC
    `);

    console.log(`Found ${result.rows.length} template(s):\n`);
    result.rows.forEach((template, index) => {
      console.log(`Template #${index + 1}:`);
      console.log(JSON.stringify(template, null, 2));
      console.log('---\n');
    });

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await client.end();
  }
}

listTemplates();
