// ============================================================================
// Configurações do portal do cliente por tenant — painel admin.
// Passa pelo route handler /api/admin/tenants/{tenantId}/portal-settings.
// ============================================================================

import { adminTenantPath, adminTenantRequest } from "./conversationControl";

export type PortalSettings = {
  /** Libera a conexão por QR Code (Evolution) no portal do cliente. */
  whatsapp_qr_enabled: boolean;
};

export function getPortalSettings(tenantId: string) {
  return adminTenantRequest<PortalSettings>(`${adminTenantPath(tenantId)}/portal-settings`);
}

export function updatePortalSettings(tenantId: string, settings: PortalSettings) {
  return adminTenantRequest<PortalSettings>(`${adminTenantPath(tenantId)}/portal-settings`, {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}
