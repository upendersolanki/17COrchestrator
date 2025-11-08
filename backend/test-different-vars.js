const axios = require('axios');
require('dotenv').config();

const apiKey = process.env.FAST2SMS_APIKEY;
const senderId = process.env.FAST2SMS_SENDER_ID;
const entityId = process.env.FAST2SMS_ENTITY_ID;
const templateId = '1707176196918353805';
const phoneNumber = '9871364683';

// Test different variable formats
const testCases = [
  { name: 'Alphanumeric only', value: 'ABC123' },
  { name: 'Short alphanumeric', value: 'TEST' },
  { name: 'URL-like token', value: 'testupload.html' },
  { name: 'Full URL path', value: 'u/test-upload' },
  { name: 'Just numbers', value: '123456' },
];

async function testVariable(testCase) {
  console.log(`\n=== Testing: ${testCase.name} (${testCase.value}) ===`);

  const payload = {
    route: 'dlt',
    sender_id: senderId,
    message: templateId,
    variables_values: testCase.value,
    entity_id: entityId,
    flash: 0,
    numbers: phoneNumber,
  };

  try {
    const response = await axios.post('https://www.fast2sms.com/dev/bulkV2', payload, {
      headers: {
        'authorization': apiKey,
        'Content-Type': 'application/json',
      },
    });

    console.log(`✅ SUCCESS with "${testCase.value}":`);
    console.log(JSON.stringify(response.data, null, 2));
    return true;
  } catch (error) {
    console.log(`❌ FAILED with "${testCase.value}"`);
    console.log(`Error: ${error.response?.data?.message || error.message}`);
    return false;
  }
}

async function runTests() {
  console.log('Testing different variable formats...\n');

  for (const testCase of testCases) {
    const success = await testVariable(testCase);
    if (success) {
      console.log('\n🎉 Found working format! Stopping tests.');
      break;
    }
    // Wait a bit between requests to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
}

runTests();
