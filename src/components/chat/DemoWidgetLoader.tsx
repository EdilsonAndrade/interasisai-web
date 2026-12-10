"use client";

import { useEffect } from "react";

// O bundle do widget embedável monta um elemento próprio direto no
// document.body (fora da árvore do React) — precisamos remover tanto o
// <script> quanto esse elemento ao sair da página ou trocar de tenant,
// senão o widget da demo anterior continua vivo após a navegação (SPA).
const WIDGET_HOST_ELEMENT_ID = "interasis-chat-widget";

// Sinalizadores lidos pelo bootstrap do widget (src/widget/index.ts). Só as
// páginas de demonstração os definem: ali o chat abre expandido e com saudação
// para a pessoa ver onde testar. No site do cliente nada disso existe e o
// widget continua carregando fechado (EDI-146).
type WidgetHostFlags = {
  __INTERASIS_WIDGET_OPEN_ON_LOAD__?: boolean;
  __INTERASIS_WIDGET_GREETING__?: string;
};

interface DemoWidgetLoaderProps {
  tenantId: string;
  greetingMessage?: string;
}

export default function DemoWidgetLoader({ tenantId, greetingMessage }: DemoWidgetLoaderProps) {
  useEffect(() => {
    const host = window as unknown as WidgetHostFlags;
    host.__INTERASIS_WIDGET_OPEN_ON_LOAD__ = true;
    if (greetingMessage) {
      host.__INTERASIS_WIDGET_GREETING__ = greetingMessage;
    }

    const script = document.createElement("script");
    script.src = `/widget/${tenantId}`;
    script.async = true;
    document.body.appendChild(script);

    return () => {
      delete host.__INTERASIS_WIDGET_OPEN_ON_LOAD__;
      delete host.__INTERASIS_WIDGET_GREETING__;
      script.remove();
      document.getElementById(WIDGET_HOST_ELEMENT_ID)?.remove();
    };
  }, [tenantId, greetingMessage]);

  return null;
}
