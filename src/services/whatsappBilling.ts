// ============================================================================
// Situação do cartão da Meta no WhatsApp Oficial (EDI-161) — portal e admin.
// Portal: proxy /api/portal/client/* (JWT em cookie httpOnly).
// Admin: route handler /api/admin/tenants/{tenantId}/whatsapp-official/billing.
// ============================================================================

import { adminTenantPath, adminTenantRequest, type ConversationControlResult } from "./conversationControl";

export type WhatsAppPaymentStatus = "configured" | "missing" | "unknown";

export type WhatsAppBilling = {
  payment_status: WhatsAppPaymentStatus;
  account_name: string | null;
  account_id: string;
  /** Tela da conta do WhatsApp em "Cobrança e pagamentos" da Meta. */
  billing_url: string;
  /** ISO 8601 da última mensagem recusada por pagamento ainda em aberto. */
  last_payment_failure_at: string | null;
};

export type WhatsAppBillingResult = ConversationControlResult<WhatsAppBilling>;

export function getPortalWhatsAppBilling(): Promise<WhatsAppBillingResult> {
  return adminTenantRequest<WhatsAppBilling>("/api/portal/client/whatsapp-official/billing");
}

export function getTenantWhatsAppBilling(tenantId: string): Promise<WhatsAppBillingResult> {
  return adminTenantRequest<WhatsAppBilling>(`${adminTenantPath(tenantId)}/whatsapp-official/billing`);
}
