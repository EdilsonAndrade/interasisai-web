import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PortalSubscriptionPanel } from "./PortalSubscriptionPanel";
import * as clientPortal from "@/services/clientPortal";

jest.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
  useFormatter: () => ({
    number: (value: number) => `R$ ${value}`,
    dateTime: (value: Date) => value.toISOString().slice(0, 10),
  }),
}));

jest.mock("@/services/clientPortal");

const services = clientPortal as jest.Mocked<typeof clientPortal>;

function fill(values: Record<string, string>) {
  for (const [field, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(`portal.subscription.checkout.${field}`), { target: { value } });
  }
}

const plan: clientPortal.ClientPlan = {
  id: "essencial",
  name: "Essencial",
  monthly_price_cents: 69700,
  setup_fee_cents: 190000,
  monthly_conversation_limit: 500,
};

const trial: clientPortal.ClientSubscription = {
  plan,
  status: "trialing",
  ai_enabled: true,
  trial_days_left: 10,
  trial_conversations_left: 40,
  conversations_this_month: 10,
  current_period_end: null,
  grace_until: null,
  cancel_at_period_end: false,
  setup_fee_due: true,
  billing: null,
};

describe("PortalSubscriptionPanel", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    services.getClientPlans.mockResolvedValue({ ok: true, status: 200, data: [plan] });
  });

  it("asks the client to talk to us when there is no subscription", async () => {
    services.getClientSubscription.mockResolvedValue({ ok: false, status: 404, detail: "Assinatura não configurada." });

    render(<PortalSubscriptionPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.subscription.missing")).toBeInTheDocument();
  });

  it("validates the CPF/CNPJ before opening the checkout", async () => {
    services.getClientSubscription.mockResolvedValue({ ok: true, status: 200, data: trial });

    render(<PortalSubscriptionPanel onSessionExpired={jest.fn()} />);

    fireEvent.change(await screen.findByLabelText("portal.subscription.checkout.name"), { target: { value: "Clínica" } });
    fireEvent.change(screen.getByLabelText("portal.subscription.checkout.document"), { target: { value: "123" } });
    fireEvent.change(screen.getByLabelText("portal.subscription.checkout.email"), { target: { value: "a@b.com" } });
    fireEvent.click(screen.getByRole("button", { name: "portal.subscription.checkout.submit" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("portal.subscription.errors.document");
    expect(services.startSubscriptionCheckout).not.toHaveBeenCalled();
  });

  it("fills the address from the CEP and sends the billing data to the checkout", async () => {
    services.getClientSubscription.mockResolvedValue({ ok: true, status: 200, data: trial });
    services.lookupPostalCode.mockResolvedValue({ address: "Avenida Paulista", province: "Bela Vista", city: "São Paulo" });
    services.startSubscriptionCheckout.mockResolvedValue({ ok: false, status: 503, detail: null });

    render(<PortalSubscriptionPanel onSessionExpired={jest.fn()} />);

    await screen.findByLabelText("portal.subscription.checkout.name");
    fill({
      name: "Clínica",
      document: "12.345.678/0001-90",
      email: "a@b.com",
      phone: "(11) 97745-6057",
      postalCode: "01310-100",
      addressNumber: "1000",
    });
    fireEvent.blur(screen.getByLabelText("portal.subscription.checkout.postalCode"));
    await waitFor(() =>
      expect(screen.getByLabelText("portal.subscription.checkout.city")).toHaveValue("São Paulo"),
    );
    fireEvent.click(screen.getByRole("button", { name: "portal.subscription.checkout.submit" }));

    await waitFor(() =>
      expect(services.startSubscriptionCheckout).toHaveBeenCalledWith({
        plan_id: "essencial",
        billing_name: "Clínica",
        billing_cpf_cnpj: "12345678000190",
        billing_email: "a@b.com",
        billing_phone: "11977456057",
        billing_postal_code: "01310100",
        billing_address: "Avenida Paulista",
        billing_address_number: "1000",
        billing_complement: "",
        billing_province: "Bela Vista",
        billing_city: "São Paulo",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("portal.subscription.errors.gateway");
  });

  it("cancels an active subscription after confirmation", async () => {
    const active = {
      ...trial,
      status: "active" as const,
      trial_days_left: null,
      trial_conversations_left: null,
      setup_fee_due: false,
      current_period_end: "2027-01-10T00:00:00Z",
    };
    services.getClientSubscription
      .mockResolvedValueOnce({ ok: true, status: 200, data: active })
      .mockResolvedValue({ ok: true, status: 200, data: { ...active, cancel_at_period_end: true } });
    services.cancelClientSubscription.mockResolvedValue({ ok: true, status: 204, data: null });

    render(<PortalSubscriptionPanel onSessionExpired={jest.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "portal.subscription.cancel.button" }));
    fireEvent.click(screen.getByRole("button", { name: "portal.subscription.cancel.yes" }));

    expect(await screen.findByText("portal.subscription.notices.canceling")).toBeInTheDocument();
    expect(services.cancelClientSubscription).toHaveBeenCalledTimes(1);
  });

  it("expires the session on 401", async () => {
    const onSessionExpired = jest.fn();
    services.getClientSubscription.mockResolvedValue({ ok: false, status: 401, detail: null });

    render(<PortalSubscriptionPanel onSessionExpired={onSessionExpired} />);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});
