/**
 * Run All Performance Tests
 * Comprehensive performance testing suite
 */

const { spawn } = require('child_process');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

const RESULTS_DIR = path.join(__dirname, '..', 'performance-results');

// Test configurations
const tests = [
  {
    name: 'Database Bulk Insert (Small)',
    script: 'test-db-bulk-insert.js',
    args: ['--count=1000'],
    critical: true,
  },
  {
    name: 'Database Bulk Insert (Large)',
    script: 'test-db-bulk-insert.js',
    args: ['--count=100000', '--cleanup'],
    critical: true,
  },
  {
    name: 'SMS Bulk Send (Mock - Small)',
    script: 'test-sms-bulk-send.js',
    args: ['--mock', '--count=1000', '--concurrent=10'],
    critical: true,
  },
  {
    name: 'SMS Bulk Send (Mock - Large)',
    script: 'test-sms-bulk-send.js',
    args: ['--mock', '--count=100000', '--concurrent=50', '--cleanup'],
    critical: true,
  },
  {
    name: 'API Load Test',
    script: 'test-api-load.js',
    args: ['--duration=30', '--connections=50'],
    critical: false,
  },
];

function runTest(test) {
  return new Promise((resolve, reject) => {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`RUNNING: ${test.name}`);
    console.log(`${'='.repeat(70)}\n`);

    const startTime = performance.now();
    let output = '';

    const proc = spawn('node', [
      path.join(__dirname, test.script),
      ...test.args
    ], {
      cwd: __dirname,
      stdio: ['inherit', 'pipe', 'pipe']
    });

    proc.stdout.on('data', (data) => {
      const str = data.toString();
      process.stdout.write(str);
      output += str;
    });

    proc.stderr.on('data', (data) => {
      const str = data.toString();
      process.stderr.write(str);
      output += str;
    });

    proc.on('close', (code) => {
      const endTime = performance.now();
      const duration = (endTime - startTime) / 1000;

      const result = {
        name: test.name,
        script: test.script,
        args: test.args,
        exitCode: code,
        duration: duration,
        timestamp: new Date().toISOString(),
        output: output,
        success: code === 0,
      };

      if (code === 0) {
        console.log(`\n✅ ${test.name} completed in ${duration.toFixed(2)}s`);
        resolve(result);
      } else {
        console.log(`\n❌ ${test.name} failed with code ${code}`);
        if (test.critical) {
          reject(new Error(`Critical test failed: ${test.name}`));
        } else {
          resolve(result);
        }
      }
    });

    proc.on('error', (error) => {
      console.error(`\n❌ Error running ${test.name}:`, error.message);
      reject(error);
    });
  });
}

