// ============================================================================
// EDI-147 — o CSP tem de permitir o Google Analytics.
//
// O gtag.js é interceptado por um stub: se o CSP bloquear o script, o browser
// nem chega a fazer a requisição, então a rota não dispara — é exatamente esse
// o sinal que o teste observa, sem depender da rede do Google.
// ============================================================================

import { expect, test } from "@playwright/test";

const GTAG_ROUTE = "**/www.googletagmanager.com/gtag/js*";
const CSP_ERROR = /Content Security Policy/i;

test.describe("Google Analytics não é bloqueado pelo CSP", () => {
  test("o gtag.js é carregado e o dataLayer fica populado", async ({ page }) => {
    let gtagRequested = false;
    const cspErrors: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error" && CSP_ERROR.test(message.text())) {
        cspErrors.push(message.text());
      }
    });

    await page.route(GTAG_ROUTE, async (route) => {
      gtagRequested = true;
      // Stub mínimo no lugar do gtag real: só precisa carregar sem erro.
      await route.fulfill({
        status: 200,
        contentType: "application/javascript; charset=utf-8",
        body: "window.__gtagStubLoaded = true;",
      });
    });

    await page.goto("/pt-BR");
    await page.waitForLoadState("networkidle");

    expect(cspErrors, "erros de CSP no console").toEqual([]);
    expect(gtagRequested, "o browser chegou a pedir o gtag.js").toBe(true);
    await expect
      .poll(() => page.evaluate(() => (window as { __gtagStubLoaded?: boolean }).__gtagStubLoaded))
      .toBe(true);
    await expect
      .poll(() => page.evaluate(() => {
          const layer = (window as unknown as { dataLayer?: unknown[] }).dataLayer;
          return Array.isArray(layer) && layer.length > 0;
        }))
      .toBe(true);
  });

  test("o header CSP libera os domínios do GA4 sem afrouxar o resto", async ({ page }) => {
    const response = await page.goto("/pt-BR");
    const csp = response?.headers()["content-security-policy"] ?? "";

    expect(csp).toContain("https://www.googletagmanager.com");
    expect(csp).toContain("https://www.google-analytics.com");
    expect(csp).toContain("https://*.analytics.google.com");

    // Não regredir o que já existia nem abrir curinga geral.
    expect(csp).toContain("https://connect.facebook.net");
    expect(csp).toContain("https://viacep.com.br");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("script-src *");
    expect(csp).not.toContain("default-src *");
  });
});
