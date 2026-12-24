import { defineConfig } from "@playwright/test";

process.loadEnvFile(".env.local");
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  use: { baseURL: "http://localhost:3000", viewport: { width: 1280, height: 900 } },
  webServer: { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true },
});
