const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function resetPassword() {
  const client = new Client({
    connectionString: 'postgresql://form17c_user:form17c_dev_password@localhost:5432/form17c',
  });

  try {
    await client.connect();

    // Generate new hash for 'admin123'
    const newHash = await bcrypt.hash('admin123', 10);
    console.log('Generated hash:', newHash);

    // Update the password
    const result = await client.query(
      'UPDATE admin_users SET password_hash = $1 WHERE email = $2 RETURNING email',
      [newHash, 'admin@example.com']
    );

    console.log('Password updated for:', result.rows[0]?.email);

    // Verify it works
    const user = await client.query('SELECT password_hash FROM admin_users WHERE email = $1', ['admin@example.com']);
    const storedHash = user.rows[0].password_hash;
    const isValid = await bcrypt.compare('admin123', storedHash);

    console.log('Verification test:', isValid ? '✓ SUCCESS' : '✗ FAILED');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.end();
  }
}

resetPassword();
