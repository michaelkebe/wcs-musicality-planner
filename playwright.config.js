// UI tests (npm run test:ui). They run against the built file, plus a smoke test of the unbuilt source.
const { defineConfig, devices } = require('@playwright/test');

const SRC = 'http://localhost:8471', DIST = 'http://localhost:8472';
// Playwright's WebKit is built for Ubuntu/macOS/Windows and doesn't start on every Linux (e.g. Arch), so
// it is opt-in locally (npm run test:ui:webkit) and always runs on GitHub.
const webkit = !!process.env.CI || !!process.env.WEBKIT;
const desktop = { viewport: { width: 1300, height: 850 } };

module.exports = defineConfig({
  testDir: 'test-ui',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: DIST, actionTimeout: 8000, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...desktop } },
    { name: 'phone', testMatch: 'smoke.spec.js', use: devices['Pixel 7'] },
    { name: 'source', testMatch: 'smoke.spec.js', use: { ...devices['Desktop Chrome'], ...desktop, baseURL: SRC } },
    ...(webkit ? [
      { name: 'webkit', use: { ...devices['Desktop Safari'], ...desktop } },
      { name: 'webkit-phone', testMatch: 'smoke.spec.js', use: devices['iPhone 13'] }
    ] : [])
  ],
  webServer: [
    { command: 'node scripts/serve.mjs src 8471', url: SRC },
    { command: 'npm run build && node scripts/serve.mjs dist 8472', url: DIST }
  ]
});
