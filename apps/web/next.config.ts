import type { NextConfig } from 'next';

const config: NextConfig = {
  // On Cloudflare the screens are plain files and apps/cloud answers the API.
  output: process.env.HIMAY_STATIC ? 'export' : undefined,
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@himay/map', '@himay/rules', '@himay/schema'],
};
export default config;
