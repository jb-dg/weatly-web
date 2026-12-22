import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout sur le build de production (dist/client), servi comme
// sur Apache par scripts/serve-dist.mjs. Lancer `npm run build` avant.
// PLAYWRIGHT_BASE_URL permet de viser un autre serveur (Apache local, préprod).
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  // PW_COLOR_SCHEME=dark : toute la suite avec le navigateur en thème sombre (réglage « Système »).
  use: {
    baseURL,
    trace: "retain-on-failure",
    colorScheme: process.env.PW_COLOR_SCHEME === "dark" ? "dark" : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "node scripts/serve-dist.mjs",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
});
