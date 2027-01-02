import { act, render, screen, waitFor } from "@testing-library/react";
import { TenantWhatsAppBillingCard } from "./TenantWhatsAppBillingCard";
import { getTenantWhatsAppBilling, type WhatsAppBilling } from "@/services/whatsappBilling";

jest.mock("@/services/whatsappBilling");

const getBilling = jest.mocked(getTenantWhatsAppBilling);

const billing = (changes: Partial<WhatsAppBilling> = {}) => ({
  ok: true as const,
  data: {
    payment_status: "configured" as const,
    account_name: "Clínica Exemplo",
    account_id: "000000000000000",
    billing_url: "https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=000000000000000",
    last_payment_failure_at: null,
    ...changes,
  },
});

describe("TenantWhatsAppBillingCard", () => {
  beforeEach(() => jest.resetAllMocks());

  it.each([
    ["configured", "Cartão cadastrado"],
    ["missing", "Falta cadastrar o cartão"],
    ["unknown", "Não foi possível verificar o cartão"],
  ] as const)("shows the %s status with the account", async (status, text) => {
    getBilling.mockResolvedValue(billing({ payment_status: status }));

    render(<TenantWhatsAppBillingCard tenantId="clinica" />);

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByText("Clínica Exemplo")).toBeInTheDocument();
    expect(screen.getByText(/000000000000000/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the date of an open payment refusal", async () => {
    getBilling.mockResolvedValue(billing({ last_payment_failure_at: "2027-01-15T12:00:00Z" }));

    render(<TenantWhatsAppBillingCard tenantId="clinica" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/15 de jan\. de 2027/);
  });

  it("hides the card when there is no official WhatsApp", async () => {
    getBilling.mockResolvedValue({ ok: false, status: 404, message: "Nenhum WhatsApp Oficial conectado." });

    const { container } = render(<TenantWhatsAppBillingCard tenantId="clinica" />);

    await waitFor(() => expect(getBilling).toHaveBeenCalled());
    await act(async () => {});
    expect(container).toBeEmptyDOMElement();
  });

  it("loads again when the tenant changes", async () => {
    getBilling.mockResolvedValueOnce(billing({ account_name: "Clínica A" }));
    getBilling.mockResolvedValueOnce(billing({ account_name: "Clínica B" }));

    const { rerender } = render(<TenantWhatsAppBillingCard key="a" tenantId="a" />);
    await screen.findByText("Clínica A");
    rerender(<TenantWhatsAppBillingCard key="b" tenantId="b" />);

    expect(await screen.findByText("Clínica B")).toBeInTheDocument();
    expect(screen.queryByText("Clínica A")).not.toBeInTheDocument();
    expect(getBilling).toHaveBeenLastCalledWith("b");
  });
});
