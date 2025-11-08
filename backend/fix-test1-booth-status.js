const { Client } = require('pg');
require('dotenv').config();

async function fixTest1BoothStatus() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // First, check the current booth_status values
    const checkResult = await client.query(
      `SELECT id, name, conditions
       FROM sms_rules
       WHERE name = 'Test1'`
    );

    if (checkResult.rows.length === 0) {
      console.log('❌ Rule "Test1" not found');
      return;
    }

    const rule = checkResult.rows[0];
    console.log('Current rule conditions:');
    console.log(JSON.stringify(rule.conditions, null, 2));
    console.log(`\nCurrent booth_status: ${JSON.stringify(rule.conditions.booth_status)}`);

    // Update booth_status from uppercase to lowercase
    const lowercaseBoothStatus = rule.conditions.booth_status.map(status => status.toLowerCase());

    console.log(`\nUpdating to lowercase: ${JSON.stringify(lowercaseBoothStatus)}`);

    const result = await client.query(
      `UPDATE sms_rules
       SET conditions = jsonb_set(conditions, '{booth_status}', $1::jsonb)
       WHERE id = $2
       RETURNING id, name, conditions`,
      [JSON.stringify(lowercaseBoothStatus), rule.id]
    );

    if (result.rows.length > 0) {
      const updatedRule = result.rows[0];
      console.log('\n✓ Rule updated successfully!');
      console.log(`  Name: ${updatedRule.name}`);
      console.log(`  Updated booth_status: ${JSON.stringify(updatedRule.conditions.booth_status)}`);
      console.log('\n✓ The rule should now execute successfully on the next cron run (every minute).');
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixTest1BoothStatus();
