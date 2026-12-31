import { defineConfig, devices } from "@playwright/test";

// The beta's manager flows in a real browser (npm run test:e2e:beta): dropping, adding, claiming, trading, answering
// offers, the bell, chat and polls, against the real request handling on a throwaway league. It starts its own
// auth server (fresh data every run) and dev server, on ports of their own, so it runs beside `npm run dev`.
// The local auth server reads ESPN for kickoffs and injuries, like the live one.
const AUTH_PORT = 8790;
const WEB_PORT = 3102;
const DATA = "node_modules/.cache/e2e-auth.json";

export default defineConfig({
  testDir: "./e2e/beta",
  workers: 1,
  reporter: "list",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${WEB_PORT}`, viewport: { width: 1440, height: 900 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: `node -e "require('fs').rmSync('${DATA}',{force:true})" && npm run auth:local`,
      port: AUTH_PORT,
      env: { AUTH_PORT: String(AUTH_PORT), DEV_AUTH_FILE: DATA },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx next dev -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/beta`,
      env: { AUTH_PORT: String(AUTH_PORT), NEXT_DIST_DIR: ".next-shots/e2e" },
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
