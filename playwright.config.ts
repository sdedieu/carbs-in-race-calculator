import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Tests clear and seed one shared Firestore emulator: they must not overlap.
  workers: 1,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4200',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npm start -- --host 127.0.0.1 --port 4200',
      url: 'http://127.0.0.1:4200',
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
    {
      // Data comes from Firestore: e2e tests seed the local emulator themselves.
      command: 'npx firebase emulators:start --only firestore --project demo-carbs-e2e',
      url: 'http://127.0.0.1:8080',
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
      // Killed outright, the Firebase CLI leaves its Java emulator running on the port.
      gracefulShutdown: { signal: 'SIGINT', timeout: 10_000 },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
