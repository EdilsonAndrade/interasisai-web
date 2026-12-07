// ============================================================================
// Planos da página de vendas do InterasisAI Connect (EDI-145).
// Valores provisórios (em validação de preço). Quando o EDI-144 existir, estes
// dados passam a vir de GET /api/v1/public/plans — nomes e itens ficam no i18n
// só até lá.
// ============================================================================

export const CONNECT_WHATSAPP_NUMBER = "5511977456057";

export type ConnectPlanId = "essential" | "professional" | "custom";

export type ConnectPlan = {
  id: ConnectPlanId;
  monthlyPriceCents: number;
  setupFeeCents: number;
  /** null = definido em projeto (Sob medida). */
  monthlyConversationLimit: number | null;
  /** Preço "a partir de" e botão de proposta em vez de assinatura. */
  custom: boolean;
  featured: boolean;
};

export const CONNECT_PLANS: ConnectPlan[] = [
  {
    id: "essential",
    monthlyPriceCents: 69700,
    setupFeeCents: 190000,
    monthlyConversationLimit: 500,
    custom: false,
    featured: false,
  },
  {
    id: "professional",
    monthlyPriceCents: 149000,
    setupFeeCents: 390000,
    monthlyConversationLimit: 1500,
    custom: false,
    featured: true,
  },
  {
    id: "custom",
    monthlyPriceCents: 290000,
    setupFeeCents: 800000,
    monthlyConversationLimit: null,
    custom: true,
    featured: false,
  },
];

export type IntegrationNeed = "none" | "crm" | "full";

export type PlanRecommendation = {
  planId: ConnectPlanId;
  reason: "essential" | "professionalCrm" | "professionalVolume" | "customFull" | "customVolume";
};

function limitOf(id: ConnectPlanId): number {
  return CONNECT_PLANS.find((plan) => plan.id === id)?.monthlyConversationLimit ?? Infinity;
}

/** Mesma regra da calculadora original: integração completa ou volume acima do Profissional → Sob medida. */
export function recommendPlan(conversationsPerMonth: number, integration: IntegrationNeed): PlanRecommendation {
  if (integration === "full") return { planId: "custom", reason: "customFull" };
  if (conversationsPerMonth > limitOf("professional")) return { planId: "custom", reason: "customVolume" };
  if (integration === "crm") return { planId: "professional", reason: "professionalCrm" };
  if (conversationsPerMonth > limitOf("essential")) return { planId: "professional", reason: "professionalVolume" };
  return { planId: "essential", reason: "essential" };
}

export function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function whatsappLink(message: string): string {
  return `https://wa.me/${CONNECT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
