const axios = require('axios');
require('dotenv').config();

async function testExecuteNow() {
  // You'll need to replace these with actual values
  const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3002';
  const ADMIN_TOKEN = process.env.ADMIN_TOKEN; // Set this in .env or replace with actual token

  // Test with TEST45454 rule
  const ruleId = '98c0b063-f8c7-4131-bd3c-a7f73669c068'; // TEST45454

  console.log(`Testing Execute Now for rule: ${ruleId}`);
  console.log(`Backend URL: ${BACKEND_URL}`);

  try {
    const response = await axios.post(
      `${BACKEND_URL}/sms-rules/${ruleId}/execute`,
      {},
      {
        headers: {
          Authorization: `Bearer ${ADMIN_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('\n✓ Execute Now succeeded!');
    console.log('Response:', JSON.stringify(response.data, null, 2));
    console.log(`\nTotal sent: ${response.data.total_sent}`);
    console.log(`Total failed: ${response.data.total_failed}`);

  } catch (error) {
    console.error('\n❌ Execute Now failed!');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Error:', error.response.data);
    } else {
      console.error('Error:', error.message);
    }
  }
}

testExecuteNow();
