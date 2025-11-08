const { DataSource } = require('typeorm');
const { AC } = require('./dist/entities/ac.entity');
require('dotenv').config({ path: '.env' });

const dataSource = new DataSource({
  type: 'postgres',
  host: 'localhost',
  port: 5433,
  username: process.env.POSTGRES_USER || 'form17c_prod',
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB || 'form17c',
  entities: [AC],
  synchronize: false,
});

async function testApiResponse() {
  try {
    await dataSource.initialize();
    console.log('✅ Database connected\n');

    const acRepository = dataSource.getRepository(AC);
    const acs = await acRepository.find({
      where: { is_active: true },
      order: { ac_number: 'ASC' },
    });

    console.log('Raw AC objects from TypeORM:');
    acs.forEach((ac) => {
      console.log(`\nAC ${ac.ac_number}: ${ac.ac_name}`);
      console.log(`  election_date (raw):`, ac.election_date);
      console.log(`  election_date (type):`, typeof ac.election_date);
      console.log(`  election_date (toString):`, ac.election_date?.toString());
      console.log(`  election_date (toISOString):`, ac.election_date?.toISOString?.());
      console.log(`  JSON.stringify:`, JSON.stringify({ election_date: ac.election_date }));
    });

    await dataSource.destroy();
    console.log('\n✅ Database connection closed');
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

testApiResponse();
