import { defineConfig, devices } from '@playwright/test';

const [PORT, API_PORT] = [4326, 4327];
const API_URL = `http://127.0.0.1:${API_PORT}`;
const use = { channel: 'chrome' };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...use } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...use } },
  ],
  webServer: [
    {
      command: 'npm start -w apps/api',
      cwd: '../..',
      env: { PORT: String(API_PORT), REQUESTS_PER_MINUTE: '100000', STREAM_SECONDS: '20' },
      url: `${API_URL}/api/health`,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: `npm run preview -- --port ${PORT} --strictPort`,
      env: { API_URL },
      url: `http://localhost:${PORT}`,
    },
  ],
});
