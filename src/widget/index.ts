// ============================================================================
// Widget Entry Point — loaded by the browser via the script tag generated
// from the tenant's installation snippet. See
// specs/016-embeddable-chat-widget/contracts/widget-loader-contract.md
// ============================================================================

import { initSession } from "./state";
import { mountWidget } from "./render";

declare const __INTERASIS_TENANT_ID__: string;
declare const __INTERASIS_TENANT_NAME__: string;

// Sinalizadores opcionais que a página hospedeira define em `window` ANTES de
// injetar o <script> do widget. Só as páginas de demonstração do produto os
// usam (src/components/chat/DemoWidgetLoader.tsx) — no site do cliente eles
// não existem e o widget carrega fechado, como sempre (EDI-146).
type WidgetHostFlags = {
  __INTERASIS_WIDGET_OPEN_ON_LOAD__?: boolean;
  __INTERASIS_WIDGET_GREETING__?: string;
};

function readHostFlags(): WidgetHostFlags {
  if (typeof window === "undefined") return {};
  const host = window as unknown as WidgetHostFlags;
  return {
    __INTERASIS_WIDGET_OPEN_ON_LOAD__: host.__INTERASIS_WIDGET_OPEN_ON_LOAD__ === true,
    __INTERASIS_WIDGET_GREETING__:
      typeof host.__INTERASIS_WIDGET_GREETING__ === "string"
        ? host.__INTERASIS_WIDGET_GREETING__.trim()
        : undefined,
  };
}

async function bootstrap(): Promise<void> {
  const tenantId =
    typeof __INTERASIS_TENANT_ID__ === "string" ? __INTERASIS_TENANT_ID__.trim() : "";
  if (!tenantId) return;

  const tenantName =
    typeof __INTERASIS_TENANT_NAME__ === "string" ? __INTERASIS_TENANT_NAME__.trim() : "";

  const ok = await initSession(tenantId);
  // Any failure (domain not authorized, tenant deleted/inexistent, network
  // error) — render nothing, throw nothing visible to the host page.
  // Per FR-004 / contracts/widget-loader-contract.md.
  if (!ok) return;

  const flags = readHostFlags();

  mountWidget({
    tenantName: tenantName || undefined,
    openOnLoad: flags.__INTERASIS_WIDGET_OPEN_ON_LOAD__ === true ? true : undefined,
    greetingMessage: flags.__INTERASIS_WIDGET_GREETING__ || undefined,
  });
}

void bootstrap();
