const axios = require('axios');
require('dotenv').config();

const apiKey = process.env.FAST2SMS_APIKEY;
const senderId = process.env.FAST2SMS_SENDER_ID;
const entityId = process.env.FAST2SMS_ENTITY_ID;
const templateId = '1707176196918353805';
const phoneNumber = '9871364683';

console.log('=== Testing Fast2SMS DLT (No Variables) ===');

// Try without variables_values to see if template itself is valid
const payload = {
  route: 'dlt',
  sender_id: senderId,
  message: templateId,
  entity_id: entityId,
  flash: 0,
  numbers: phoneNumber,
};

console.log('Payload:');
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
