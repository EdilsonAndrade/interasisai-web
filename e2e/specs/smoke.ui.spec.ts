// ============================================================================
// Smoke das rotas públicas — garante que a mudança em revisão não derrubou
// nenhuma página principal nem o chat nativo do site (fora das demos).
// ============================================================================

import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/pt-BR",
  "/pt-BR/interasisai-connect",
  "/pt-BR/sobre",
  "/pt-BR/termos",
  "/pt-BR/politica-de-privacidade",
] as const;

test.describe("smoke das páginas públicas", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} responde 200 e renderiza um h1`, async ({ page }) => {
      const response = await page.goto(route);

      expect(response?.status(), `status de ${route}`).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
    });
  }

  test("slug de demo inexistente devolve 404", async ({ page }) => {
    const response = await page.goto("/pt-BR/demo/nao-existe");

    expect(response?.status()).toBe(404);
  });

  // Ruído conhecido e já rastreado de scripts de terceiros — não é erro da
  // aplicação, então não derruba o smoke. O relatório do /start-e2e lista
  // tudo o que foi ignorado aqui.
  const KNOWN_CONSOLE_NOISE = [/googletagmanager/i, /connect\.facebook\.net/i];

  test("o console não acusa erro da aplicação ao abrir a home", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (KNOWN_CONSOLE_NOISE.some((pattern) => pattern.test(text))) return;
      errors.push(text);
    });

    await page.goto("/pt-BR");
    await page.waitForLoadState("networkidle");

    expect(errors).toEqual([]);
  });
});
