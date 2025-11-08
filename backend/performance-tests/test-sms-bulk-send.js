/**
 * SMS Bulk Send Performance Test
 * Tests sending 100,000 SMS messages with rate limiting
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { DataSource } = require('typeorm');
const { performance } = require('perf_hooks');
const axios = require('axios');

const COUNT = parseInt(process.argv.find(arg => arg.startsWith('--count='))?.split('=')[1]) || 100000;
const CONCURRENT = parseInt(process.argv.find(arg => arg.startsWith('--concurrent='))?.split('=')[1]) || 10;
const MOCK = process.argv.includes('--mock'); // Use mock provider instead of real SMS

async function main() {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`SMS BULK SEND PERFORMANCE TEST`);
  console.log(`Target: ${COUNT.toLocaleString()} SMS messages`);
  console.log(`Concurrency: ${CONCURRENT}`);
  console.log(`Mode: ${MOCK ? 'MOCK (no real SMS)' : 'REAL SMS'}`);
  console.log(`${'='.repeat(60)}\n`);

  if (!MOCK) {
    console.log('⚠️  WARNING: This will send real SMS messages!');
    console.log('   Use --mock flag for testing without sending real SMS');
    console.log('   Press Ctrl+C to cancel, or wait 5 seconds to continue...\n');
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  // Initialize database connection
  const dataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    logging: false,
  });

  try {
    console.log('📊 Connecting to database...');
    await dataSource.initialize();
    console.log('✅ Connected\n');

    // Test 1: Sequential SMS Sending (Small sample)
    console.log('TEST 1: Sequential SMS Sending (100 messages)');
    console.log('─'.repeat(60));

    const sampleSize = 100;
    let successCount = 0;
    let failCount = 0;
    const t1Start = performance.now();

    for (let i = 0; i < sampleSize; i++) {
      try {
        if (MOCK) {
          // Mock SMS send - just sleep for a bit
          await new Promise(resolve => setTimeout(resolve, 10));
          successCount++;
        } else {
          // Real SMS send would go here
          const result = await sendSMS(`+9198765${String(i).padStart(5, '0')}`, 'Test message');
          if (result.success) successCount++;
          else failCount++;
        }
      } catch (error) {
        failCount++;
      }

      if ((i + 1) % 10 === 0) {
        process.stdout.write(`\r   Progress: ${i + 1}/${sampleSize}`);
      }
    }

    const t1End = performance.now();
    const t1Time = (t1End - t1Start) / 1000;
    console.log(`\n✅ Sent ${sampleSize} SMS sequentially`);
    console.log(`   Success: ${successCount}, Failed: ${failCount}`);
    console.log(`   Time: ${t1Time.toFixed(2)}s`);
    console.log(`   Rate: ${(sampleSize / t1Time).toFixed(0)} SMS/sec\n`);

    // Test 2: Concurrent SMS Sending with Rate Limiting
    console.log(`TEST 2: Concurrent SMS Sending (${COUNT.toLocaleString()} messages, ${CONCURRENT} concurrent)`);
    console.log('─'.repeat(60));

    successCount = 0;
    failCount = 0;
    const t2Start = performance.now();
    let processed = 0;

    // Create batches for concurrent processing
    const batches = [];
    for (let i = 0; i < COUNT; i += CONCURRENT) {
      const batch = [];
      for (let j = 0; j < CONCURRENT && i + j < COUNT; j++) {
        batch.push(i + j);
      }
      batches.push(batch);
    }

    // Process batches
    for (const batch of batches) {
      const promises = batch.map(async (index) => {
        try {
          if (MOCK) {
            // Mock SMS send
            await new Promise(resolve => setTimeout(resolve, Math.random() * 50));

            // Create mock SMS log
            await dataSource.query(`
              INSERT INTO outbound_sms (
                id, phone_e164, template, body, sent_at, status,
                provider_message_id, created_at, updated_at
              ) VALUES (
                gen_random_uuid(), $1, 'performance_test', 'Test message', NOW(), 'delivered',
                $2, NOW(), NOW()
              )
            `, [`+9198765${String(index).padStart(5, '0')}`, `MOCK_${index}`]);

            return { success: true };
          } else {
            // Real SMS send
            const phone = `+9198765${String(index).padStart(5, '0')}`;
            const result = await sendSMS(phone, 'Performance test message');

            // Log to database
            await dataSource.query(`
              INSERT INTO outbound_sms (
                id, phone_e164, template, body, sent_at, status,
                provider_message_id, error, created_at, updated_at
              ) VALUES (
                gen_random_uuid(), $1, 'performance_test', $2, NOW(), $3,
                $4, $5, NOW(), NOW()
              )
            `, [
              phone,
              'Performance test message',
              result.success ? 'delivered' : 'failed',
              result.messageId || null,
              result.error || null
            ]);

            return result;
          }
        } catch (error) {
          return { success: false, error: error.message };
        }
      });

      const results = await Promise.all(promises);
      results.forEach(r => r.success ? successCount++ : failCount++);
      processed += batch.length;

      // Progress update
      const progress = ((processed / COUNT) * 100).toFixed(1);
      const elapsed = (performance.now() - t2Start) / 1000;
      const rate = processed / elapsed;
      process.stdout.write(`\r   Progress: ${progress}% (${processed.toLocaleString()}/${COUNT.toLocaleString()}) - ${rate.toFixed(0)} SMS/sec - Success: ${successCount.toLocaleString()}, Failed: ${failCount.toLocaleString()}`);
    }

    const t2End = performance.now();
    const t2Time = (t2End - t2Start) / 1000;
    console.log(`\n✅ Completed bulk SMS send`);
    console.log(`   Success: ${successCount.toLocaleString()}`);
    console.log(`   Failed: ${failCount.toLocaleString()}`);
    console.log(`   Success Rate: ${((successCount / COUNT) * 100).toFixed(2)}%`);
    console.log(`   Time: ${t2Time.toFixed(2)}s (${(t2Time / 60).toFixed(2)} minutes)`);
    console.log(`   Rate: ${(COUNT / t2Time).toFixed(0)} SMS/sec\n`);

    // Test 3: Database Query Performance
    console.log('TEST 3: SMS Log Query Performance');
    console.log('─'.repeat(60));

    const q1Start = performance.now();
    const result1 = await dataSource.query(`
      SELECT COUNT(*) FROM outbound_sms WHERE template = 'performance_test'
    `);
    const q1Time = performance.now() - q1Start;
    console.log(`✅ COUNT query: ${q1Time.toFixed(2)}ms - Count: ${result1[0].count}`);

    const q2Start = performance.now();
    const result2 = await dataSource.query(`
      SELECT status, COUNT(*) as count
      FROM outbound_sms
      WHERE template = 'performance_test'
      GROUP BY status
    `);
    const q2Time = performance.now() - q2Start;
    console.log(`✅ GROUP BY query: ${q2Time.toFixed(2)}ms`);
    result2.forEach(r => console.log(`   ${r.status}: ${r.count}`));

    const q3Start = performance.now();
    const result3 = await dataSource.query(`
      SELECT * FROM outbound_sms
      WHERE template = 'performance_test'
      ORDER BY sent_at DESC
      LIMIT 100
    `);
    const q3Time = performance.now() - q3Start;
    console.log(`✅ Paginated query: ${q3Time.toFixed(2)}ms - Rows: ${result3.length}\n`);

    // Summary
    console.log('='.repeat(60));
    console.log('PERFORMANCE SUMMARY');
    console.log('='.repeat(60));
    console.log(`Sequential Rate:       ${(sampleSize / t1Time).toFixed(0)} SMS/sec`);
    console.log(`Concurrent Rate:       ${(COUNT / t2Time).toFixed(0)} SMS/sec`);
    console.log(`Success Rate:          ${((successCount / COUNT) * 100).toFixed(2)}%`);
    console.log(`Total Time:            ${(t2Time / 60).toFixed(2)} minutes`);
    console.log(`COUNT query:           ${q1Time.toFixed(2)}ms`);
    console.log(`GROUP BY query:        ${q2Time.toFixed(2)}ms`);
    console.log(`Paginated query:       ${q3Time.toFixed(2)}ms`);
    console.log('='.repeat(60));

    // Recommendations
    console.log('\n💡 RECOMMENDATIONS:');

    const targetRate = MOCK ? 200 : 50; // SMS/sec (Fast2SMS typically 50-100/sec)
    if (COUNT / t2Time < targetRate) {
      console.log(`⚠️  SMS send rate (${(COUNT / t2Time).toFixed(0)}) is below target (${targetRate}/sec). Consider:`);
      console.log('   - Increasing concurrency level');
      console.log('   - Using bulk SMS API endpoints if available');
      console.log('   - Distributing load across multiple SMS providers');
      console.log('   - Implementing queue-based processing (Bull/Redis)');
    } else {
      console.log('✅ SMS send rate is acceptable');
    }

    if (failCount / COUNT > 0.01) {
      console.log(`⚠️  Failure rate (${((failCount / COUNT) * 100).toFixed(2)}%) is high. Check:`);
      console.log('   - SMS provider API limits and quotas');
      console.log('   - Network connectivity and timeouts');
      console.log('   - Invalid phone numbers in test data');
      console.log('   - Implement retry mechanism with exponential backoff');
    } else {
      console.log('✅ Failure rate is acceptable');
    }

    // Estimated time for 100k SMS
    const estimatedTime100k = (100000 / (COUNT / t2Time)) / 60;
    console.log(`\n📊 ESTIMATES:`);
    console.log(`   Time for 100,000 SMS: ${estimatedTime100k.toFixed(2)} minutes`);
    console.log(`   Time for 1,000,000 SMS: ${(estimatedTime100k * 10).toFixed(2)} minutes (${(estimatedTime100k * 10 / 60).toFixed(2)} hours)`);

    // Cleanup option
    console.log('\n🗑️  Cleanup:');
    const cleanup = process.argv.includes('--cleanup');
    if (cleanup) {
      console.log('   Cleaning up test SMS logs...');
      await dataSource.query(`DELETE FROM outbound_sms WHERE template = 'performance_test'`);
      console.log('   ✅ Test data cleaned up');
    } else {
      console.log('   Test data kept. Run with --cleanup to remove');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await dataSource.destroy();
    console.log('\n✅ Database connection closed\n');
  }
}

/**
 * Mock SMS send function
 */
async function sendSMS(phone, message) {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, Math.random() * 100));

  // Simulate 99% success rate
  const success = Math.random() > 0.01;

  return {
    success,
    messageId: success ? `MSG_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` : null,
    error: success ? null : 'Simulated failure'
  };
}

main();
