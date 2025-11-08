const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function resetAdmin() {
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

    const email = 'admin@form17c.com';
    const password = 'Admin@123456';
    const hash = await bcrypt.hash(password, 10);

    console.log('Resetting password for:', email);
    console.log('New password:', password);

    const result = await client.query(
      'UPDATE admin_users SET password_hash = $1, status = $2 WHERE email = $3 RETURNING id, name, email, role, status',
      [hash, 'active', email]
    );

    if (result.rows.length > 0) {
      console.log('\n✅ Successfully updated user:');
      console.log(result.rows[0]);

      // Verify the hash
      const verifyResult = await client.query(
        'SELECT password_hash FROM admin_users WHERE email = $1',
        [email]
      );

      const storedHash = verifyResult.rows[0].password_hash;
      const isValid = await bcrypt.compare(password, storedHash);
      console.log('\n✅ Password validates correctly:', isValid);

      console.log('\n=== LOGIN CREDENTIALS ===');
      console.log('URL: http://localhost:3001');
      console.log('Email:', email);
      console.log('Password:', password);
      console.log('========================\n');
    } else {
      console.log('❌ No user found with email:', email);
    }

    await client.end();
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

resetAdmin();
