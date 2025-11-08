/**
 * API Load Testing Script
 * Tests API endpoints under heavy load
 */

const autocannon = require('autocannon');
const { performance } = require('perf_hooks');

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000/api';
const DURATION = parseInt(process.argv.find(arg => arg.startsWith('--duration='))?.split('=')[1]) || 60;
const CONNECTIONS = parseInt(process.argv.find(arg => arg.startsWith('--connections='))?.split('=')[1]) || 100;

// Login first to get auth token
async function getAuthToken() {
  const axios = require('axios');
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@example.com',
      password: 'admin123'
    });
    return response.data.access_token;
  } catch (error) {
    console.error('Failed to get auth token:', error.message);
    return null;
  }
}

async function runTest(config) {
  return new Promise((resolve, reject) => {
    const instance = autocannon(config, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });

    autocannon.track(instance, { renderProgressBar: true });
  });
}

async function main() {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`API LOAD TESTING`);
  console.log(`Base URL: ${API_BASE_URL}`);
  console.log(`Duration: ${DURATION}s per test`);
  console.log(`Connections: ${CONNECTIONS}`);
  console.log(`${'='.repeat(60)}\n`);

  console.log('🔐 Getting authentication token...');
  const token = await getAuthToken();
  if (!token) {
    console.error('❌ Failed to authenticate. Make sure the API is running and credentials are correct.');
    process.exit(1);
  }
  console.log('✅ Authenticated\n');

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  const tests = [
    {
      name: 'GET /dashboard - Simple read operation',
      url: `${API_BASE_URL}/dashboard`,
      method: 'GET',
      headers,
    },
    {
      name: 'GET /booths - List with pagination',
      url: `${API_BASE_URL}/booths?page=1&limit=50`,
      method: 'GET',
      headers,
    },
    {
      name: 'GET /acs - List ACs',
      url: `${API_BASE_URL}/acs`,
      method: 'GET',
      headers,
    },
    {
      name: 'GET /sms-contacts - List SMS contacts',
      url: `${API_BASE_URL}/sms-contacts?page=1&limit=50`,
      method: 'GET',
      headers,
    },
    {
      name: 'GET /sms/logs/all - SMS logs with filtering',
      url: `${API_BASE_URL}/sms/logs/all?page=1&limit=50`,
      method: 'GET',
      headers,
    },
  ];

  const results = [];

  for (const test of tests) {
    console.log(`\nTEST: ${test.name}`);
    console.log('─'.repeat(60));
    console.log(`Method: ${test.method}`);
    console.log(`URL: ${test.url}`);
    console.log(`\nRunning for ${DURATION}s with ${CONNECTIONS} connections...\n`);

    try {
      const result = await runTest({
        url: test.url,
        method: test.method,
        headers: test.headers,
        connections: CONNECTIONS,
        duration: DURATION,
        pipelining: 1,
      });

      results.push({
        name: test.name,
        requests: result.requests,
        throughput: result.throughput,
        latency: result.latency,
        errors: result.errors,
        timeouts: result.timeouts,
      });

      console.log('\n📊 Results:');
      console.log(`   Total Requests: ${result.requests.total.toLocaleString()}`);
      console.log(`   Requests/sec: ${result.requests.mean.toFixed(0)}`);
      console.log(`   Throughput: ${(result.throughput.mean / 1024 / 1024).toFixed(2)} MB/sec`);
      console.log(`   Latency:`);
      console.log(`     Mean: ${result.latency.mean.toFixed(2)}ms`);
      console.log(`     p50:  ${result.latency.p50.toFixed(2)}ms`);
      console.log(`     p95:  ${result.latency.p95.toFixed(2)}ms`);
      console.log(`     p99:  ${result.latency.p99.toFixed(2)}ms`);
      console.log(`     Max:  ${result.latency.max.toFixed(2)}ms`);
      console.log(`   Errors: ${result.errors}`);
      console.log(`   Timeouts: ${result.timeouts}`);

    } catch (error) {
      console.error(`❌ Test failed:`, error.message);
      results.push({
        name: test.name,
        error: error.message
      });
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log('='.repeat(60));
  console.log('\nEndpoint Performance Comparison:\n');

  console.log('Endpoint                                    | Req/sec | p95 Latency | Errors');
  console.log('-'.repeat(80));

  results.forEach(r => {
    if (!r.error) {
      const name = r.name.substring(0, 42).padEnd(42);
      const rps = String(r.requests.mean.toFixed(0)).padStart(7);
      const p95 = String(r.latency.p95.toFixed(0) + 'ms').padStart(11);
      const errors = String(r.errors).padStart(6);
      console.log(`${name} | ${rps} | ${p95} | ${errors}`);
    } else {
      console.log(`${r.name.padEnd(42)} | ERROR: ${r.error}`);
    }
  });

  // Recommendations
  console.log('\n💡 RECOMMENDATIONS:\n');

  const slowEndpoints = results.filter(r => !r.error && r.latency.p95 > 200);
  if (slowEndpoints.length > 0) {
    console.log('⚠️  Slow endpoints (p95 > 200ms):');
    slowEndpoints.forEach(r => {
      console.log(`   - ${r.name}: ${r.latency.p95.toFixed(0)}ms`);
    });
    console.log('   Consider:');
    console.log('   - Adding database indexes');
    console.log('   - Implementing caching (Redis)');
    console.log('   - Optimizing queries (reduce N+1 queries)');
    console.log('   - Using connection pooling');
  } else {
    console.log('✅ All endpoints have acceptable latency (p95 < 200ms)');
  }

  const errorEndpoints = results.filter(r => !r.error && r.errors > 0);
  if (errorEndpoints.length > 0) {
    console.log('\n⚠️  Endpoints with errors:');
    errorEndpoints.forEach(r => {
      console.log(`   - ${r.name}: ${r.errors} errors`);
    });
    console.log('   Check:');
    console.log('   - Server logs for error details');
    console.log('   - Database connection pool exhaustion');
    console.log('   - Memory leaks');
    console.log('   - Rate limiting configuration');
  } else {
    console.log('✅ No errors detected');
  }

  // Capacity planning
  console.log('\n📊 CAPACITY PLANNING:\n');
  const maxRps = Math.max(...results.filter(r => !r.error).map(r => r.requests.mean));
  console.log(`   Peak throughput: ${maxRps.toFixed(0)} req/sec`);
  console.log(`   Daily capacity: ${(maxRps * 60 * 60 * 24).toLocaleString()} requests`);
  console.log(`   For 100k booths with 10 requests each:`);
  console.log(`     Total requests: 1,000,000`);
  console.log(`     Time needed: ${(1000000 / maxRps / 60).toFixed(0)} minutes`);

  console.log('\n✅ Load testing complete\n');
}

main().catch(console.error);
