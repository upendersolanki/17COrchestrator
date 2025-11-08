const { DataSource } = require('typeorm');

async function fixMigrations() {
  const AppDataSource = new DataSource({
    type: 'postgres',
    host: 'localhost',
    port: 5432,
    username: 'form17c_user',
    password: 'form17c_dev_password',
    database: 'form17c',
    synchronize: false,
  });

  await AppDataSource.initialize();
  console.log('Connected to database');

  try {
    // Mark the AI validation migration as complete
    await AppDataSource.query(`
      INSERT INTO migrations (id, timestamp, name)
      VALUES (
        (SELECT COALESCE(MAX(id), 0) + 1 FROM migrations),
        1730321000000,
        'AddAIValidationToUploads1730321000000'
      )
      ON CONFLICT DO NOTHING
    `);

    console.log('✅ AI validation migration marked as complete');

  } catch (error) {
    console.error('Error:', error.message);
  }

  await AppDataSource.destroy();
}

fixMigrations().catch(console.error);
