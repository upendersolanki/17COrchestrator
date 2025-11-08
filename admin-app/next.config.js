/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  basePath: process.env.NODE_ENV === 'production' ? '/admin' : '',
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  },
  // Performance optimizations
  experimental: {
    // optimizeCss: true, // Temporarily disabled - requires critters package
  },
  compress: true,
  productionBrowserSourceMaps: false,
};

module.exports = nextConfig;
