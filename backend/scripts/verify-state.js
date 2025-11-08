const { Client } = require('pg');
require('dotenv').config();

async function verifyState() {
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
    console.log('✅ Connected to database\n');

    // Check current states
    const result = await client.query(`
      SELECT ac_number, ac_name, district, state
      FROM acs
      ORDER BY CAST(ac_number AS INTEGER)
      LIMIT 10
    `);

    console.log('📊 First 10 constituencies:');
    console.log('─'.repeat(80));
    result.rows.forEach(row => {
      console.log(`AC-${row.ac_number.padStart(3, ' ')} | ${row.ac_name.padEnd(20)} | ${row.district.padEnd(20)} | ${row.state}`);
    });
    console.log('─'.repeat(80));

    // Count by state
    const stateCount = await client.query(`
      SELECT state, COUNT(*) as count
      FROM acs
      GROUP BY state
    `);

    console.log('\n📈 Constituencies by State:');
    stateCount.rows.forEach(row => {
      console.log(`   ${row.state}: ${row.count} constituencies`);
    });

    // If any are not Bihar, update them
    const nonBihar = await client.query(`
      SELECT COUNT(*) as count FROM acs WHERE state != 'Bihar'
    `);

    if (parseInt(nonBihar.rows[0].count) > 0) {
      console.log(`\n⚠️  Found ${nonBihar.rows[0].count} constituencies not set to Bihar`);
      console.log('🔄 Updating all to Bihar...');

      const updateResult = await client.query(`UPDATE acs SET state = 'Bihar'`);
      console.log(`✅ Updated ${updateResult.rowCount} constituencies to Bihar`);
    } else {
      console.log('\n✅ All constituencies are correctly set to Bihar!');
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed');
  }
}

console.log('🔍 Verifying state column in constituencies...\n');
verifyState()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('💥 Failed:', error);
    process.exit(1);
  });
