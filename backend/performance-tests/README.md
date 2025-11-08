# Performance Testing Suite

## Overview
Comprehensive performance tests for Form 17C application simulating:
- 100,000 booths
- 100,000 concurrent SMS operations
- High-load database operations
- API endpoint stress testing

## Prerequisites
```bash
npm install --save-dev artillery k6 clinic autocannon
```

## Test Suite Components

### 1. Database Performance Tests
- `test-db-bulk-insert.js` - Test bulk booth insertion (100k records)
- `test-db-queries.js` - Test query performance under load
- `test-db-connections.js` - Test connection pool limits

### 2. SMS Performance Tests
- `test-sms-bulk-send.js` - Test sending 100k SMS messages
- `test-sms-campaign-load.js` - Test campaign execution with 100k targets
- `test-sms-concurrent.js` - Test concurrent SMS operations

### 3. API Load Tests
- `test-api-endpoints.yml` - Artillery configuration for API load testing
- `test-api-stress.js` - k6 script for stress testing

### 4. End-to-End Performance Tests
- `test-e2e-upload-load.js` - Test upload system under load
- `test-e2e-verification-load.js` - Test verification workflow under load

## Running Tests

### Quick Test (Small Scale)
```bash
node performance-tests/test-db-bulk-insert.js --count 1000
node performance-tests/test-sms-bulk-send.js --count 1000
```

### Full Scale Test (100k)
```bash
node performance-tests/test-db-bulk-insert.js --count 100000
node performance-tests/test-sms-bulk-send.js --count 100000
```

### API Load Test
```bash
artillery run performance-tests/test-api-endpoints.yml
```

### Stress Test
```bash
k6 run performance-tests/test-api-stress.js
```

## Monitoring
- Use `clinic` for Node.js profiling
- Monitor PostgreSQL with `pg_stat_statements`
- Monitor Redis with `redis-cli --stat`
- Monitor system resources with `htop` or Task Manager

## Expected Performance Targets
- Database bulk insert: < 30 seconds for 100k records
- SMS sending: < 5 minutes for 100k messages (with rate limiting)
- API response time: < 200ms for 95th percentile
- Database query time: < 100ms for complex queries
- Connection pool: Support 100+ concurrent connections

## Interpreting Results
- Check `performance-results/` folder for detailed reports
- Look for bottlenecks in database, SMS provider, or API layer
- Monitor memory usage and CPU utilization
- Check for connection pool exhaustion
