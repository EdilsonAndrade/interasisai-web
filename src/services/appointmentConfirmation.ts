// ============================================================================
// Confirmação automática de agendamento (EDI-141) — portal do cliente e admin.
// Portal: proxy /api/portal/client/appointment-confirmation* (JWT em cookie httpOnly).
// Admin: route handlers /api/admin/tenants/{id}/appointment-confirmation* (X-Admin-Key no servidor).
// ============================================================================

export const TEMPLATE_VARIABLE_KEYS = [
  "nome",
  "nome_completo",
  "servico",
  "empresa",
  "profissional",
  "data",
  "hora",
  "data_hora",
  "instrucoes",
] as const;

export type TemplateVariableKey = (typeof TEMPLATE_VARIABLE_KEYS)[number];

export type ConfirmationReminder = {
  /** Antecedência em minutos (30 a 10080). */
  offset_minutes: number;
  /** Template aprovado; null = texto livre na janela de 24h, Evolution ou e-mail. */
  template_name: string | null;
  /** Valor de cada {{n}} do template, na ordem; vazio = padrão do backend. */
  template_variables: TemplateVariableKey[];
};

export type NoResponseAction = "notify" | "release_slot";

export type ConfirmationSettings = {
  enabled: boolean;
  reminders: ConfirmationReminder[];
  no_response_followup_minutes: number | null;
  no_response_deadline_minutes: number;
  no_response_action: NoResponseAction;
  quiet_hours: { start: string; end: string };
  pre_appointment_instructions: string | null;
  timezone: string;
  /** Chat do site para o link "remarcar" do e-mail; não aparece na tela (o PUT parcial preserva). */
  site_chat_url?: string | null;
  /** Template aprovado do aviso de vaga liberada; sem ele a Meta recusa o aviso fora da janela de 24h. */
  release_template_name: string | null;
  /** Valor de cada {{n}} do template do aviso, na ordem. */
  release_template_variables: TemplateVariableKey[];
};

export const CONFIRMATION_STATUSES = [
  "scheduled",
  "sent",
  "confirmed",
  "cancel_requested",
  "cancelled",
  "reschedule_requested",
  "rescheduled",
  "no_response",
] as const;

export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

export type ConfirmationItem = {
  appointment_id: number;
  source: "agendamentos" | "google_calendar";
  patient_name: string | null;
  patient_phone: string | null;
  starts_at: string;
  professional: string | null;
  status: ConfirmationStatus;
  last_message_at: string | null;
};

export type ConfirmationFilter = { from?: string; to?: string; status?: ConfirmationStatus };

export type ConfirmationResult<T> = { ok: true; data: T } | { ok: false; status: number; detail: string | null };

export type AppointmentConfirmationApi = {
  getSettings: () => Promise<ConfirmationResult<ConfirmationSettings>>;
  saveSettings: (settings: ConfirmationSettings) => Promise<ConfirmationResult<ConfirmationSettings>>;
  list: (filter: ConfirmationFilter) => Promise<ConfirmationResult<ConfirmationItem[]>>;
};

async function request<T>(path: string, init?: RequestInit): Promise<ConfirmationResult<T>> {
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
  return { ok: true, data: payload as T };
}

function query(filter: ConfirmationFilter): string {
  const params = new URLSearchParams();
  if (filter.from) params.set("from", filter.from);
  if (filter.to) params.set("to", filter.to);
  if (filter.status) params.set("status", filter.status);
  const text = params.toString();
  return text ? `?${text}` : "";
}

function buildApi(settingsPath: string, listPath: string): AppointmentConfirmationApi {
  return {
    getSettings: () => request<ConfirmationSettings>(settingsPath),
    saveSettings: (settings) =>
      request<ConfirmationSettings>(settingsPath, { method: "PUT", body: JSON.stringify(settings) }),
    list: (filter) => request<ConfirmationItem[]>(`${listPath}${query(filter)}`),
  };
}

export const portalConfirmationApi: AppointmentConfirmationApi = buildApi(
  "/api/portal/client/appointment-confirmation/settings",
  "/api/portal/client/appointment-confirmations",
);

export function adminConfirmationApi(tenantId: string): AppointmentConfirmationApi {
  const base = `/api/admin/tenants/${encodeURIComponent(tenantId)}`;
  return buildApi(`${base}/appointment-confirmation/settings`, `${base}/appointment-confirmations`);
}

/** Antecedência em minutos → valor + unidade para o formulário. */
export function splitOffset(minutes: number): { value: number; unit: "minutes" | "hours" } {
  return minutes % 60 === 0 ? { value: minutes / 60, unit: "hours" } : { value: minutes, unit: "minutes" };
}

export function toMinutes(value: number, unit: "minutes" | "hours"): number {
  return unit === "hours" ? Math.round(value * 60) : Math.round(value);
}
