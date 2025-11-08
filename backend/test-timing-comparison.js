// Test to understand the timing comparison issue

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

function getISTNow() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + IST_OFFSET_MS);
}

// Simulate a rule scheduled for 9:18 AM IST on Nov 2, 2025
const scheduledISTTime = '2025-11-02T09:18:00'; // 9:18 AM IST

// Convert IST to UTC for storage (as the backend would do)
const [datePart, timePart] = scheduledISTTime.split('T');
const [year, month, day] = datePart.split('-').map(Number);
const [hour, minute] = timePart.split(':').map(Number);

// Create date in UTC that represents the IST time
const istDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
// Subtract IST offset to get actual UTC time
const next_execution_at = new Date(istDate.getTime() - IST_OFFSET_MS);

console.log('=== Scheduled Time ===');
console.log('Input IST:', scheduledISTTime);
console.log('Stored in DB (UTC):', next_execution_at.toISOString());
console.log('Stored timestamp:', next_execution_at.getTime());

// Simulate current time at 9:17 AM IST
const currentIST = new Date('2025-11-02T09:17:00'); // Simulating 9:17 AM IST
const currentUTC = new Date(currentIST.getTime() - IST_OFFSET_MS);

console.log('\n=== Current Time at 9:17 AM IST ===');
console.log('Actual UTC time:', currentUTC.toISOString());

// What getISTNow() would return
const nowIST = getISTNow();
console.log('\ngetISTNow() returns:', nowIST.toISOString());
console.log('getISTNow() timestamp:', nowIST.getTime());

// The comparison in the code
const wouldExecute = next_execution_at < nowIST;
console.log('\n=== Comparison ===');
console.log(`next_execution_at (${next_execution_at.getTime()}) < nowIST (${nowIST.getTime()})?`);
console.log('Would execute:', wouldExecute);

// What the difference is
const diffMs = nowIST.getTime() - next_execution_at.getTime();
const diffMinutes = diffMs / 60000;
console.log(`Difference: ${diffMinutes} minutes`);

// Correct way - both should be in the same timezone for comparison
console.log('\n=== What it should be ===');
console.log('Both should be compared in the same timezone (UTC)');
console.log('next_execution_at (UTC):', next_execution_at.toISOString(), next_execution_at.getTime());
console.log('Now (UTC):', currentUTC.toISOString(), currentUTC.getTime());
console.log('Should execute?', next_execution_at < currentUTC);
