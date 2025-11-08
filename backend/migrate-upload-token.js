const { Client } = require('pg');

async function migrateUploadToken() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || 'postgresql://form17c_prod:AGPadc8beLZw0i50GIsFCGJkYsdKBppP@postgres:5432/form17c',
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Add upload_token column
    await client.query('ALTER TABLE booths ADD COLUMN IF NOT EXISTS upload_token text NULL');
    console.log('Added upload_token column');

    // Add token_expires_at column
    await client.query('ALTER TABLE booths ADD COLUMN IF NOT EXISTS token_expires_at timestamptz NULL');
    console.log('Added token_expires_at column');

    // Add unique constraint on upload_token
    try {
      await client.query('ALTER TABLE booths ADD CONSTRAINT booths_upload_token_key UNIQUE (upload_token)');
      console.log('Added unique constraint on upload_token');
    } catch (e) {
      if (e.message.includes('already exists')) {
        console.log('Unique constraint already exists');
      } else {
        throw e;
      }
    }

    // Add index on upload_token
    try {
      await client.query('CREATE INDEX idx_booths_upload_token ON booths(upload_token)');
      console.log('Created index on upload_token');
    } catch (e) {
      if (e.message.includes('already exists')) {
        console.log('Index already exists');
      } else {
        throw e;
      }
    }

    console.log('Migration completed successfully');
    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

migrateUploadToken();
