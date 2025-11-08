const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function resetExistingAdmin() {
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

    const email = 'solanki.upender@gmail.com';
    const password = 'LocalTest123!';
    const hash = await bcrypt.hash(password, 10);

    console.log('Email:', email);
    console.log('New Password:', password);
    console.log('Generated hash:', hash);

    const result = await client.query(
      'UPDATE admin_users SET password_hash = $1 WHERE email = $2 RETURNING id, name, email, role, status',
      [hash, email]
    );

    if (result.rows.length > 0) {
      console.log('\nSuccessfully updated user:');
      console.log(result.rows[0]);

      // Verify the hash
      const verifyResult = await client.query(
        'SELECT password_hash FROM admin_users WHERE email = $1',
        [email]
      );

      const storedHash = verifyResult.rows[0].password_hash;
      const isValid = await bcrypt.compare(password, storedHash);
      console.log('\nPassword validates correctly:', isValid);

      console.log('\n=== Login Credentials ===');
      console.log('Email:', email);
      console.log('Password:', password);
      console.log('URL: http://localhost:3001');
    } else {
      console.log('No user found with that email');
    }

    await client.end();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

resetExistingAdmin();
