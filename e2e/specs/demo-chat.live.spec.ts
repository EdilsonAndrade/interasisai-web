// ============================================================================
// End-to-end de verdade: front local (npm run dev) + backend Python local
// (chatatendimento-api em docker, porta 8001) + base local.
//
// Depende dos tenants de demonstração existirem na base local, com o domínio
// localhost autorizado. Quando não existem, os testes são PULADOS com a razão
// explícita, em vez de falharem por ambiente.
// ============================================================================

import { expect, test } from "@playwright/test";
import {
  DEMO_TENANT_IDS,
  waitForWidgetMounted,
  widgetGreeting,
  widgetInput,
  widgetMessages,
  widgetPanel,
  widgetSendButton,
} from "../support/widget";

const BACKEND_URL = process.env.E2E_PYTHON_BACKEND_URL ?? "http://localhost:8001";
const LIVE_SLUG = "clinica";

async function demoTenantIsUsable(tenantId: string): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/chat/init`, {
      headers: { "X-Tenant-ID": tenantId },
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { access_token?: string };
    return typeof payload.access_token === "string" && payload.access_token.length > 0;
  } catch {
    return false;
  }
}

test.describe("@live demo de segmento contra o backend local", () => {
  test.beforeEach(async () => {
    const usable = await demoTenantIsUsable(DEMO_TENANT_IDS[LIVE_SLUG]);
    test.skip(
      !usable,
      `Tenant ${DEMO_TENANT_IDS[LIVE_SLUG]} não respondeu em ${BACKEND_URL}/api/v1/chat/init — ` +
        "suba o chatatendimento-api e cadastre os tenants de demo com localhost autorizado.",
    );
  });

  test("abre expandido e a IA responde de verdade", async ({ page }) => {
    await page.goto(`/pt-BR/demo/${LIVE_SLUG}`);

    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();
    await expect(widgetGreeting(page)).toBeVisible();

    await widgetInput(page).fill("Quais convênios vocês atendem?");
    await widgetSendButton(page).click();

    // A resposta real do backend pode levar alguns segundos (RAG + LLM).
    await expect(widgetMessages(page).filter({ hasText: /\S/ }).nth(2)).toBeVisible({
      timeout: 45_000,
    });
    await expect(page.locator("#interasis-chat-widget .panel .error")).toBeHidden();
  });
});
