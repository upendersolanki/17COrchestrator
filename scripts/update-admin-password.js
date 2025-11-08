const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function updatePassword() {
  const client = new Client({
    host: 'localhost',
    port: 5433,
    database: 'form17c',
    user: 'form17c_prod',
    password: 'AGPadc8beLZw0i50GIsFCGJkYsdKBppP',
  });

  try {
    await client.connect();
    console.log('Connected to database');

    const password = 'LocalAdmin123!';
    const hash = await bcrypt.hash(password, 10);

    console.log('Generated password:', password);
    console.log('Generated hash:', hash);

    const result = await client.query(
      'UPDATE admin_users SET password_hash = $1 WHERE email = $2 RETURNING id, email, role',
      [hash, 'admin@local.test']
    );

    console.log('Updated user:', result.rows[0]);

    // Verify the hash
    const verifyResult = await client.query(
      'SELECT password_hash FROM admin_users WHERE email = $1',
      ['admin@local.test']
    );

    const storedHash = verifyResult.rows[0].password_hash;
    console.log('\nStored hash in DB:', storedHash);

    const isValid = await bcrypt.compare(password, storedHash);
    console.log('Password validates correctly:', isValid);

    await client.end();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

updatePassword();
