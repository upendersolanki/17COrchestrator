const { Client } = require('pg');
require('dotenv').config();

async function addStateColumn() {
  // Parse DATABASE_URL or use individual env vars
  let clientConfig;
  if (process.env.DATABASE_URL) {
    clientConfig = {
      connectionString: process.env.DATABASE_URL,
    };
  } else {
    clientConfig = {
      host: process.env.DATABASE_HOST || 'localhost',
      port: parseInt(process.env.DATABASE_PORT || '5432'),
      user: process.env.DATABASE_USER || 'postgres',
      password: process.env.DATABASE_PASSWORD || 'postgres',
      database: process.env.DATABASE_NAME || 'form17c',
    };
  }

  const client = new Client(clientConfig);

  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Add state column if it doesn't exist
    console.log('\n📝 Adding state column to acs table...');
    await client.query(`
      ALTER TABLE acs
      ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'Bihar'
    `);
    console.log('✅ State column added successfully');

    // Update all existing records to Bihar
    console.log('\n🔄 Updating all constituencies to state = Bihar...');
    const result = await client.query(`
      UPDATE acs SET state = 'Bihar'
    `);
    console.log(`✅ Updated ${result.rowCount} constituencies to Bihar`);

    console.log('\n✨ Migration completed successfully!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed');
  }
}

console.log('🚀 Starting migration to add state column...\n');
addStateColumn()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Migration failed:', error);
    process.exit(1);
  });
