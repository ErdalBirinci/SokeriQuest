import { defineConfig } from '@playwright/test';

/**
 * The browser smoke test exists because the unit tests cannot see the page:
 * they check the model and the engine, not that game.html actually boots.
 * Everything runs against the dependency-free static server on a port of its
 * own, so a developer's `npm start` does not collide with it.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4199',
    viewport: { width: 390, height: 844 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node serve.mjs',
    url: 'http://127.0.0.1:4199',
    env: { PORT: '4199' },
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
