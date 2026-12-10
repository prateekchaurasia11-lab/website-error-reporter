import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "ui*.spec.mjs",
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:5174",
    headless: true,
    channel: process.platform === "win32" ? "msedge" : undefined,
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node tests/ui-server.cjs",
      url: "http://127.0.0.1:3101/api/health",
      timeout: 15000,
    },
    {
      command:
        "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174",
      url: "http://127.0.0.1:5174",
      env: { API_TARGET: "http://127.0.0.1:3101" },
      timeout: 15000,
    },
    {
      command:
        "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5175 --bypass-lock",
      url: "http://127.0.0.1:5175",
      env: { API_TARGET: "http://127.0.0.1:3102" },
      timeout: 15000,
    },
  ],
});
