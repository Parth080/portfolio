import { defineConfig, devices } from "@playwright/test";

const port = 3201;
const url = `http://localhost:${port}`;

/**
 * The tests create, reorder and delete projects, so they run on a site of their own: a production build
 * with a new database every time. They never open data/portfolio.db or a hosted database.
 */
const env = {
  TURSO_DATABASE_URL: "file:./data/e2e.db",
  SITE_URL: url,
  // Blank wins over .env.local, so a test can't email anyone or upload to the live site's storage.
  TURSO_AUTH_TOKEN: "",
  BLOB_READ_WRITE_TOKEN: "",
  RESEND_API_KEY: "",
};
Object.assign(process.env, env);

export default defineConfig({
  testDir: "e2e",
  // Every test shares that one database, so they take turns.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: url,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  globalTeardown: "./e2e/teardown.ts",
  webServer: {
    command: `rm -f data/e2e.db data/e2e.db-wal data/e2e.db-shm && node scripts/setup.ts && pnpm exec next build && pnpm exec next start --port ${port}`,
    url,
    env,
    stdout: "pipe",
    timeout: 300_000,
    // Never borrow a server that is already running: it could have the real database open.
    reuseExistingServer: false,
  },
});
