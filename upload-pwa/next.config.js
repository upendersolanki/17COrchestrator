const withPWA = require('next-pwa')({
  dest: 'public',
  register: false, // We'll register our custom service worker manually
  skipWaiting: true,
  disable: true, // Disable auto-generated SW, use custom sw.js instead
  buildExcludes: [/middleware-manifest\.json$/],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  },
};

module.exports = withPWA(nextConfig);
