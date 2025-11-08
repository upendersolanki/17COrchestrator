const { Client } = require('pg');
require('dotenv').config();

async function checkSchema() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Get the current template
    const result = await client.query(`
      SELECT *
      FROM sms_templates
      WHERE name = 'initial'
      LIMIT 1
    `);

    if (result.rows.length > 0) {
      console.log('Current template structure:');
      console.log(JSON.stringify(result.rows[0], null, 2));
    } else {
      console.log('No template found with name "initial"');
    }

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await client.end();
  }
}

checkSchema();
