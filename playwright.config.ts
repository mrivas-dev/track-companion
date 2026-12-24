import { defineConfig, devices } from "@playwright/test";

/**
 * Puerto propio del repo (5173 + 100): en esta VM hay un worktree por ticket y
 * el 5173 puede estar servido por otro checkout. Con `reuseExistingServer` en
 * `false` y `strictPort` en Vite, el e2e falla en vez de probar otro árbol.
 */
const PUERTO = 5273;
const BASE_URL = `http://localhost:${PUERTO}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node scripts/dev-stack.mjs`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_PORT: String(PUERTO),
      PORT: "3001",
    },
  },
});
