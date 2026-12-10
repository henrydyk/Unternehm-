import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-End-Tests im Handy-Format.
 * Voraussetzung: lokales Supabase läuft und Demo-Daten sind geladen (npm run db:reset).
 * Startet die App automatisch (oder nutzt eine bereits laufende auf Port 3000).
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "de-DE",
    trace: "off",
  },
  projects: [{ name: "handy", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
