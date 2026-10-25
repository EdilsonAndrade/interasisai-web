// ============================================================================
// Usuários do portal do cliente — painel admin (EDI-131).
// Passa pelo route handler /api/admin/tenants/{tenantId}/users, que valida a
// sessão admin e injeta a X-Admin-Key no servidor.
// ============================================================================

export type TenantUser = {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string | null;
};

export type TenantUserCreated = TenantUser & { temporary_password: string };

export type TenantUsersResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

const FALLBACK_MESSAGE = "Não foi possível concluir a operação. Tente novamente.";

function basePath(tenantId: string): string {
  return `/api/admin/tenants/${encodeURIComponent(tenantId)}/users`;
}

async function request<T>(path: string, init?: RequestInit): Promise<TenantUsersResult<T>> {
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

export function listTenantUsers(tenantId: string) {
  return request<TenantUser[]>(basePath(tenantId));
}

export function createTenantUser(tenantId: string, name: string, email: string) {
  return request<TenantUserCreated>(basePath(tenantId), {
    method: "POST",
    body: JSON.stringify({ name, email }),
  });
}

export function updateTenantUser(tenantId: string, userId: string, changes: { name?: string; is_active?: boolean }) {
  return request<TenantUser>(`${basePath(tenantId)}/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function resetTenantUserPassword(tenantId: string, userId: string) {
  return request<{ temporary_password: string }>(
    `${basePath(tenantId)}/${encodeURIComponent(userId)}/reset-password`,
    { method: "POST", body: "{}" },
  );
}

export function deleteTenantUser(tenantId: string, userId: string) {
  return request<null>(`${basePath(tenantId)}/${encodeURIComponent(userId)}`, { method: "DELETE" });
}
