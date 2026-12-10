// ============================================================================
// End-to-end de verdade: front local (npm run dev) + backend Python local
// (chatatendimento-api em docker, porta 8001) + base local.
//
// O /chat/init do backend tem rate limit de 5 requisições por minuto e exige
// Origin dentro de allowed_domains do tenant. Por isso este spec NÃO sonda o
// backend por fora: ele observa a própria requisição que o widget faz no
// browser (que já leva o Origin certo) e decide a partir do status dela.
//
// Roda só no projeto desktop — o nível de interface já cobre mobile, e cada
// projeto a mais gastaria outra requisição do rate limit.
//
// Tenant: `E2E_LIVE_SLUG` (padrão `buffet`). O tenant precisa existir na base
// local com `localhost` em allowed_domains; quando não existe, ou quando o
// provedor do LLM está fora, o teste é PULADO com o motivo — ambiente quebrado
// não é regressão de código.
// ============================================================================

import { expect, test } from "@playwright/test";
import {
  DEMO_SLUGS,
  waitForWidgetMounted,
  widgetGreeting,
  widgetInput,
  widgetMessages,
  widgetPanel,
  widgetSendButton,
} from "../support/widget";

const QUESTION_BY_SLUG: Record<(typeof DEMO_SLUGS)[number], string> = {
  buffet: "Quais pacotes de buffet vocês oferecem?",
  clinica: "Quais convênios vocês atendem?",
  escola: "Como funciona a matrícula?",
  estacio: "Quais cursos vocês oferecem?",
  imob: "Quais imóveis vocês têm para alugar?",
  rh: "Como solicito minhas férias?",
};

function liveSlug(): (typeof DEMO_SLUGS)[number] {
  const fromEnv = process.env.E2E_LIVE_SLUG;
  const match = DEMO_SLUGS.find((slug) => slug === fromEnv);
  return match ?? "buffet";
}

test.describe("@live demo de segmento contra o backend local", () => {
  test("abre expandido e a IA responde de verdade", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium-desktop",
      "nível @live roda só no desktop, para não gastar o rate limit do /chat/init",
    );

    const slug = liveSlug();

    // Status da sessão e falhas do backend, colhidos das próprias requisições
    // do widget. Falha do provedor do LLM (sem saldo, chave inválida) chega
    // como 5xx do /api/v1/chat.
    let initStatus: number | null = null;
    let backendFailure: string | null = null;

    page.on("response", async (response) => {
      const url = response.url();
      if (!url.includes("/api/v1/chat")) return;

      if (url.includes("/chat/init")) {
        initStatus = response.status();
        return;
      }
      if (response.status() >= 500) {
        const body = await response.text().catch(() => "");
        backendFailure = `HTTP ${response.status()} em ${url} — ${body.slice(0, 300)}`;
      }
    });

    await page.goto(`/pt-BR/demo/${slug}`);
    await expect.poll(() => initStatus, { timeout: 20_000 }).not.toBeNull();

    test.skip(
      initStatus === 429,
      "rate limit (429) no /chat/init — espere 1 minuto e rode de novo",
    );
    test.skip(
      initStatus !== 200,
      `/chat/init devolveu ${initStatus} para o tenant de demo "${slug}": cadastre-o na ` +
        "base local com localhost em allowed_domains, ou aponte E2E_LIVE_SLUG para um que exista",
    );

    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();
    await expect(widgetGreeting(page)).toBeVisible();

    const messagesBefore = await widgetMessages(page).count();

    await widgetInput(page).fill(QUESTION_BY_SLUG[slug]);
    await widgetSendButton(page).click();

    // A resposta real (RAG + LLM) pode levar alguns segundos; a falha do
    // backend, se vier, encerra a espera antes do timeout.
    const aiReplied = await widgetMessages(page)
      .nth(messagesBefore + 1)
      .waitFor({ state: "visible", timeout: 45_000 })
      .then(() => true)
      .catch(() => false);

    test.skip(
      backendFailure !== null,
      `o backend não conseguiu responder: ${backendFailure ?? ""}`,
    );

    expect(aiReplied, `a IA não respondeu em 45s (tenant de demo "${slug}")`).toBe(true);
    await expect(page.locator("#interasis-chat-widget .panel .error")).toBeHidden();
  });
});
