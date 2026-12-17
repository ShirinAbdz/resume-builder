import { defineConfig } from '@playwright/test';

const previewOrigin = 'http://127.0.0.1:4175';
const previewPath = new URL(process.env.VITE_BASE_PATH || '/', previewOrigin).pathname;
const previewURL = `${previewOrigin}${previewPath.replace(/\/$/, '')}/`;
const baseURL = process.env.PLAYWRIGHT_BASE_URL || previewURL;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    viewport: { width: 1440, height: 900 },
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: 'vite preview --host 127.0.0.1 --port 4175 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
