const { DataSource } = require('typeorm');
require('dotenv').config({ path: '.env' });

const dataSource = new DataSource({
  type: 'postgres',
  host: 'localhost',
  port: 5433,
  username: process.env.POSTGRES_USER || 'form17c_prod',
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB || 'form17c',
});

async function checkACs() {
  try {
    await dataSource.initialize();
    console.log('✅ Database connected\n');

    // Query all ACs with election date 2025-11-09
    const acs = await dataSource.query(`
      SELECT
        ac_number,
        ac_name,
        election_date,
        is_active,
        created_at
      FROM acs
      WHERE election_date = '2025-11-09'
      ORDER BY ac_number
    `);

    console.log(`Found ${acs.length} ACs with election date 2025-11-09:\n`);
    acs.forEach((ac) => {
      console.log(`AC ${ac.ac_number}: ${ac.ac_name}`);
      console.log(`  Election Date: ${ac.election_date}`);
      console.log(`  Is Active: ${ac.is_active}`);
      console.log(`  Created At: ${ac.created_at}`);
      console.log('');
    });

    // Also query with date casting
    const acsWithCast = await dataSource.query(`
      SELECT
        ac_number,
        ac_name,
        election_date,
        election_date::date as election_date_cast,
        is_active
      FROM acs
      WHERE election_date::date = '2025-11-09'::date
        AND is_active = true
      ORDER BY ac_number
    `);

    console.log(`\nFound ${acsWithCast.length} ACTIVE ACs with casted date comparison:\n`);
    acsWithCast.forEach((ac) => {
      console.log(`AC ${ac.ac_number}: ${ac.ac_name}`);
      console.log(`  Election Date: ${ac.election_date}`);
      console.log(`  Election Date (cast): ${ac.election_date_cast}`);
      console.log(`  Is Active: ${ac.is_active}`);
      console.log('');
    });

    await dataSource.destroy();
    console.log('✅ Database connection closed');
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

checkACs();
