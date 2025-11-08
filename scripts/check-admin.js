const { Client } = require('pg');

async function checkAdmins() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    console.log('Connected to database');

    const result = await client.query(`
      SELECT email, status, role,
             substring(password_hash, 1, 30) as hash_preview,
             created_at, updated_at
      FROM admin_users
      ORDER BY created_at DESC
    `);

    console.log('\n=== Admin Users ===');
    console.log(JSON.stringify(result.rows, null, 2));
    console.log(`\nTotal users: ${result.rows.length}`);

  } catch (error) {
    console.error('ERROR:', error.message);
  } finally {
    await client.end();
  }
}

checkAdmins();
