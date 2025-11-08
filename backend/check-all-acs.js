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

async function checkAllACs() {
  try {
    await dataSource.initialize();
    console.log('✅ Database connected\n');

    // Query all ACs
    const allACs = await dataSource.query(`
      SELECT
        ac_number,
        ac_name,
        election_date,
        is_active,
        created_at
      FROM acs
      ORDER BY election_date DESC, ac_number
      LIMIT 20
    `);

    console.log(`Found ${allACs.length} ACs (showing first 20):\n`);
    allACs.forEach((ac) => {
      console.log(`AC ${ac.ac_number}: ${ac.ac_name}`);
      console.log(`  Election Date: ${ac.election_date}`);
      console.log(`  Is Active: ${ac.is_active}`);
      console.log('');
    });

    // Count total ACs
    const totalACs = await dataSource.query(`SELECT COUNT(*) as count FROM acs`);
    console.log(`\nTotal ACs in database: ${totalACs[0].count}`);

    // Count active ACs
    const activeACs = await dataSource.query(`SELECT COUNT(*) as count FROM acs WHERE is_active = true`);
    console.log(`Total active ACs: ${activeACs[0].count}`);

    await dataSource.destroy();
    console.log('\n✅ Database connection closed');
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

checkAllACs();
