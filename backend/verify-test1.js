const { Client } = require('pg');
require('dotenv').config();

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const result = await client.query(`SELECT name, conditions FROM sms_rules WHERE name = 'Test1'`);
    if (result.rows.length > 0) {
      console.log('Test1 rule booth_status:', JSON.stringify(result.rows[0].conditions.booth_status, null, 2));
    } else {
      console.log('Test1 rule not found');
    }
  } finally {
    await client.end();
  }
})();
