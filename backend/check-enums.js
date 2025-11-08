const { DataSource } = require('typeorm');

async function checkEnums() {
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
  console.log('Connected to database\n');

  try {
    const result = await AppDataSource.query(`
      SELECT typname
      FROM pg_type
      WHERE typname LIKE '%enum%'
      ORDER BY typname
    `);

    console.log('Existing enum types:');
    result.forEach(row => console.log('  -', row.typname));

  } catch (error) {
    console.error('Error:', error.message);
  }

  await AppDataSource.destroy();
}

checkEnums().catch(console.error);
