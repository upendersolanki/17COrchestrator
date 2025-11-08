const { Client } = require('pg');

const connectionString = 'postgresql://form17c_user:form17c_dev_password@localhost:5432/form17c';

async function runMigration() {
  const client = new Client({ connectionString });

  try {
    console.log('🚀 Starting AI validation fields migration...\n');

    await client.connect();
    console.log('Connected to database\n');

    // Add AI validation columns
    console.log('➕ Adding AI validation columns to uploads table...');

    await client.query(`
      ALTER TABLE uploads
      ADD COLUMN IF NOT EXISTS ai_validated BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_is_valid BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_is_form17c BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_quality_score INTEGER,
      ADD COLUMN IF NOT EXISTS ai_is_complete BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_is_readable BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_is_filled BOOLEAN,
      ADD COLUMN IF NOT EXISTS ai_issues JSONB,
      ADD COLUMN IF NOT EXISTS ai_confidence INTEGER,
      ADD COLUMN IF NOT EXISTS ai_validated_at TIMESTAMPTZ
    `);

    console.log('   ✅ AI validation columns added\n');

    // Create indexes
    console.log('📊 Creating indexes...');

    await client.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_ai_is_valid"
      ON uploads (ai_is_valid)
    `);
    console.log('   ✅ Index on ai_is_valid created');

    await client.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_ai_validated"
      ON uploads (ai_validated)
    `);
    console.log('   ✅ Index on ai_validated created\n');

    console.log('✅ Migration completed successfully!\n');

    await client.end();
    console.log('🔌 Database connection closed\n');

    console.log('✨ Migration script completed');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    await client.end();
    process.exit(1);
  }
}

runMigration();
