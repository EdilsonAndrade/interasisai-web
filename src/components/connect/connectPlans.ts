// ============================================================================
// Planos da página de vendas do InterasisAI Connect (EDI-145).
// Valores provisórios (em validação de preço). Quando o EDI-144 existir, estes
// dados passam a vir de GET /api/v1/public/plans — nomes e itens ficam no i18n
// só até lá. Cada card é o mesmo bloco, só mudam os dados abaixo e os textos.
// ============================================================================

export const CONNECT_WHATSAPP_NUMBER = "5511977456057";

export type ConnectPlanId = "essential" | "professional" | "active";

export type ConnectPlan = {
  id: ConnectPlanId;
  monthlyPriceCents: number;
  setupFeeCents: number;
  monthlyConversationLimit: number;
  /** Prazo de entrega da implantação, em dias úteis. */
  deliveryBusinessDays: number;
  /** Teste da mensalidade (o que acabar primeiro); null = sem teste. */
  trial: { days: number; conversations: number } | null;
  featured: boolean;
};

export const CONNECT_PLANS: ConnectPlan[] = [
  {
    id: "essential",
    monthlyPriceCents: 39700,
    setupFeeCents: 90000,
    monthlyConversationLimit: 300,
    deliveryBusinessDays: 1,
    trial: { days: 14, conversations: 100 },
    featured: false,
  },
  {
    id: "professional",
    monthlyPriceCents: 69700,
    setupFeeCents: 190000,
    monthlyConversationLimit: 500,
    deliveryBusinessDays: 2,
    trial: null,
    featured: true,
  },
  {
    id: "active",
    monthlyPriceCents: 149000,
    setupFeeCents: 390000,
    monthlyConversationLimit: 1500,
    deliveryBusinessDays: 5,
    trial: null,
    featured: false,
  },
];

/** Integração sob medida: não é card, só uma linha abaixo dos planos ("a partir de"). */
export const CONNECT_CUSTOM_OFFER = {
  monthlyPriceCents: 290000,
  projectFromCents: 800000,
};

export type ConnectNeed = "answers" | "schedule" | "activeSchedule" | "integration";

export type PlanRecommendation = {
  planId: ConnectPlanId | "custom";
  reason:
    | "essential"
    | "professionalSchedule"
    | "professionalVolume"
    | "activeSchedule"
    | "activeVolume"
    | "customIntegration"
    | "customVolume";
};

function limitOf(id: ConnectPlanId): number {
  return CONNECT_PLANS.find((plan) => plan.id === id)?.monthlyConversationLimit ?? Infinity;
}

/** Recomenda pelo que a IA precisa fazer e pelo volume; integração completa ou volume acima do maior plano → sob medida. */
export function recommendPlan(conversationsPerMonth: number, need: ConnectNeed): PlanRecommendation {
  if (need === "integration") return { planId: "custom", reason: "customIntegration" };
  if (conversationsPerMonth > limitOf("active")) return { planId: "custom", reason: "customVolume" };
  if (need === "activeSchedule") return { planId: "active", reason: "activeSchedule" };
  if (conversationsPerMonth > limitOf("professional")) return { planId: "active", reason: "activeVolume" };
  if (need === "schedule") return { planId: "professional", reason: "professionalSchedule" };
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

export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${CONNECT_WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
