// ============================================================================
// Portal do cliente (EDI-131) — chamadas do navegador para o proxy /api/portal/*.
// O JWT fica em cookie httpOnly; nada aqui manipula token.
// ============================================================================

export type ClientUser = {
  id: string;
  name: string;
  email: string;
  tenant_id: string;
  tenant_name: string | null;
  must_change_password: boolean;
  /** Conexão por QR Code (Evolution) liberada pelo admin para este tenant. */
  whatsapp_qr_enabled: boolean;
};

export type WhatsAppQrState = "not_created" | "connecting" | "open" | "close";

export type WhatsAppQrStatus = {
  instance_name: string | null;
  state: WhatsAppQrState;
  phone_number: string | null;
  profile_name: string | null;
};

export type WhatsAppQrCode = {
  instance_name: string | null;
  state: WhatsAppQrState;
  qrcode_base64: string | null;
};

export type PortalResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; detail: string | null };

async function request<T>(path: string, init?: RequestInit): Promise<PortalResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, detail: null };
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string"
        ? payload.detail
        : null;
    return { ok: false, status: response.status, detail };
  }
  return { ok: true, status: response.status, data: payload as T };
}

export function loginClient(email: string, password: string) {
  return request<{ user: ClientUser }>("/api/portal/session", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logoutClient() {
  return request<null>("/api/portal/session", { method: "DELETE" });
}

export function getClientMe() {
  return request<ClientUser>("/api/portal/client-auth/me");
}

export function changeClientPassword(currentPassword: string, newPassword: string) {
  return request<{ user: ClientUser }>("/api/portal/client-auth/change-password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
}

export function requestClientPasswordReset(email: string) {
  return request<unknown>("/api/portal/client-auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetClientPassword(token: string, newPassword: string) {
  return request<null>("/api/portal/client-auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, new_password: newPassword }),
  });
}

export function getWhatsAppQrStatus() {
  return request<WhatsAppQrStatus>("/api/portal/client/whatsapp-qr/status");
}

export function connectWhatsAppQr() {
  return request<WhatsAppQrCode>("/api/portal/client/whatsapp-qr/connect", { method: "POST", body: "{}" });
}

export function getWhatsAppQrCode() {
  return request<WhatsAppQrCode>("/api/portal/client/whatsapp-qr/qrcode");
}

export function logoutWhatsAppQr() {
  return request<null>("/api/portal/client/whatsapp-qr/logout", { method: "POST", body: "{}" });
}

// ---------------------------------------------------------------------------
// WhatsApp Oficial — Meta Cloud API (EDI-133)
// ---------------------------------------------------------------------------

export type WhatsAppOfficialConfig = {
  app_id: string;
  config_id: string;
  graph_api_version: string;
};

export type WhatsAppOfficialStatus = {
  provider: "evolution" | "meta_cloud";
  status: "not_connected" | "connected" | "error";
  display_phone_number: string | null;
  verified_name: string | null;
  quality_rating: string | null;
  connected_at: string | null;
  error_message: string | null;
};

export type WhatsAppOnboardingType = "coexistence" | "cloud_api";

export type WhatsAppOfficialConnectInput = {
  code: string;
  waba_id: string;
  phone_number_id: string;
  onboarding_type: WhatsAppOnboardingType;
};

export function getWhatsAppOfficialConfig() {
  return request<WhatsAppOfficialConfig>("/api/portal/client/whatsapp-official/config");
}

export function getWhatsAppOfficialStatus() {
  return request<WhatsAppOfficialStatus>("/api/portal/client/whatsapp-official/status");
}

export function connectWhatsAppOfficial(input: WhatsAppOfficialConnectInput) {
  return request<{ status: "connected"; display_phone_number: string | null; verified_name: string | null }>(
    "/api/portal/client/whatsapp-official/connect",
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function sendWhatsAppOfficialTestMessage(to: string) {
  return request<unknown>("/api/portal/client/whatsapp-official/test-message", {
    method: "POST",
    body: JSON.stringify({ to }),
  });
}

export type ClientConversationSettings = {
  human_takeover_pause_minutes: number;
  human_takeover_grace_minutes: number;
  save_external_messages: boolean;
  auto_reply_max_count: number;
  auto_reply_window_minutes: number;
  auto_reply_pause_hours: number;
  editable_fields: string[];
};

export type ClientConversationSettingsUpdate = Pick<
  ClientConversationSettings,
  "human_takeover_pause_minutes" | "human_takeover_grace_minutes"
>;

/** Atendimento humano (EDI-134): o cliente define os tempos da pausa; o resto é só leitura. */
export function getClientConversationSettings() {
  return request<ClientConversationSettings>("/api/portal/client/conversation-settings");
}

export function updateClientConversationSettings(changes: ClientConversationSettingsUpdate) {
  return request<ClientConversationSettings>("/api/portal/client/conversation-settings", {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function disconnectWhatsAppOfficial() {
  return request<null>("/api/portal/client/whatsapp-official", { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Painel de resultados (D5) — números de D1 a D4 do próprio tenant
// ---------------------------------------------------------------------------

export type ClientResults = {
  periodo: { start: string; end: string; timezone: string };
  /** Primeiro registro do tenant nas tabelas da agenda inteligente. */
  dados_desde: string | null;
  /** Decimal em string ("150.00"); null quando o dono não cadastrou. */
  ticket_medio: string | null;
  confirmacao: { pedidos_enviados: number; confirmados: number; cancelados_antecipado: number; nao_confirmou: number };
  fila_espera: { vagas_abertas: number; preenchidas_fila: number; preenchidas_adiantar: number };
  recuperacao_leads: { leads_contatados: number; responderam: number; agendaram: number };
  retorno: { lembretes_enviados: number; agendaram: number };
  horarios_recuperados: {
    total: number;
    preenchimentos: number;
    recuperacao_leads: number;
    retorno: number;
    /** Só vem preenchido com ticket médio cadastrado. */
    valor: string | null;
  };
  semanal: { semana_inicio: string; recuperados: number; confirmados: number }[];
};

export type ClientResultsSettings = { average_ticket: string | null };

export function getClientResults(period?: { start?: string; end?: string }) {
  const params = new URLSearchParams();
  if (period?.start) params.set("start", period.start);
  if (period?.end) params.set("end", period.end);
  const query = params.toString();
  return request<ClientResults>(`/api/portal/client/results${query ? `?${query}` : ""}`);
}

export function getClientResultsSettings() {
  return request<ClientResultsSettings>("/api/portal/client/results/settings");
}

export function updateClientResultsSettings(averageTicket: number | null) {
  return request<ClientResultsSettings>("/api/portal/client/results/settings", {
    method: "PATCH",
    body: JSON.stringify({ average_ticket: averageTicket }),
  });
}
// --------------------------------------------------------- assinatura (EDI-139)

export type ClientSubscriptionStatus =
  | "trialing"
  | "pending_payment"
  | "active"
  | "past_due"
  | "suspended"
  | "canceled";

export type ClientPlan = {
  id: string;
  name: string;
  monthly_price_cents: number;
  setup_fee_cents: number;
  monthly_conversation_limit: number | null;
};

export type ClientBillingData = {
  name: string;
  cpf_cnpj: string;
  email: string;
  phone: string | null;
  postal_code: string | null;
  address: string | null;
  address_number: string | null;
  complement: string | null;
  province: string | null;
  city: string | null;
};

export type ClientSubscription = {
  plan: ClientPlan;
  status: ClientSubscriptionStatus;
  ai_enabled: boolean;
  trial_days_left: number | null;
  trial_conversations_left: number | null;
  conversations_this_month: number;
  current_period_end: string | null;
  grace_until: string | null;
  cancel_at_period_end: boolean;
  setup_fee_due: boolean;
  billing: ClientBillingData | null;
};

/** O Asaas exige telefone e endereço completo do cliente para abrir o checkout. */
export type ClientCheckoutInput = {
  plan_id: string;
  billing_name: string;
  billing_cpf_cnpj: string;
  billing_email: string;
  billing_phone: string;
  billing_postal_code: string;
  billing_address: string;
  billing_address_number: string;
  billing_complement: string;
  billing_province: string;
  billing_city: string;
};

export type PostalCodeAddress = { address: string; province: string; city: string };

/** Endereço pelo CEP (ViaCEP). null quando o CEP não existe ou o serviço falha — o cliente digita. */
export async function lookupPostalCode(postalCode: string): Promise<PostalCodeAddress | null> {
  const digits = postalCode.replace(/\D/g, "");
  if (digits.length !== 8) return null;
  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    if (!response.ok) return null;
    const data = (await response.json()) as { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string };
    if (data.erro) return null;
    return { address: data.logradouro ?? "", province: data.bairro ?? "", city: data.localidade ?? "" };
  } catch {
    return null;
  }
}

export function getClientSubscription() {
  return request<ClientSubscription>("/api/portal/client/subscription");
}

export function getClientPlans() {
  return request<ClientPlan[]>("/api/portal/client/plans");
}

/** Devolve o link do checkout do Asaas (cartão, cobrança mensal). */
export function startSubscriptionCheckout(input: ClientCheckoutInput) {
  return request<{ checkout_url: string }>("/api/portal/client/subscription/checkout", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function startSetupFeeCheckout() {
  return request<{ checkout_url: string }>("/api/portal/client/subscription/setup-fee/checkout", { method: "POST" });
}

/** A IA continua até o fim do período já pago. */
export function cancelClientSubscription() {
  return request<null>("/api/portal/client/subscription/cancel", { method: "POST" });
}
