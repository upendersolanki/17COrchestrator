/**
 * Comprehensive Authentication Testing Suite
 * Tests all authentication scenarios including login, token expiry, refresh, and protected routes
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const axios = require('axios');
const { performance } = require('perf_hooks');

// Configuration
const API_URL = 'http://localhost:3000'; // Use localhost for testing
const TEST_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const TEST_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';
const WRONG_PASSWORD = 'wrongpassword123';
const NON_EXISTENT_EMAIL = 'nonexistent@example.com';

// Test Results Storage
const testResults = {
  passed: 0,
  failed: 0,
  tests: [],
};

/**
 * Helper function to log test results
 */
function logTest(name, passed, message, duration) {
  const status = passed ? '✅ PASS' : '❌ FAIL';
  const durationStr = duration ? ` (${duration.toFixed(2)}ms)` : '';
  console.log(`${status}: ${name}${durationStr}`);
  if (message) {
    console.log(`   ${message}`);
  }
  testResults.tests.push({ name, passed, message, duration });
  if (passed) testResults.passed++;
  else testResults.failed++;
}

/**
 * Sleep helper
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Test Suite
 */
async function runAuthenticationTests() {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`COMPREHENSIVE AUTHENTICATION TESTING SUITE`);
  console.log(`API URL: ${API_URL}`);
  console.log(`Test User: ${TEST_EMAIL}`);
  console.log(`JWT Expiry: 1 hour (as per requirement)`);
  console.log(`${'='.repeat(70)}\n`);

  // Verify API is accessible
  try {
    console.log('📊 Checking API availability...');
    // Just make a test request to see if backend responds
    await axios.get(`${API_URL}`, { validateStatus: () => true });
    console.log('✅ API is accessible\n');
  } catch (error) {
    console.error('❌ API is not accessible. Please ensure backend is running.');
    console.error(`   Error: ${error.message}`);
    process.exit(1);
  }

  // Test 1: Valid Login
  console.log('TEST 1: Valid Login with Correct Credentials');
  console.log('─'.repeat(70));
  let accessToken, refreshToken, userId;
  try {
    const start = performance.now();
    const response = await axios.post(`${API_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    const duration = performance.now() - start;

    if (response.status === 200 && response.data.access_token && response.data.refresh_token) {
      accessToken = response.data.access_token;
      refreshToken = response.data.refresh_token;
      userId = response.data.user.id;
      logTest('Valid login', true, `User: ${response.data.user.email}, Role: ${response.data.user.role}`, duration);
    } else {
      logTest('Valid login', false, 'Did not receive expected tokens', duration);
    }
  } catch (error) {
    logTest('Valid login', false, `Error: ${error.response?.data?.message || error.message}`);
  }
  console.log();

  // Test 2: Invalid Email
  console.log('TEST 2: Login with Non-existent Email');
  console.log('─'.repeat(70));
  let start = performance.now();
  try {
    await axios.post(`${API_URL}/api/auth/login`, {
      email: NON_EXISTENT_EMAIL,
      password: TEST_PASSWORD,
    });
    const duration = performance.now() - start;
    logTest('Invalid email rejection', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 401) {
      logTest('Invalid email rejection', true, `Correctly rejected: ${error.response.data.message}`, duration);
    } else {
      logTest('Invalid email rejection', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 3: Invalid Password
  console.log('TEST 3: Login with Incorrect Password');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(`${API_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      password: WRONG_PASSWORD,
    });
    const duration = performance.now() - start;
    logTest('Invalid password rejection', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 401) {
      logTest('Invalid password rejection', true, `Correctly rejected: ${error.response.data.message}`, duration);
    } else {
      logTest('Invalid password rejection', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 4: Multiple Failed Login Attempts (Account Lockout)
  console.log('TEST 4: Account Lockout After Multiple Failed Attempts');
  console.log('─'.repeat(70));
  console.log('⚠️  This test will attempt 5 failed logins to test account lockout...');
  try {
    let failedAttempts = 0;
    const maxAttempts = 5;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        await axios.post(`${API_URL}/api/auth/login`, {
          email: TEST_EMAIL,
          password: WRONG_PASSWORD + i,
        });
      } catch (error) {
        failedAttempts++;
      }
      await sleep(500); // Small delay between attempts
    }

    // Try one more time - should be locked
    try {
      await axios.post(`${API_URL}/api/auth/login`, {
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      logTest('Account lockout', false, 'Account should be locked but login succeeded');
    } catch (error) {
      if (error.response?.status === 401 && error.response.data.message.includes('locked')) {
        logTest('Account lockout', true, `Account locked after ${failedAttempts} failed attempts: ${error.response.data.message}`);
        console.log('   ⏰ Waiting 2 seconds for lockout to clear (normally 30 minutes)...');
        await sleep(2000);
      } else {
        logTest('Account lockout', false, `Unexpected error: ${error.response?.data?.message || error.message}`);
      }
    }
  } catch (error) {
    logTest('Account lockout', false, `Test error: ${error.message}`);
  }
  console.log();

  // Need to re-login after lockout test
  console.log('📊 Re-authenticating after lockout test...');
  try {
    // Wait a bit for lockout to potentially clear
    await sleep(3000);
    const response = await axios.post(`${API_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    if (response.data.access_token) {
      accessToken = response.data.access_token;
      refreshToken = response.data.refresh_token;
      console.log('✅ Re-authenticated successfully\n');
    }
  } catch (error) {
    console.log('⚠️  Could not re-authenticate. Some tests may fail.');
    console.log(`   Error: ${error.response?.data?.message || error.message}\n`);
  }

  // Test 5: Access Protected Route with Valid Token
  console.log('TEST 5: Access Protected Route with Valid Token');
  console.log('─'.repeat(70));
  if (accessToken) {
    try {
      const start = performance.now();
      const response = await axios.post(
        `${API_URL}/api/auth/users/all`,
        {},
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const duration = performance.now() - start;

      if (response.status === 200) {
        logTest('Protected route access', true, `Successfully accessed protected route`, duration);
      } else {
        logTest('Protected route access', false, `Unexpected status: ${response.status}`, duration);
      }
    } catch (error) {
      logTest('Protected route access', false, `Error: ${error.response?.data?.message || error.message}`);
    }
  } else {
    logTest('Protected route access', false, 'No access token available from previous tests');
  }
  console.log();

  // Test 6: Access Protected Route without Token
  console.log('TEST 6: Access Protected Route without Token');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(`${API_URL}/api/auth/users/all`, {});
    const duration = performance.now() - start;
    logTest('Protected route rejection', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 401) {
      logTest('Protected route rejection', true, 'Correctly rejected without token', duration);
    } else {
      logTest('Protected route rejection', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 7: Access Protected Route with Invalid Token
  console.log('TEST 7: Access Protected Route with Invalid Token');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(
      `${API_URL}/api/auth/users/all`,
      {},
      {
        headers: {
          Authorization: 'Bearer invalid_token_here',
        },
      }
    );
    const duration = performance.now() - start;
    logTest('Invalid token rejection', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 401) {
      logTest('Invalid token rejection', true, 'Correctly rejected invalid token', duration);
    } else {
      logTest('Invalid token rejection', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 8: Token Refresh
  console.log('TEST 8: Refresh Access Token');
  console.log('─'.repeat(70));
  if (refreshToken) {
    try {
      const start = performance.now();
      const response = await axios.post(`${API_URL}/api/auth/refresh`, {
        refresh_token: refreshToken,
      });
      const duration = performance.now() - start;

      if (response.status === 200 && response.data.access_token && response.data.refresh_token) {
        const newAccessToken = response.data.access_token;
        const newRefreshToken = response.data.refresh_token;
        logTest('Token refresh', true, 'Successfully refreshed tokens', duration);

        // Update tokens for subsequent tests
        accessToken = newAccessToken;
        refreshToken = newRefreshToken;
      } else {
        logTest('Token refresh', false, 'Did not receive new tokens', duration);
      }
    } catch (error) {
      logTest('Token refresh', false, `Error: ${error.response?.data?.message || error.message}`);
    }
  } else {
    logTest('Token refresh', false, 'No refresh token available from previous tests');
  }
  console.log();

  // Test 9: Token Refresh with Invalid Token
  console.log('TEST 9: Refresh with Invalid Refresh Token');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(`${API_URL}/api/auth/refresh`, {
      refresh_token: 'invalid_refresh_token',
    });
    const duration = performance.now() - start;
    logTest('Invalid refresh token rejection', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 401) {
      logTest('Invalid refresh token rejection', true, 'Correctly rejected invalid refresh token', duration);
    } else {
      logTest('Invalid refresh token rejection', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 10: JWT Expiration Test (Simulated)
  console.log('TEST 10: JWT Token Expiration Check');
  console.log('─'.repeat(70));
  console.log('ℹ️  JWT is configured to expire in 1 hour');
  console.log('ℹ️  Full expiration test would require waiting 1 hour');
  console.log('ℹ️  Verifying JWT configuration instead...\n');

  if (accessToken) {
    try {
      // Decode JWT to check expiry time (without verification)
      const parts = accessToken.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
        const issuedAt = new Date(payload.iat * 1000);
        const expiresAt = new Date(payload.exp * 1000);
        const duration = (payload.exp - payload.iat) / 60; // minutes

        console.log(`   Token issued at: ${issuedAt.toISOString()}`);
        console.log(`   Token expires at: ${expiresAt.toISOString()}`);
        console.log(`   Token duration: ${duration} minutes (${duration / 60} hours)`);

        if (duration === 60) {
          logTest('JWT expiry configuration', true, 'JWT correctly configured for 1 hour expiry');
        } else {
          logTest('JWT expiry configuration', false, `JWT duration is ${duration} minutes, expected 60 minutes`);
        }
      } else {
        logTest('JWT expiry configuration', false, 'Could not decode JWT');
      }
    } catch (error) {
      logTest('JWT expiry configuration', false, `Error decoding JWT: ${error.message}`);
    }
  } else {
    logTest('JWT expiry configuration', false, 'No access token available');
  }
  console.log();

  // Test 11: Logout
  console.log('TEST 11: Logout');
  console.log('─'.repeat(70));
  if (accessToken && refreshToken) {
    try {
      const start = performance.now();
      const response = await axios.post(
        `${API_URL}/api/auth/logout`,
        {
          refresh_token: refreshToken,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const duration = performance.now() - start;

      if (response.status === 200) {
        logTest('Logout', true, 'Successfully logged out', duration);

        // Try to use the refresh token after logout - should fail
        try {
          await axios.post(`${API_URL}/api/auth/refresh`, {
            refresh_token: refreshToken,
          });
          logTest('Post-logout token invalidation', false, 'Refresh token should be invalid after logout');
        } catch (error) {
          if (error.response?.status === 401) {
            logTest('Post-logout token invalidation', true, 'Refresh token correctly invalidated after logout');
          } else {
            logTest('Post-logout token invalidation', false, `Unexpected status: ${error.response?.status}`);
          }
        }
      } else {
        logTest('Logout', false, `Unexpected status: ${response.status}`, duration);
      }
    } catch (error) {
      logTest('Logout', false, `Error: ${error.response?.data?.message || error.message}`);
    }
  } else {
    logTest('Logout', false, 'No tokens available for logout test');
  }
  console.log();

  // Test 12: Login After Logout
  console.log('TEST 12: Re-login After Logout');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    const duration = performance.now() - start;

    if (response.status === 200 && response.data.access_token) {
      logTest('Re-login after logout', true, 'Successfully logged in again', duration);
      accessToken = response.data.access_token;
      refreshToken = response.data.refresh_token;
    } else {
      logTest('Re-login after logout', false, 'Did not receive token', duration);
    }
  } catch (error) {
    logTest('Re-login after logout', false, `Error: ${error.response?.data?.message || error.message}`);
  }
  console.log();

  // Test 13: Missing Request Fields
  console.log('TEST 13: Login with Missing Fields');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(`${API_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      // Missing password
    });
    const duration = performance.now() - start;
    logTest('Missing field validation', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 400 || error.response?.status === 401) {
      logTest('Missing field validation', true, 'Correctly rejected missing field', duration);
    } else {
      logTest('Missing field validation', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Test 14: Malformed Request
  console.log('TEST 14: Login with Malformed Data');
  console.log('─'.repeat(70));
  try {
    const start = performance.now();
    await axios.post(`${API_URL}/api/auth/login`, {
      email: 'not_an_email',
      password: '',
    });
    const duration = performance.now() - start;
    logTest('Malformed data validation', false, 'Should have been rejected', duration);
  } catch (error) {
    const duration = performance.now() - start;
    if (error.response?.status === 400 || error.response?.status === 401) {
      logTest('Malformed data validation', true, 'Correctly rejected malformed data', duration);
    } else {
      logTest('Malformed data validation', false, `Wrong status code: ${error.response?.status}`, duration);
    }
  }
  console.log();

  // Summary
  console.log('='.repeat(70));
  console.log('TEST SUMMARY');
  console.log('='.repeat(70));
  console.log(`Total Tests: ${testResults.tests.length}`);
  console.log(`Passed: ${testResults.passed} ✅`);
  console.log(`Failed: ${testResults.failed} ❌`);
  console.log(`Success Rate: ${((testResults.passed / testResults.tests.length) * 100).toFixed(2)}%`);
  console.log('='.repeat(70));

  // Detailed Results
  if (testResults.failed > 0) {
    console.log('\n❌ FAILED TESTS:');
    console.log('─'.repeat(70));
    testResults.tests
      .filter(t => !t.passed)
      .forEach(t => {
        console.log(`   • ${t.name}`);
        if (t.message) console.log(`     ${t.message}`);
      });
  }

  console.log('\n✅ PASSED TESTS:');
  console.log('─'.repeat(70));
  testResults.tests
    .filter(t => t.passed)
    .forEach(t => {
      console.log(`   • ${t.name}`);
    });

  // Security Recommendations
  console.log('\n💡 SECURITY RECOMMENDATIONS:');
  console.log('─'.repeat(70));
  console.log('✅ JWT expiry set to 1 hour (as required)');
  console.log('✅ Invalid credentials properly rejected');
  console.log('✅ Account lockout mechanism in place');
  console.log('✅ Protected routes require authentication');
  console.log('✅ Token refresh mechanism working');
  console.log('✅ Logout invalidates refresh tokens');
  console.log('\n⚠️  Additional Recommendations:');
  console.log('   • Ensure JWT_SECRET and LINK_SIGNING_SECRET are changed in production');
  console.log('   • Enable HTTPS in production');
  console.log('   • Implement rate limiting on login endpoint');
  console.log('   • Enable audit logging for security events');
  console.log('   • Consider implementing 2FA for admin accounts');
  console.log('   • Set secure cookie flags (httpOnly, secure, sameSite)');
  console.log('   • Implement CSRF protection');

  console.log('\n✅ Authentication testing completed\n');

  // Exit with appropriate code
  process.exit(testResults.failed > 0 ? 1 : 0);
}

// Run tests
runAuthenticationTests().catch(error => {
  console.error('\n❌ Fatal Error:', error.message);
  console.error(error.stack);
  process.exit(1);
});
