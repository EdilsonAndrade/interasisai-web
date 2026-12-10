// ============================================================================
// EDI-146 — as páginas de demo de cada segmento devem carregar o chat já
// expandido (painel aberto), não só o balão.
//
// O backend de chat é interceptado (ver e2e/support/widget.ts) para que o
// comportamento da interface seja verificável sem depender de os tenants de
// demonstração existirem na base local. A conversa com o backend de verdade
// está em demo-chat.live.spec.ts.
// ============================================================================

import { expect, test } from "@playwright/test";
import {
  DEMO_SLUGS,
  stubChatBackend,
  waitForWidgetMounted,
  widgetBubble,
  widgetGreeting,
  widgetInput,
  widgetMessages,
  widgetPanel,
  widgetSendButton,
} from "../support/widget";

test.describe("demo por segmento — chat expandido ao carregar", () => {
  test.beforeEach(async ({ page }) => {
    await stubChatBackend(page);
  });

  for (const slug of DEMO_SLUGS) {
    test(`/pt-BR/demo/${slug} abre o painel do chat sem nenhum clique`, async ({ page }) => {
      await page.goto(`/pt-BR/demo/${slug}`);

      await waitForWidgetMounted(page);
      await expect(widgetPanel(page)).toBeVisible();
      await expect(widgetBubble(page)).toBeHidden();
      await expect(widgetGreeting(page)).toContainText("assistente desta demonstração");
      await expect(widgetInput(page)).toBeVisible();
    });
  }

  test("a saudação cita o nicho do segmento", async ({ page }) => {
    await page.goto("/pt-BR/demo/clinica");
    await waitForWidgetMounted(page);

    await expect(widgetGreeting(page)).toContainText("Clínica");
  });

  test("fechar o painel mostra o balão, e o balão reabre o painel", async ({ page }) => {
    await page.goto("/pt-BR/demo/escola");
    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();

    await page.locator("#interasis-chat-widget .panel .close-button").click();
    await expect(widgetPanel(page)).toBeHidden();
    await expect(widgetBubble(page)).toBeVisible();

    await widgetBubble(page).click();
    await expect(widgetPanel(page)).toBeVisible();
    await expect(widgetBubble(page)).toBeHidden();
  });

  test("a instrução da página não pede mais para clicar no ícone do chat", async ({ page }) => {
    await page.goto("/pt-BR/demo/buffet");

    await expect(page.getByTestId("demo-page")).toContainText("O chat já está aberto");
  });

  test("o painel aberto conversa: pergunta enviada recebe resposta", async ({ page }) => {
    await stubChatBackend(page, { reply: "Atendemos convênios Unimed e Bradesco." });
    await page.goto("/pt-BR/demo/clinica");
    await waitForWidgetMounted(page);

    await widgetInput(page).fill("Vocês atendem Unimed?");
    await widgetSendButton(page).click();

    await expect(widgetMessages(page).filter({ hasText: "Vocês atendem Unimed?" })).toBeVisible();
    await expect(widgetMessages(page).filter({ hasText: "Unimed e Bradesco" })).toBeVisible();
  });

  test("não rouba o foco ao abrir sozinho (teclado não sobe no celular)", async ({ page }) => {
    await page.goto("/pt-BR/demo/rh");
    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();

    // O textarea vive no shadow root: document.activeElement aponta para o host.
    const focusedInsideWidget = await page.evaluate(() => {
      const host = document.getElementById("interasis-chat-widget");
      return host?.shadowRoot?.activeElement?.tagName ?? null;
    });
    expect(focusedInsideWidget).toBeNull();
  });

  test("en e es também abrem expandido, com a saudação traduzida", async ({ page }) => {
    await page.goto("/en/demo/escola");
    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();
    await expect(widgetGreeting(page)).toContainText("assistant in this");

    await page.goto("/es/demo/escola");
    await waitForWidgetMounted(page);
    await expect(widgetPanel(page)).toBeVisible();
    await expect(widgetGreeting(page)).toContainText("asistente de esta");
  });

  test("quando o backend recusa a sessão, nada é renderizado na página hospedeira", async ({
    page,
  }) => {
    await stubChatBackend(page, { failInit: true });
    await page.goto("/pt-BR/demo/imob");

    await expect(page.getByTestId("demo-page")).toBeVisible();
    await expect(page.locator("#interasis-chat-widget")).toHaveCount(0);
  });
});

test.describe("regressão — fora das demos o widget não muda", () => {
  test("a home não carrega o widget embedável de demo", async ({ page }) => {
    await stubChatBackend(page);
    await page.goto("/pt-BR");

    await expect(page.locator("#interasis-chat-widget")).toHaveCount(0);
  });
});
