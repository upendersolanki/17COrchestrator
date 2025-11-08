const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function fixBoothStatusCase() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database\n');

    // Find all rules with uppercase booth_status values
    const result = await client.query(`
      SELECT id, name, conditions
      FROM sms_rules
      WHERE conditions->>'booth_status' IS NOT NULL
    `);

    console.log(`Found ${result.rows.length} rules with booth_status conditions\n`);

    let fixed = 0;
    for (const rule of result.rows) {
      const conditions = rule.conditions;
      const boothStatus = conditions.booth_status;

      if (boothStatus && Array.isArray(boothStatus)) {
        // Check if any status is uppercase
        const hasUppercase = boothStatus.some(status =>
          status !== status.toLowerCase()
        );

        if (hasUppercase) {
          // Convert all to lowercase
          const lowercaseStatus = boothStatus.map(status => status.toLowerCase());
          conditions.booth_status = lowercaseStatus;

          // Update the rule
          await client.query(
            `UPDATE sms_rules
             SET conditions = $1
             WHERE id = $2`,
            [JSON.stringify(conditions), rule.id]
          );

          console.log(`✓ Fixed ${rule.name}:`);
          console.log(`  Before: ${boothStatus.join(', ')}`);
          console.log(`  After:  ${lowercaseStatus.join(', ')}`);
          fixed++;
        }
      }
    }

    console.log(`\n✓ Fixed ${fixed} rules`);

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.end();
  }
}

fixBoothStatusCase();
