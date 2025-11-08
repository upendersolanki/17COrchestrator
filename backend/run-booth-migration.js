const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function runMigration() {
  const client = new Client({
    connectionString: 'postgresql://form17c_user:form17c_dev_password@localhost:5432/form17c'
  });

  try {
    console.log('Connecting to database...');
    await client.connect();
    console.log('Connected successfully!');

    // Read the SQL file
    const sqlPath = path.join(__dirname, '..', 'add_booth_columns.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    console.log('\nExecuting booth-based SMS schema updates...\n');

    // Execute the SQL
    await client.query(sql);

    console.log('✅ Migration completed successfully!');
    console.log('\nChanges applied:');
    console.log('  ✓ Added booth_targeting_enabled column to sms_rules');
    console.log('  ✓ Added scheduling_mode column to sms_rules');
    console.log('  ✓ Added booth_based to RuleTriggerType enum');
    console.log('  ✓ Created sms_rule_ac_executions table');
    console.log('  ✓ Added performance indexes');

    // Verify the changes
    console.log('\nVerifying columns were added...');
    const result = await client.query(`
      SELECT column_name, data_type, column_default
      FROM information_schema.columns
      WHERE table_name = 'sms_rules'
      AND column_name IN ('booth_targeting_enabled', 'scheduling_mode')
      ORDER BY column_name;
    `);

    if (result.rows.length === 2) {
      console.log('✅ Verification successful:');
      result.rows.forEach(row => {
        console.log(`  - ${row.column_name}: ${row.data_type} (default: ${row.column_default})`);
      });
    } else {
      console.log('⚠️  Warning: Expected 2 columns but found', result.rows.length);
    }

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\nDatabase connection closed.');
  }
}

runMigration();
