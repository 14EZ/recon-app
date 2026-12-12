import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:4173" },
  webServer: { command: "python3 -m http.server 4173 --directory .next-e2e", port: 4173, reuseExistingServer: false },
  projects: [
    { name: "mobile", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
  ],
});
