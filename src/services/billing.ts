// ============================================================================
// Planos e assinatura do InterasisAI Connect (EDI-139) — painel admin.
// Passa pelos route handlers /api/admin/plans e
// /api/admin/tenants/{tenantId}/subscription, que validam a sessão admin e
// injetam a X-Admin-Key no servidor.
// ============================================================================

import { adminTenantPath, adminTenantRequest } from "./conversationControl";

export type Plan = {
  id: string;
  name: string;
  description: string;
  monthly_price_cents: number;
  setup_fee_cents: number;
  /** null = sem limite de conversas. */
  monthly_conversation_limit: number | null;
  features: string[];
  active: boolean;
  sort_order: number;
};

export type PlanInput = Omit<Plan, "id">;

export type SubscriptionStatus = "trialing" | "pending_payment" | "active" | "past_due" | "suspended" | "canceled";

export type AdminSubscription = {
  tenant_id: string;
  plan: Plan;
  status: SubscriptionStatus;
  ai_enabled: boolean;
  trial_ends_at: string | null;
  trial_conversation_limit: number | null;
  trial_conversations_used: number;
  conversations_this_month: number;
  monthly_price_cents: number;
  setup_fee_cents: number;
  custom_monthly_price_cents: number | null;
  custom_setup_fee_cents: number | null;
  setup_fee_waived: boolean;
  setup_fee_paid: boolean;
  current_period_end: string | null;
  grace_until: string | null;
  cancel_at_period_end: boolean;
  asaas_subscription_id: string | null;
};

export type SubscriptionConfigure = {
  plan_id: string;
  trial_days: number | null;
  trial_conversation_limit: number | null;
  custom_monthly_price_cents: number | null;
  custom_setup_fee_cents: number | null;
  setup_fee_waived: boolean;
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  trialing: "Em teste grátis",
  pending_payment: "Aguardando pagamento",
  active: "Ativa",
  past_due: "Pagamento atrasado",
  suspended: "Suspensa",
  canceled: "Cancelada",
};

const PLANS_PATH = "/api/admin/plans";

export function listPlans() {
  return adminTenantRequest<Plan[]>(PLANS_PATH);
}

export function createPlan(plan: PlanInput) {
  return adminTenantRequest<Plan>(PLANS_PATH, { method: "POST", body: JSON.stringify(plan) });
}

export function updatePlan(planId: string, changes: Partial<PlanInput>) {
  return adminTenantRequest<Plan>(`${PLANS_PATH}/${encodeURIComponent(planId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

function subscriptionPath(tenantId: string) {
  return `${adminTenantPath(tenantId)}/subscription`;
}

export function getTenantSubscription(tenantId: string) {
  return adminTenantRequest<AdminSubscription>(subscriptionPath(tenantId));
}

export function configureTenantSubscription(tenantId: string, config: SubscriptionConfigure) {
  return adminTenantRequest<AdminSubscription>(subscriptionPath(tenantId), {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

export function suspendTenantSubscription(tenantId: string) {
  return adminTenantRequest<AdminSubscription>(`${subscriptionPath(tenantId)}/suspend`, { method: "POST" });
}

export function reactivateTenantSubscription(tenantId: string) {
  return adminTenantRequest<AdminSubscription>(`${subscriptionPath(tenantId)}/reactivate`, { method: "POST" });
}

// ------------------------------------------------------------------ valores

/** Centavos → "R$ 1.490,00". */
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "1.490,50" / "1490.5" / "1490" → 149050. Vazio ou inválido → null. */
export function parseReais(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes(",") ? trimmed.replace(/\./g, "").replace(",", ".") : trimmed;
  const reais = Number(normalized);
  if (!Number.isFinite(reais) || reais < 0) return null;
  return Math.round(reais * 100);
}

/** 149050 → "1490,50" para preencher um campo de texto. */
export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}
