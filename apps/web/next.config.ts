import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@himay/map', '@himay/rules', '@himay/schema'],
};
export default config;
