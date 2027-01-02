import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PortalOfficialWhatsAppPanel } from "./PortalOfficialWhatsAppPanel";
import * as clientPortal from "@/services/clientPortal";
import * as whatsappBilling from "@/services/whatsappBilling";
import * as embeddedSignup from "@/lib/metaEmbeddedSignup";

jest.mock("next-intl", () => ({
  useLocale: () => "pt-BR",
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
}));

jest.mock("@/services/clientPortal");
jest.mock("@/services/whatsappBilling");
jest.mock("@/lib/metaEmbeddedSignup");

const services = clientPortal as jest.Mocked<typeof clientPortal>;
const billingServices = whatsappBilling as jest.Mocked<typeof whatsappBilling>;
const signup = embeddedSignup as jest.Mocked<typeof embeddedSignup>;

const sdk = { init: jest.fn(), login: jest.fn() };

const notConnected: clientPortal.WhatsAppOfficialStatus = {
  provider: "evolution",
  status: "not_connected",
  display_phone_number: null,
  verified_name: null,
  quality_rating: null,
  connected_at: null,
  error_message: null,
};

const connected: clientPortal.WhatsAppOfficialStatus = {
  provider: "meta_cloud",
  status: "connected",
  display_phone_number: "+55 11 91234-5678",
  verified_name: "Clínica Demo",
  quality_rating: "GREEN",
  connected_at: "2026-10-25T12:00:00Z",
  error_message: null,
};

const billing = (payment_status: whatsappBilling.WhatsAppPaymentStatus): whatsappBilling.WhatsAppBillingResult => ({
  ok: true,
  data: {
    payment_status,
    account_name: "Clínica Demo",
    account_id: "000000000000000",
    billing_url: "https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=000000000000000",
    last_payment_failure_at: null,
  },
});

describe("PortalOfficialWhatsAppPanel", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    services.getWhatsAppOfficialConfig.mockResolvedValue({
      ok: true,
      status: 200,
      data: { app_id: "app-1", config_id: "cfg-1", graph_api_version: "v23.0" },
    });
    signup.loadFacebookSdk.mockResolvedValue(sdk);
    billingServices.getPortalWhatsAppBilling.mockResolvedValue(billing("configured"));
  });

  it("guides the client and connects through Meta with the chosen number type", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValueOnce({ ok: true, status: 200, data: notConnected });
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: connected });
    signup.runEmbeddedSignup.mockResolvedValue({ ok: true, code: "code-1", wabaId: "waba-1", phoneNumberId: "pn-1" });
    services.connectWhatsAppOfficial.mockResolvedValue({
      ok: true,
      status: 200,
      data: { status: "connected", display_phone_number: "+55 11 91234-5678", verified_name: "Clínica Demo" },
    });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.official.wizard.before.title")).toBeInTheDocument();
    const connectButton = screen.getByRole("button", { name: "portal.official.wizard.connect" });
    await waitFor(() => expect(connectButton).toBeEnabled());
    expect(signup.loadFacebookSdk).toHaveBeenCalledWith("app-1", "v23.0");

    fireEvent.click(screen.getByLabelText(/portal.official.wizard.type.cloud_api.label/));
    fireEvent.click(connectButton);

    expect(signup.runEmbeddedSignup).toHaveBeenCalledWith(sdk, "cfg-1", "cloud_api");
    await waitFor(() =>
      expect(services.connectWhatsAppOfficial).toHaveBeenCalledWith({
        code: "code-1",
        waba_id: "waba-1",
        phone_number_id: "pn-1",
        onboarding_type: "cloud_api",
      }),
    );
    expect(await screen.findByText("portal.official.connected.title")).toBeInTheDocument();
  });

  it("shows the coexistence guide only while the WhatsApp Business app option is selected", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: notConnected });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.official.wizard.coexistence.title")).toBeInTheDocument();
    expect(screen.getByText("portal.official.wizard.coexistence.steps.qr")).toBeInTheDocument();
    expect(screen.getByText("portal.official.wizard.coexistence.tips.page")).toBeInTheDocument();
    expect(screen.getByText("portal.official.wizard.coexistence.keepAlive")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/portal.official.wizard.type.cloud_api.label/));

    expect(screen.queryByText("portal.official.wizard.coexistence.title")).not.toBeInTheDocument();
  });

  it("points the connected client to Meta when the card is missing", async () => {
    billingServices.getPortalWhatsAppBilling.mockResolvedValue(billing("missing"));
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: connected });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.official.billing.missing.title")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /portal.official.billing.link/ });
    expect(link).toHaveAttribute("href", expect.stringContaining("asset_id=000000000000000"));
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("does not ask for a card that is already registered", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: connected });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.official.billing.configured.title")).toBeInTheDocument();
    expect(screen.queryByText("portal.official.billing.missing.title")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /portal.official.billing.link/ })).not.toBeInTheDocument();
  });

  it("explains when the Meta window is closed before finishing", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: notConnected });
    signup.runEmbeddedSignup.mockResolvedValue({ ok: false, reason: "cancelled" });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);
    const connectButton = await screen.findByRole("button", { name: "portal.official.wizard.connect" });
    await waitFor(() => expect(connectButton).toBeEnabled());
    fireEvent.click(connectButton);

    expect(await screen.findByText("portal.official.errors.cancelled")).toBeInTheDocument();
    expect(services.connectWhatsAppOfficial).not.toHaveBeenCalled();
  });

  it("shows the backend reason when the connection is refused", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: notConnected });
    signup.runEmbeddedSignup.mockResolvedValue({ ok: true, code: "c", wabaId: "w", phoneNumberId: "p" });
    services.connectWhatsAppOfficial.mockResolvedValue({
      ok: false,
      status: 409,
      detail: "Este número já está conectado em outra conta.",
    });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);
    const connectButton = await screen.findByRole("button", { name: "portal.official.wizard.connect" });
    await waitFor(() => expect(connectButton).toBeEnabled());
    fireEvent.click(connectButton);

    expect(await screen.findByText("portal.official.errors.conflict")).toBeInTheDocument();
    expect(screen.getByText("Este número já está conectado em outra conta.")).toBeInTheDocument();
  });

  it("sends a test message with digits only and disconnects after confirmation", async () => {
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: connected });
    services.sendWhatsAppOfficialTestMessage.mockResolvedValue({ ok: true, status: 202, data: {} });
    services.disconnectWhatsAppOfficial.mockResolvedValue({ ok: true, status: 204, data: null });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("portal.official.connected.title")).toBeInTheDocument();
    expect(signup.loadFacebookSdk).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("portal.official.test.label"), { target: { value: "+55 (11) 99999-8888" } });
    fireEvent.click(screen.getByRole("button", { name: "portal.official.test.submit" }));
    await waitFor(() => expect(services.sendWhatsAppOfficialTestMessage).toHaveBeenCalledWith("5511999998888"));
    expect(await screen.findByText("portal.official.test.sent")).toBeInTheDocument();

    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: true, status: 200, data: notConnected });
    fireEvent.click(screen.getByRole("button", { name: "portal.official.disconnect.button" }));
    fireEvent.click(screen.getByRole("button", { name: "portal.official.disconnect.confirm" }));

    await waitFor(() => expect(services.disconnectWhatsAppOfficial).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("portal.official.wizard.before.title")).toBeInTheDocument();
  });

  it("expires the session on 401", async () => {
    const onSessionExpired = jest.fn();
    services.getWhatsAppOfficialStatus.mockResolvedValue({ ok: false, status: 401, detail: null });

    render(<PortalOfficialWhatsAppPanel onSessionExpired={onSessionExpired} />);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});
