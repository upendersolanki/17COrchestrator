const { Client } = require('pg');

// Connection string - update if different
const connectionString = 'postgresql://form17c_user:form17c_dev_password@localhost:5432/form17c';

async function runMigration() {
  const client = new Client({ connectionString });

  try {
    await client.connect();
    console.log('Connected to database');

    // Add manual verification columns to uploads table
    console.log('Adding manual verification columns to uploads table...');

    await client.query(`
      ALTER TABLE uploads
      ADD COLUMN IF NOT EXISTS manual_verified BOOLEAN,
      ADD COLUMN IF NOT EXISTS manual_is_valid BOOLEAN,
      ADD COLUMN IF NOT EXISTS manual_verified_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS manual_verified_by TEXT,
      ADD COLUMN IF NOT EXISTS manual_remarks TEXT
    `);

    console.log('Manual verification columns added successfully');

    // Create indexes for performance
    console.log('Creating indexes...');

    await client.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_manual_verified" ON uploads (manual_verified);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_manual_is_valid" ON uploads (manual_is_valid);
    `);

    console.log('Indexes created successfully');

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await client.end();
    console.log('Database connection closed');
  }
}

runMigration()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
