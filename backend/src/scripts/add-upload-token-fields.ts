import { DataSource } from 'typeorm';
import * as crypto from 'crypto';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Migration script to add upload_token and token_expires_at fields to booths table
 * Run with: npx ts-node src/scripts/add-upload-token-fields.ts
 */

async function addUploadTokenFields() {
  // Parse DATABASE_URL if available, otherwise use individual env vars
  const databaseUrl = process.env.DATABASE_URL;

  let config: any;
  if (databaseUrl) {
    const url = new URL(databaseUrl);
    config = {
      type: 'postgres' as const,
      host: url.hostname,
      port: parseInt(url.port) || 5432,
      username: url.username,
      password: url.password,
      database: url.pathname.slice(1), // Remove leading slash
      entities: ['src/entities/**/*.entity.ts'],
      synchronize: false,
    };
  } else {
    config = {
      type: 'postgres' as const,
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'form17c',
      entities: ['src/entities/**/*.entity.ts'],
      synchronize: false,
    };
  }

  const dataSource = new DataSource(config);

  await dataSource.initialize();
  console.log('Database connected');

  try {
    // Add upload_token column
    console.log('Adding upload_token column...');
    await dataSource.query(`
      ALTER TABLE booths
      ADD COLUMN IF NOT EXISTS upload_token TEXT UNIQUE;
    `);

    // Add token_expires_at column
    console.log('Adding token_expires_at column...');
    await dataSource.query(`
      ALTER TABLE booths
      ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
    `);

    // Create index on upload_token
    console.log('Creating index on upload_token...');
    await dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_booths_upload_token
      ON booths(upload_token);
    `);

    // Generate tokens for existing booths
    console.log('Generating tokens for existing booths...');
    const booths = await dataSource.query(`
      SELECT id FROM booths WHERE upload_token IS NULL;
    `);

    for (const booth of booths) {
      const token = crypto.randomBytes(12).toString('base64url'); // 16 characters
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days validity by default

      await dataSource.query(
        `UPDATE booths
         SET upload_token = $1, token_expires_at = $2
         WHERE id = $3`,
        [token, expiresAt, booth.id]
      );
    }

    console.log(`✅ Migration completed successfully! Generated tokens for ${booths.length} booths.`);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await dataSource.destroy();
  }
}

addUploadTokenFields()
  .then(() => {
    console.log('Script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Script failed:', error);
    process.exit(1);
  });
