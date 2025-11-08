/**
 * Database Bulk Insert Performance Test
 * Tests inserting 100,000 booths into the database
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { DataSource } = require('typeorm');
const { performance } = require('perf_hooks');

const COUNT = parseInt(process.argv.find(arg => arg.startsWith('--count='))?.split('=')[1]) || 100000;

async function main() {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`DATABASE BULK INSERT PERFORMANCE TEST`);
  console.log(`Target: ${COUNT.toLocaleString()} booths`);
  console.log(`${'='.repeat(60)}\n`);

  // Initialize database connection
  const dataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    logging: false,
    extra: {
      max: 20, // Connection pool size
      idleTimeoutMillis: 30000,
    }
  });

  try {
    console.log('📊 Connecting to database...');
    await dataSource.initialize();
    console.log('✅ Connected\n');

    // Use existing AC for testing
    console.log('📊 Finding existing AC...');
    const acResult = await dataSource.query(`
      SELECT id, ac_number, ac_name FROM acs LIMIT 1
    `);

    if (acResult.length === 0) {
      console.error('❌ No AC found in database. Please create an AC first.');
      process.exit(1);
    }

    const acId = acResult[0].id;
    console.log(`✅ Using AC: ${acResult[0].ac_number} - ${acResult[0].ac_name}`);
    console.log(`   AC ID: ${acId}\n`);

    // Test 1: Individual Inserts (Small sample)
    console.log('TEST 1: Individual Inserts (1000 records)');
    console.log('─'.repeat(60));
    const sampleSize = Math.min(1000, COUNT);
    const t1Start = performance.now();

    for (let i = 0; i < sampleSize; i++) {
      await dataSource.query(`
        INSERT INTO booths (
          id, ac_id, booth_uid, booth_number, booth_name,
          status, upload_token, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4,
          'pending', substr(md5(random()::text), 1, 10), NOW(), NOW()
        )
      `, [acId, `PERF_${i}`, i, `Booth ${i}`]);
    }

    const t1End = performance.now();
    const t1Time = (t1End - t1Start) / 1000;
    console.log(`✅ Inserted ${sampleSize} records individually`);
    console.log(`   Time: ${t1Time.toFixed(2)}s`);
    console.log(`   Rate: ${(sampleSize / t1Time).toFixed(0)} records/sec\n`);

    // Clean up
    await dataSource.query(`DELETE FROM booths WHERE booth_uid LIKE 'PERF_%'`);

    // Test 2: Batch Inserts (Recommended approach)
    console.log(`TEST 2: Batch Inserts (${COUNT.toLocaleString()} records, batch size 1000)`);
    console.log('─'.repeat(60));

    const batchSize = 1000;
    const batches = Math.ceil(COUNT / batchSize);
    const t2Start = performance.now();
    let totalInserted = 0;

    for (let batch = 0; batch < batches; batch++) {
      const startIdx = batch * batchSize;
      const endIdx = Math.min(startIdx + batchSize, COUNT);
      const batchCount = endIdx - startIdx;

      // Generate batch values
      const values = [];
      const params = [];
      let paramIdx = 1;

      for (let i = startIdx; i < endIdx; i++) {
        values.push(
          `(gen_random_uuid(), $${paramIdx}, $${paramIdx+1}, $${paramIdx+2}, $${paramIdx+3}, 'pending', substr(md5(random()::text), 1, 10), NOW(), NOW())`
        );
        params.push(acId, `BATCH_${i}`, i, `Booth ${i}`);
        paramIdx += 4;
      }

      // Insert batch
      await dataSource.query(`
        INSERT INTO booths (
          id, ac_id, booth_uid, booth_number, booth_name,
          status, upload_token, created_at, updated_at
        ) VALUES ${values.join(', ')}
      `, params);

      totalInserted += batchCount;

      // Progress update
      if ((batch + 1) % 10 === 0 || batch === batches - 1) {
        const progress = ((totalInserted / COUNT) * 100).toFixed(1);
        const elapsed = (performance.now() - t2Start) / 1000;
        const rate = totalInserted / elapsed;
        process.stdout.write(`\r   Progress: ${progress}% (${totalInserted.toLocaleString()}/${COUNT.toLocaleString()}) - ${rate.toFixed(0)} records/sec`);
      }
    }

    const t2End = performance.now();
    const t2Time = (t2End - t2Start) / 1000;
    console.log(`\n✅ Inserted ${COUNT.toLocaleString()} records in batches`);
    console.log(`   Time: ${t2Time.toFixed(2)}s (${(t2Time / 60).toFixed(2)} minutes)`);
    console.log(`   Rate: ${(COUNT / t2Time).toFixed(0)} records/sec\n`);

    // Test 3: Query Performance
    console.log('TEST 3: Query Performance');
    console.log('─'.repeat(60));

    // Simple select
    const q1Start = performance.now();
    const result1 = await dataSource.query(`SELECT COUNT(*) FROM booths WHERE ac_id = $1`, [acId]);
    const q1Time = performance.now() - q1Start;
    console.log(`✅ COUNT query: ${q1Time.toFixed(2)}ms - Count: ${result1[0].count}`);

    // Select with pagination
    const q2Start = performance.now();
    const result2 = await dataSource.query(`
      SELECT * FROM booths WHERE ac_id = $1 ORDER BY booth_number LIMIT 100
    `, [acId]);
    const q2Time = performance.now() - q2Start;
    console.log(`✅ SELECT with LIMIT: ${q2Time.toFixed(2)}ms - Rows: ${result2.length}`);

    // Complex query with joins (simulated)
    const q3Start = performance.now();
    const result3 = await dataSource.query(`
      SELECT b.*, a.ac_name
      FROM booths b
      JOIN acs a ON b.ac_id = a.id
      WHERE b.status = 'pending' AND b.ac_id = $1
      LIMIT 100
    `, [acId]);
    const q3Time = performance.now() - q3Start;
    console.log(`✅ SELECT with JOIN: ${q3Time.toFixed(2)}ms - Rows: ${result3.length}`);

    // Update performance
    const q4Start = performance.now();
    await dataSource.query(`
      UPDATE booths SET status = 'submitted_unverified' WHERE ac_id = $1 AND booth_number < 100
    `, [acId]);
    const q4Time = performance.now() - q4Start;
    console.log(`✅ UPDATE 100 records: ${q4Time.toFixed(2)}ms\n`);

    // Test 4: Connection Pool Stress
    console.log('TEST 4: Connection Pool Stress (100 concurrent queries)');
    console.log('─'.repeat(60));

    const q5Start = performance.now();
    const concurrentQueries = Array(100).fill().map((_, i) =>
      dataSource.query(`SELECT * FROM booths WHERE booth_number = $1 LIMIT 1`, [i])
    );
    await Promise.all(concurrentQueries);
    const q5Time = performance.now() - q5Start;
    console.log(`✅ 100 concurrent queries: ${q5Time.toFixed(2)}ms\n`);

    // Summary
    console.log('='.repeat(60));
    console.log('PERFORMANCE SUMMARY');
    console.log('='.repeat(60));
    console.log(`Individual Inserts:    ${(sampleSize / t1Time).toFixed(0)} records/sec`);
    console.log(`Batch Inserts:         ${(COUNT / t2Time).toFixed(0)} records/sec`);
    console.log(`COUNT query:           ${q1Time.toFixed(2)}ms`);
    console.log(`SELECT with LIMIT:     ${q2Time.toFixed(2)}ms`);
    console.log(`SELECT with JOIN:      ${q3Time.toFixed(2)}ms`);
    console.log(`UPDATE:                ${q4Time.toFixed(2)}ms`);
    console.log(`100 concurrent queries: ${q5Time.toFixed(2)}ms`);
    console.log('='.repeat(60));

    // Recommendations
    console.log('\n💡 RECOMMENDATIONS:');
    if (COUNT / t2Time < 1000) {
      console.log('⚠️  Batch insert rate is low. Consider:');
      console.log('   - Increasing connection pool size');
      console.log('   - Using UNLOGGED tables for bulk inserts');
      console.log('   - Disabling triggers temporarily');
      console.log('   - Using COPY instead of INSERT');
    } else {
      console.log('✅ Batch insert performance is acceptable');
    }

    if (q1Time > 100) {
      console.log('⚠️  Query performance is slow. Consider:');
      console.log('   - Adding indexes on frequently queried columns');
      console.log('   - Running VACUUM ANALYZE');
      console.log('   - Increasing shared_buffers in PostgreSQL');
    } else {
      console.log('✅ Query performance is acceptable');
    }

    // Cleanup option
    console.log('\n🗑️  Cleanup:');
    const cleanup = process.argv.includes('--cleanup');
    if (cleanup) {
      console.log('   Cleaning up test data...');
      await dataSource.query(`DELETE FROM booths WHERE booth_uid LIKE 'BATCH_%' OR booth_uid LIKE 'PERF_%'`);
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

main();
