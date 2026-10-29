// ============================================================================
// Controle de conversa do tenant — painel admin (EDI-134).
// Passa pelos route handlers /api/admin/tenants/{tenantId}/..., que validam a
// sessão admin e injetam a X-Admin-Key no servidor.
// ============================================================================

export type ConversationSettings = {
  save_external_messages: boolean;
  auto_reply_max_count: number;
  auto_reply_window_minutes: number;
  auto_reply_pause_hours: number;
  human_takeover_pause_minutes: number;
  human_takeover_grace_minutes: number;
};

export type PausedContactReason = "anti_loop" | "human_takeover" | "opt_out";

export type PausedContact = {
  phone: string;
  reason: PausedContactReason;
  paused_until: string | null;
  created_at: string | null;
};

export type ConversationControlResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

/** Intervalos aceitos pelo backend (inclusivos). */
export const CONVERSATION_SETTING_RANGES = {
  auto_reply_max_count: [1, 50],
  auto_reply_window_minutes: [1, 120],
  auto_reply_pause_hours: [1, 72],
  human_takeover_pause_minutes: [1, 1440],
  human_takeover_grace_minutes: [1, 60],
} as const;

const FALLBACK_MESSAGE = "Não foi possível concluir a operação. Tente novamente.";

function basePath(tenantId: string): string {
  return `/api/admin/tenants/${encodeURIComponent(tenantId)}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<ConversationControlResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, message: "Não foi possível se conectar ao serviço." };
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string"
        ? payload.detail
        : FALLBACK_MESSAGE;
    return { ok: false, status: response.status, message: detail };
  }
  return { ok: true, data: payload as T };
}

export function getConversationSettings(tenantId: string) {
  return request<ConversationSettings>(`${basePath(tenantId)}/conversation-settings`);
}

export function updateConversationSettings(tenantId: string, changes: Partial<ConversationSettings>) {
  return request<ConversationSettings>(`${basePath(tenantId)}/conversation-settings`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function listPausedContacts(tenantId: string) {
  return request<PausedContact[]>(`${basePath(tenantId)}/paused-contacts`);
}

export function reactivatePausedContact(tenantId: string, phone: string) {
  return request<null>(`${basePath(tenantId)}/paused-contacts/${encodeURIComponent(phone)}`, { method: "DELETE" });
}

// Reaproveitados pelos outros serviços de configuração do tenant no admin.
export { basePath as adminTenantPath, request as adminTenantRequest };
