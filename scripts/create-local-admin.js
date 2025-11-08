const bcrypt = require('bcryptjs');

async function createAdmin() {
  const password = 'Admin@123';
  const hash = await bcrypt.hash(password, 10);

  console.log('Password:', password);
  console.log('Hash:', hash);
  console.log('\nSQL to create admin user:');
  console.log(`
INSERT INTO admin_users (
  name,
  email,
  password_hash,
  role,
  status,
  email_verified
) VALUES (
  'Local Test Admin',
  'admin@local.test',
  '${hash}',
  'admin',
  'active',
  true
) ON CONFLICT (email) DO UPDATE SET
  password_hash = '${hash}',
  status = 'active',
  email_verified = true;
  `);
}

createAdmin().catch(console.error);
