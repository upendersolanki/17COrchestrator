const axios = require('axios');
require('dotenv').config();

const apiKey = process.env.FAST2SMS_APIKEY;
const senderId = process.env.FAST2SMS_SENDER_ID;
const templateId = '1707176196918353805';
const phoneNumber = '9871364683';
const variableValues = '1-500';
const entityId = process.env.FAST2SMS_ENTITY_ID || ''; // Add your PE ID here

console.log('=== Testing Fast2SMS DLT API ===');
console.log(`API Key: ${apiKey ? apiKey.substring(0, 10) + '...' : 'NOT SET'}`);
console.log(`Sender ID: ${senderId}`);
console.log(`Template ID: ${templateId}`);
console.log(`Entity ID: ${entityId || 'NOT SET'}`);
console.log(`Phone: ${phoneNumber}`);
console.log(`Variable Values: ${variableValues}`);

const payload = {
  route: 'dlt',
  sender_id: senderId,
  message: templateId,
  variables_values: variableValues,
  flash: 0,
  numbers: phoneNumber,
};

// Add entity_id if provided
if (entityId) {
  payload.entity_id = entityId;
}

console.log('\nPayload:');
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
  console.log(`Status Text: ${error.response?.statusText}`);
  console.log(`Error Response:`, JSON.stringify(error.response?.data, null, 2));
  console.log(`Error Message: ${error.message}`);
});
