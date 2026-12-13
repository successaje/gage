import { defineConfig } from "@playwright/test";

// Records the demo video (see demo/record.spec.ts). Not part of the test
// suite: run it with `npm run demo` while `make chain` and `make seed` are up.
export default defineConfig({
  testDir: "./demo",
  outputDir: "./demo-results",
  timeout: 600_000,
  expect: { timeout: 45_000 },
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1600, height: 900 },
    video: { mode: "on", size: { width: 1600, height: 900 } },
    colorScheme: "dark",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
