import { defineConfig } from '@playwright/test';

/** Needs the test stack running: pnpm stack */
export default defineConfig({
  testDir: '.',
  testMatch: '*.e2e.ts',
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL: process.env.HIMAY_URL ?? 'http://localhost:3000',
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  },
});
