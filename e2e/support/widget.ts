// ============================================================================
// Helpers compartilhados pelos specs e2e do widget de chat.
//
// O widget embedável vive dentro de um shadow root aberto (#interasis-chat-widget)
// — os seletores CSS do Playwright atravessam shadow DOM aberto, então não há
// nada de especial a fazer além de usar as classes do próprio widget.
// ============================================================================

import { expect, type Locator, type Page } from "@playwright/test";

export const WIDGET_HOST_SELECTOR = "#interasis-chat-widget";

/** Endpoints do backend Python consumidos pelo widget direto do browser. */
export const CHAT_INIT_ROUTE = "**/api/v1/chat/init";
export const CHAT_MESSAGE_ROUTE = "**/api/v1/chat";

export type StubOptions = {
  /** Resposta que o backend falso devolve para qualquer mensagem enviada. */
  reply?: string;
  /** Faz o /chat/init falhar, simulando domínio não autorizado ou tenant inexistente. */
  failInit?: boolean;
};

/**
 * Intercepta o backend de chat para que os specs de interface não dependam dos
 * tenants de demonstração existirem na base local. Os specs `*.live.spec.ts`
 * não usam isto: lá a conversa é com o backend de verdade.
 */
export async function stubChatBackend(page: Page, options: StubOptions = {}): Promise<void> {
  const { reply = "Resposta de teste do assistente.", failInit = false } = options;

  await page.route(CHAT_INIT_ROUTE, async (route) => {
    if (failInit) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Domínio não autorizado" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ access_token: "e2e-token", token_type: "bearer" }),
    });
  });

  // O glob `**/api/v1/chat` exige que a URL termine em /chat, então não captura
  // o /chat/init tratado acima.
  await page.route(CHAT_MESSAGE_ROUTE, async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ tenant_id: "e2e", status: "success", response: reply }),
    });
  });
}

export function widgetPanel(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .panel`);
}

export function widgetBubble(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .bubble`);
}

export function widgetGreeting(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .panel .message.ai`).first();
}

export function widgetInput(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .panel textarea`);
}

export function widgetSendButton(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .panel .send-button`);
}

export function widgetMessages(page: Page): Locator {
  return page.locator(`${WIDGET_HOST_SELECTOR} .panel .message`);
}

/** Espera o widget montar (o script é injetado e faz o /chat/init antes de renderizar). */
export async function waitForWidgetMounted(page: Page): Promise<void> {
  await expect(page.locator(WIDGET_HOST_SELECTOR)).toBeAttached({ timeout: 20_000 });
}

/** Todos os segmentos com página de demo — espelha src/lib/demoTenants.ts. */
export const DEMO_SLUGS = ["buffet", "clinica", "escola", "estacio", "imob", "rh"] as const;

export const DEMO_TENANT_IDS: Record<(typeof DEMO_SLUGS)[number], string> = {
  buffet: "demo-buffet",
  clinica: "demo-clinica",
  escola: "demo-escola",
  estacio: "demo-estacio",
  imob: "demo-imobiliaria",
  rh: "demo-rh",
};
