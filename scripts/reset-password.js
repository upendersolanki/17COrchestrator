const bcrypt = require('bcryptjs');

async function createHash() {
  const password = 'LocalAdmin123!';
  const saltRounds = 10;

  // Using bcryptjs like the backend does
  const hash = await bcrypt.hash(password, saltRounds);

  console.log('New Password:', password);
  console.log('Hash:', hash);
  console.log('\n=== Testing hash validation ===');
  const isValid = await bcrypt.compare(password, hash);
  console.log('Hash validates correctly:', isValid);

  console.log('\n=== SQL to update password ===');
  console.log(`UPDATE admin_users SET password_hash = '${hash}' WHERE email = 'admin@local.test';`);
}

createHash().catch(console.error);
