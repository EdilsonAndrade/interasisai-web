import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TenantSubscriptionCard } from "./TenantSubscriptionCard";
import * as billing from "@/services/billing";

jest.mock("@/services/billing", () => ({
  ...jest.requireActual("@/services/billing"),
  listPlans: jest.fn(),
  getTenantSubscription: jest.fn(),
  configureTenantSubscription: jest.fn(),
  suspendTenantSubscription: jest.fn(),
  reactivateTenantSubscription: jest.fn(),
}));

const services = billing as jest.Mocked<typeof billing>;

const plan: billing.Plan = {
  id: "p1",
  name: "Essencial",
  description: "",
  monthly_price_cents: 69700,
  setup_fee_cents: 190000,
  monthly_conversation_limit: 500,
  features: [],
  active: true,
  sort_order: 1,
};

const subscription: billing.AdminSubscription = {
  tenant_id: "clinica",
  plan,
  status: "trialing",
  ai_enabled: true,
  trial_ends_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
  trial_conversation_limit: 50,
  trial_conversations_used: 3,
  conversations_this_month: 3,
  monthly_price_cents: 69700,
  setup_fee_cents: 190000,
  custom_monthly_price_cents: null,
  custom_setup_fee_cents: null,
  setup_fee_waived: false,
  setup_fee_paid: false,
  current_period_end: null,
  grace_until: null,
  cancel_at_period_end: false,
  asaas_subscription_id: null,
};

describe("TenantSubscriptionCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    services.listPlans.mockResolvedValue({ ok: true, data: [plan] });
  });

  it("starts the free trial for a tenant without subscription", async () => {
    services.getTenantSubscription.mockResolvedValue({ ok: false, status: 404, message: "Assinatura não configurada." });
    services.configureTenantSubscription.mockResolvedValue({ ok: true, data: subscription });

    render(<TenantSubscriptionCard tenantId="clinica" />);
    fireEvent.click(await screen.findByRole("button", { name: "Iniciar teste grátis" }));

    await waitFor(() =>
      expect(services.configureTenantSubscription).toHaveBeenCalledWith("clinica", {
        plan_id: "p1",
        trial_days: 14,
        trial_conversation_limit: null,
        custom_monthly_price_cents: null,
        custom_setup_fee_cents: null,
        setup_fee_waived: false,
      }),
    );
    expect(await screen.findByText("Em teste grátis")).toBeInTheDocument();
  });

  it("keeps the trial untouched when only the price changes", async () => {
    services.getTenantSubscription.mockResolvedValue({ ok: true, data: subscription });
    services.configureTenantSubscription.mockResolvedValue({ ok: true, data: subscription });

    render(<TenantSubscriptionCard tenantId="clinica" />);
    fireEvent.change(await screen.findByLabelText("Mensalidade sob medida (R$)"), { target: { value: "590" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar assinatura" }));

    await waitFor(() =>
      expect(services.configureTenantSubscription).toHaveBeenCalledWith(
        "clinica",
        expect.objectContaining({ trial_days: null, custom_monthly_price_cents: 59000 }),
      ),
    );
  });

  it("suspends the AI", async () => {
    services.getTenantSubscription.mockResolvedValue({ ok: true, data: subscription });
    services.suspendTenantSubscription.mockResolvedValue({
      ok: true,
      data: { ...subscription, status: "suspended", ai_enabled: false },
    });

    render(<TenantSubscriptionCard tenantId="clinica" />);
    fireEvent.click(await screen.findByRole("button", { name: "Suspender IA" }));

    expect(await screen.findByText("Bloqueada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reativar" })).toBeInTheDocument();
  });
});
