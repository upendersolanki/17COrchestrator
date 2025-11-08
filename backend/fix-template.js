const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

// The correct template content
const correctContent = `Dear BLA,

Please take clear photos of Form 17 (front and back) and share them on the link: https://incshakti.com/u/{#var#}

Bihar Connect Center
Indian National Congress`;

// Extract variables using the same logic as the service
function extractVariables(content) {
  // First try to match Fast2SMS DLT format: {#var#}
  const dltRegex = /\{#var#\}/g;
  const dltMatches = content.match(dltRegex);

  if (dltMatches && dltMatches.length > 0) {
    // For DLT templates, create indexed variable names
    return dltMatches.map((_, index) => `var${index + 1}`);
  }

  // Fall back to custom format: {variable_name}
  const customRegex = /\{([a-zA-Z0-9_]+)\}/g;
  const variables = [];
  let match;

  while ((match = customRegex.exec(content)) !== null) {
    if (!variables.includes(match[1])) {
      variables.push(match[1]);
    }
  }

  return variables;
}

// Check if content contains Unicode characters
function isUnicode(content) {
  const unicodeRegex = /[^\x00-\x7F]/;
  return unicodeRegex.test(content);
}

// Calculate SMS count
function calculateSMSCount(content, isUnicodeContent) {
  const limit = isUnicodeContent ? 70 : 160;
  return Math.ceil(content.length / limit);
}

client.connect().then(async () => {
  console.log('=== FIXING TEMPLATE ===');

  // Get the current corrupted template
  const result = await client.query(`
    SELECT id, name, content, variables, dlt_template_id
    FROM sms_templates
    WHERE name = 'Form 17C'
    LIMIT 1
  `);

  if (result.rows.length === 0) {
    console.log('Template "Form 17C" not found');
    await client.end();
    return;
  }

  const template = result.rows[0];
  console.log('\nCurrent Template:');
  console.log(`  ID: ${template.id}`);
  console.log(`  Name: ${template.name}`);
  console.log(`  Content: ${JSON.stringify(template.content)}`);
  console.log(`  Variables: ${JSON.stringify(template.variables)}`);
  console.log(`  DLT Template ID: ${template.dlt_template_id}`);

  // Extract new variables and calculate metrics
  const newVariables = extractVariables(correctContent);
  const isUnicodeContent = isUnicode(correctContent);
  const characterCount = correctContent.length;
  const estimatedSmsCount = calculateSMSCount(correctContent, isUnicodeContent);

  console.log('\nNew Values:');
  console.log(`  Content: ${correctContent}`);
  console.log(`  Variables: ${JSON.stringify(newVariables)}`);
  console.log(`  Character Count: ${characterCount}`);
  console.log(`  Is Unicode: ${isUnicodeContent}`);
  console.log(`  Estimated SMS Count: ${estimatedSmsCount}`);

  // Update the template
  await client.query(`
    UPDATE sms_templates
    SET
      content = $1,
      variables = $2,
      character_count = $3,
      is_unicode = $4,
      estimated_sms_count = $5,
      updated_at = NOW()
    WHERE id = $6
  `, [
    correctContent,
    JSON.stringify(newVariables),
    characterCount,
    isUnicodeContent,
    estimatedSmsCount,
    template.id
  ]);

  console.log('\n✅ Template updated successfully!');

  // Verify the update
  const verification = await client.query(`
    SELECT name, content, variables, character_count, is_unicode, estimated_sms_count
    FROM sms_templates
    WHERE id = $1
  `, [template.id]);

  console.log('\nVerification:');
  console.log(`  Content: ${verification.rows[0].content}`);
  console.log(`  Variables: ${JSON.stringify(verification.rows[0].variables)}`);
  console.log(`  Character Count: ${verification.rows[0].character_count}`);
  console.log(`  Is Unicode: ${verification.rows[0].is_unicode}`);
  console.log(`  Estimated SMS Count: ${verification.rows[0].estimated_sms_count}`);

  await client.end();
}).catch(err => {
  console.error('Error:', err);
  client.end();
});
