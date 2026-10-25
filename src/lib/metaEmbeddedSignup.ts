// ============================================================================
// Embedded Signup da Meta (EDI-133): carrega o SDK do Facebook e abre a janela
// oficial onde o cliente cria/seleciona a conta e o número do WhatsApp.
// O `code` vem do callback do FB.login; `waba_id` e `phone_number_id` chegam
// por postMessage (`type: "WA_EMBEDDED_SIGNUP"`).
// ============================================================================

import type { WhatsAppOnboardingType } from "@/services/clientPortal";

type FacebookLoginResponse = { authResponse?: { code?: string } | null };

export type FacebookSdk = {
  init(options: { appId: string; autoLogAppEvents: boolean; xfbml: boolean; version: string }): void;
  login(callback: (response: FacebookLoginResponse) => void, options: Record<string, unknown>): void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

const SDK_URL = "https://connect.facebook.net/pt_BR/sdk.js";
/** Tempo máximo esperando os ids do número depois do `code` (a Meta manda os dois quase juntos). */
export const SIGNUP_IDS_TIMEOUT_MS = 10000;

let sdkPromise: Promise<FacebookSdk> | null = null;

export function loadFacebookSdk(appId: string, version: string): Promise<FacebookSdk> {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<FacebookSdk>((resolve, reject) => {
    const init = (sdk: FacebookSdk) => {
      sdk.init({ appId, autoLogAppEvents: true, xfbml: false, version });
      resolve(sdk);
    };
    if (window.FB) {
      init(window.FB);
      return;
    }
    window.fbAsyncInit = () => {
      if (window.FB) init(window.FB);
      else reject(new Error("Facebook SDK not available"));
    };
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("Facebook SDK failed to load"));
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

export type EmbeddedSignupResult =
  | { ok: true; code: string; wabaId: string; phoneNumberId: string }
  | { ok: false; reason: "cancelled" | "noPhone" | "metaError"; detail?: string };

type SignupMessage = {
  type?: string;
  event?: string;
  data?: { phone_number_id?: string | number; waba_id?: string | number; error_message?: string };
};

function isFacebookOrigin(origin: string): boolean {
  try {
    return /(^|\.)facebook\.com$/.test(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function parseMessage(data: unknown): SignupMessage | null {
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) : data;
    return parsed && typeof parsed === "object" ? (parsed as SignupMessage) : null;
  } catch {
    return null;
  }
}

/**
 * Abre a janela da Meta. Precisa ser chamada direto no clique (sem `await` antes),
 * senão o navegador bloqueia o popup.
 */
export function runEmbeddedSignup(
  sdk: FacebookSdk,
  configId: string,
  onboardingType: WhatsAppOnboardingType,
): Promise<EmbeddedSignupResult> {
  return new Promise((resolve) => {
    let code: string | null = null;
    let ids: { wabaId: string; phoneNumberId: string } | null = null;
    let settled = false;

    const finish = (result: EmbeddedSignupResult) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("message", onMessage);
      resolve(result);
    };
    const tryComplete = () => {
      if (code && ids) finish({ ok: true, code, ...ids });
    };

    function onMessage(event: MessageEvent) {
      if (!isFacebookOrigin(event.origin)) return;
      const message = parseMessage(event.data);
      if (message?.type !== "WA_EMBEDDED_SIGNUP") return;

      if (message.event === "FINISH" || message.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
        const phoneNumberId = message.data?.phone_number_id;
        const wabaId = message.data?.waba_id;
        if (!phoneNumberId || !wabaId) {
          finish({ ok: false, reason: "noPhone" });
          return;
        }
        ids = { wabaId: String(wabaId), phoneNumberId: String(phoneNumberId) };
        tryComplete();
      } else if (message.event === "FINISH_ONLY_WABA") {
        finish({ ok: false, reason: "noPhone" });
      } else if (message.event === "CANCEL") {
        const detail = message.data?.error_message;
        finish(detail ? { ok: false, reason: "metaError", detail } : { ok: false, reason: "cancelled" });
      }
    }

    window.addEventListener("message", onMessage);
    sdk.login(
      (response) => {
        const receivedCode = response?.authResponse?.code;
        if (!receivedCode) {
          finish({ ok: false, reason: "cancelled" });
          return;
        }
        code = receivedCode;
        tryComplete();
        window.setTimeout(() => finish({ ok: false, reason: "noPhone" }), SIGNUP_IDS_TIMEOUT_MS);
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          sessionInfoVersion: "3",
          // Coexistência: o número continua no app WhatsApp Business do celular.
          ...(onboardingType === "coexistence" ? { featureType: "whatsapp_business_app_onboarding" } : {}),
        },
      },
    );
  });
}
