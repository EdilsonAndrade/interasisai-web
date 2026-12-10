// ============================================================================
// Playwright — testes end-to-end do frontend (ver .claude/commands/start-e2e.md).
// O backend Python sobe em docker (chatatendimento-api, porta 8001) e o front
// roda em `npm run dev` (porta 3000), iniciado aqui mesmo pelo webServer.
//
// Dois níveis de spec convivem em e2e/specs:
//   *.ui.spec.ts    → interceptam /api/v1/chat/* e validam o comportamento da
//                     interface de forma determinística (rodam sempre).
//   *.live.spec.ts  → conversam com o backend local de verdade; marcadas com
//                     @live e puladas quando os tenants de demo não existem na
//                     base local.
// ============================================================================

import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const PYTHON_BACKEND_URL = process.env.E2E_PYTHON_BACKEND_URL ?? "http://localhost:8001";

export default defineConfig({
  testDir: "./e2e/specs",
  outputDir: "./e2e/.artifacts/results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "e2e/.artifacts/report.json" }],
    ["html", { outputFolder: "e2e/.artifacts/html", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "chromium-mobile", use: { ...devices["Pixel 7"] } },
  ],
  // Reaproveita um `npm run dev` já aberto; se não houver, sobe um e espera.
  webServer: {
    command: "npm run dev",
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      NEXT_PUBLIC_PYTHON_BACKEND_URL: PYTHON_BACKEND_URL,
    },
  },
});
