const { Client } = require('pg');

// Get DATABASE_URL from environment
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('DATABASE_URL environment variable is required');
  process.exit(1);
}

async function createAdmin() {
  const client = new Client({
    connectionString: DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Check if admin already exists
    const checkResult = await client.query(
      'SELECT * FROM admin_users WHERE email = $1',
      ['admin@example.com']
    );

    if (checkResult.rows.length > 0) {
      console.log('Admin user already exists');
      return;
    }

    // Insert admin user
    // Password is 'admin123' hashed with bcrypt
    const passwordHash = '$2a$10$7BVjC39wv/EFtLCqju9SMOlCkqy2fnD9asWcg5YET3Z1US2o8/lvu';

    await client.query(
      `INSERT INTO admin_users (id, email, password_hash, role, name, status, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, 'admin', 'System Administrator', 'active', NOW(), NOW())`,
      ['admin@example.com', passwordHash]
    );

    console.log('');
    console.log('✓ Admin user created successfully!');
    console.log('');
    console.log('Login credentials:');
    console.log('  Email: admin@example.com');
    console.log('  Password: admin123');
    console.log('');

  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

createAdmin();