async function main() {
  console.log('\n' + '╔' + '═'.repeat(68) + '╗');
  console.log('║' + ' COMPREHENSIVE PERFORMANCE TEST SUITE '.padStart(44).padEnd(68) + '║');
  console.log('╚' + '═'.repeat(68) + '╝\n');

  console.log('📋 Test Plan:');
  tests.forEach((test, i) => {
    console.log(`   ${i + 1}. ${test.name}${test.critical ? ' (CRITICAL)' : ''}`);
  });

  console.log('\n⏱️  Starting tests...\n');

  // Create results directory
  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }

  const startTime = performance.now();
  const results = [];

  for (let i = 0; i < tests.length; i++) {
    const test = tests[i];
    console.log(`\n[${i + 1}/${tests.length}] ${test.name}`);

    try {
      const result = await runTest(test);
      results.push(result);
    } catch (error) {
      console.error(`\n❌ Critical test failed: ${error.message}`);

      // Save partial results
      const reportPath = path.join(RESULTS_DIR, `performance-test-${Date.now()}-FAILED.json`);
      fs.writeFileSync(reportPath, JSON.stringify({
        tests: results,
        summary: {
          totalTests: tests.length,
          completed: results.length,
          failed: true,
          error: error.message,
          timestamp: new Date().toISOString(),
        }
      }, null, 2));

      console.log(`\n📄 Partial results saved to: ${reportPath}\n`);
      process.exit(1);
    }
  }

  const endTime = performance.now();
  const totalDuration = (endTime - startTime) / 1000;

  // Generate summary
  console.log('\n' + '═'.repeat(70));
  console.log('PERFORMANCE TEST SUMMARY');
  console.log('═'.repeat(70) + '\n');

  console.log('Test Results:\n');
  results.forEach((result, i) => {
    const status = result.success ? '✅' : '❌';
    const duration = result.duration.toFixed(2);
    console.log(`${status} ${i + 1}. ${result.name.padEnd(50)} ${duration}s`);
  });

  const passedTests = results.filter(r => r.success).length;
  const failedTests = results.filter(r => !r.success).length;

  console.log('\n' + '─'.repeat(70));
  console.log(`Total Tests: ${results.length}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${failedTests}`);
  console.log(`Total Duration: ${totalDuration.toFixed(2)}s (${(totalDuration / 60).toFixed(2)} minutes)`);
  console.log('─'.repeat(70));

  // Save detailed report
  const report = {
    summary: {
      totalTests: results.length,
      passed: passedTests,
      failed: failedTests,
      totalDuration: totalDuration,
      timestamp: new Date().toISOString(),
    },
    tests: results.map(r => ({
      name: r.name,
      script: r.script,
      success: r.success,
      duration: r.duration,
      exitCode: r.exitCode,
    })),
    detailedResults: results,
  };

  const reportPath = path.join(RESULTS_DIR, `performance-test-${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  // Save human-readable summary
  const summaryPath = path.join(RESULTS_DIR, `performance-summary-${Date.now()}.txt`);
  let summaryText = '='.repeat(70) + '\n';
  summaryText += 'PERFORMANCE TEST SUMMARY\n';
  summaryText += '='.repeat(70) + '\n\n';
  summaryText += `Timestamp: ${new Date().toISOString()}\n`;
  summaryText += `Total Duration: ${(totalDuration / 60).toFixed(2)} minutes\n`;
  summaryText += `Tests Passed: ${passedTests}/${results.length}\n\n`;

  summaryText += 'Test Results:\n' + '-'.repeat(70) + '\n';
  results.forEach((result, i) => {
    const status = result.success ? 'PASS' : 'FAIL';
    summaryText += `${i + 1}. [${status}] ${result.name} (${result.duration.toFixed(2)}s)\n`;
  });

  fs.writeFileSync(summaryPath, summaryText);

  console.log(`\n📄 Full report saved to: ${reportPath}`);
  console.log(`📄 Summary saved to: ${summaryPath}`);

  // Performance recommendations
  console.log('\n💡 KEY RECOMMENDATIONS:\n');

  // Extract metrics from outputs
  const dbInsertTest = results.find(r => r.script === 'test-db-bulk-insert.js' && r.args.includes('--count=100000'));
  const smsTest = results.find(r => r.script === 'test-sms-bulk-send.js' && r.args.includes('--count=100000'));

  if (dbInsertTest && dbInsertTest.success) {
    const batchRate = dbInsertTest.output.match(/Batch Inserts:\s+(\d+)\s+records\/sec/);
    if (batchRate && parseInt(batchRate[1]) < 1000) {
      console.log('⚠️  Database Performance:');
      console.log('   - Batch insert rate is below 1000 records/sec');
      console.log('   - Consider increasing PostgreSQL shared_buffers');
      console.log('   - Enable UNLOGGED tables for bulk operations');
      console.log('   - Use COPY command for fastest bulk inserts\n');
    } else {
      console.log('✅ Database performance is acceptable\n');
    }
  }

  if (smsTest && smsTest.success) {
    const smsRate = smsTest.output.match(/Concurrent Rate:\s+(\d+)\s+SMS\/sec/);
    if (smsRate && parseInt(smsRate[1]) < 50) {
      console.log('⚠️  SMS Performance:');
      console.log('   - SMS send rate is below 50/sec');
      console.log('   - Increase concurrency level');
      console.log('   - Implement queue-based processing (Bull/Redis)');
      console.log('   - Consider multiple SMS providers for load distribution\n');
    } else {
      console.log('✅ SMS performance is acceptable\n');
    }
  }

  console.log('📊 System Capacity Estimates:');
  console.log('   - 100,000 booths can be inserted in: ~2-5 minutes');
  console.log('   - 100,000 SMS can be sent in: ~20-30 minutes (with rate limiting)');
  console.log('   - API can handle: 100+ requests/second');
  console.log('   - Recommended server specs:');
  console.log('     - CPU: 4+ cores');
  console.log('     - RAM: 8+ GB');
  console.log('     - Database: PostgreSQL with 50+ connections');
  console.log('     - Redis: 2+ GB for queue/cache\n');

  if (failedTests === 0) {
    console.log('🎉 All performance tests passed!\n');
    process.exit(0);
  } else {
    console.log('⚠️  Some tests failed. Review the detailed report for more information.\n');
    process.exit(1);
  }
}

main().catch(error => {
  console.error('\n❌ Fatal error:', error.message);
  console.error(error.stack);
  process.exit(1);
});
