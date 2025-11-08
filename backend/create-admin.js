const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function createAdminUser() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || 'postgresql://form17c_prod:AGPadc8beLZw0i50GIsFCGJkYsdKBppP@postgres:5432/form17c',
  });

  try {
    await client.connect();
    console.log('✓ Connected to database');

    // Generate password hash
    const password = 'ChangeMe2024!';
    const passwordHash = await bcrypt.hash(password, 10);
    console.log('✓ Generated password hash');

    // Check if admin user already exists
    const existingUser = await client.query(
      'SELECT email FROM admin_users WHERE email = $1',
      ['admin@example.org']
    );

    if (existingUser.rows.length > 0) {
      console.log('⚠ Admin user already exists');

      // Update the password and set status to active
      await client.query(
        'UPDATE admin_users SET password_hash = $1, status = $2 WHERE email = $3',
        [passwordHash, 'active', 'admin@example.org']
      );
      console.log('✓ Updated admin user password and activated account');
    } else {
      // Create the admin user with active status
      await client.query(
        `INSERT INTO admin_users (name, email, password_hash, role, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
        ['System Administrator', 'admin@example.org', passwordHash, 'admin', 'active']
      );
      console.log('✓ Created new admin user with active status');
    }

    console.log('\n═══════════════════════════════════════');
    console.log('   DEFAULT ADMIN CREDENTIALS');
    console.log('═══════════════════════════════════════');
    console.log('   Email:    admin@example.org');
    console.log('   Password: ChangeMe2024!');
    console.log('═══════════════════════════════════════');
    console.log('⚠  IMPORTANT: Change this password after first login!\n');

  } catch (error) {
    console.error('✗ Error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

createAdminUser();
