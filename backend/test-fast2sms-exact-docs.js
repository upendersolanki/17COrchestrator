const axios = require('axios');
require('dotenv').config();

const apiKey = process.env.FAST2SMS_APIKEY;
const senderId = process.env.FAST2SMS_SENDER_ID;
const templateId = '201542'; // Fast2SMS 6-digit message ID (not the 19-digit DLT template ID)
const phoneNumber = '9871364683';
const variableValues = '1-500';

console.log('=== Testing Fast2SMS with EXACT documentation format ===');
console.log(`API Key: ${apiKey ? apiKey.substring(0, 10) + '...' : 'NOT SET'}`);
console.log(`Sender ID: ${senderId}`);
console.log(`Template ID: ${templateId}`);
console.log(`Phone: ${phoneNumber}`);
console.log(`Variable Values: ${variableValues}`);

// EXACT payload structure from Fast2SMS documentation
// NO entity_id, NO flash - only what's documented
const payload = {
  sender_id: senderId,
  message: templateId,
  variables_values: variableValues,
  route: 'dlt',
  numbers: phoneNumber,
};

console.log('\nPayload (exact from docs):');
console.log(JSON.stringify(payload, null, 2));

axios.post('https://www.fast2sms.com/dev/bulkV2', payload, {
  headers: {
    'authorization': apiKey,
    'Content-Type': 'application/json',
  },
})
.then(response => {
  console.log('\n✅ SUCCESS:');
  console.log(JSON.stringify(response.data, null, 2));
})
.catch(error => {
  console.log('\n❌ ERROR:');
  console.log(`Status: ${error.response?.status}`);
  console.log(`Error Response:`, JSON.stringify(error.response?.data, null, 2));
});
