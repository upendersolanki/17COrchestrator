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

async function checkTwoACs() {
  try {
    await dataSource.initialize();
    console.log('✅ Database connected\n');

    // Query ACs with election date 2025-11-10
    const acs = await dataSource.query(`
      SELECT
        id,
        ac_number,
        ac_name,
        district,
        state,
        election_date,
        is_active,
        created_at
      FROM acs
      WHERE election_date::date = '2025-11-10'::date
      ORDER BY ac_number
    `);

    console.log(`Found ${acs.length} ACs with election date 2025-11-10:\n`);
    acs.forEach((ac, index) => {
      console.log(`${index + 1}. AC ${ac.ac_number}: ${ac.ac_name}`);
      console.log(`   ID: ${ac.id}`);
      console.log(`   District: ${ac.district}`);
      console.log(`   State: ${ac.state}`);
      console.log(`   Election Date: ${ac.election_date}`);
      console.log(`   Is Active: ${ac.is_active}`);
      console.log(`   Created At: ${ac.created_at}`);
      console.log('');
    });

    // Count booths for each AC
    for (const ac of acs) {
      const boothCount = await dataSource.query(`
        SELECT COUNT(*) as count FROM booths WHERE ac_id = $1
      `, [ac.id]);
      console.log(`AC ${ac.ac_number} has ${boothCount[0].count} booths`);
    }

    await dataSource.destroy();
    console.log('\n✅ Database connection closed');
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

checkTwoACs();
