import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ClientPortal } from "./ClientPortal";
import * as clientPortal from "@/services/clientPortal";

jest.mock("next-intl", () => ({
  useLocale: () => "pt-BR",
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
}));

jest.mock("@/services/clientPortal");
jest.mock("@/lib/metaEmbeddedSignup", () => ({
  loadFacebookSdk: jest.fn(() => new Promise(() => {})),
  runEmbeddedSignup: jest.fn(),
}));

const services = clientPortal as jest.Mocked<typeof clientPortal>;

const user = {
  id: "u1",
  name: "Maria",
  email: "dono@clinica.com",
  tenant_id: "clinica",
  tenant_name: "Clínica Demo",
  must_change_password: false,
  whatsapp_qr_enabled: true,
};

describe("ClientPortal", () => {
  beforeEach(() => {
    services.getWhatsAppQrStatus.mockResolvedValue({
      ok: true,
      status: 200,
      data: { instance_name: "clinica", state: "close", phone_number: null, profile_name: null },
    });
    services.getWhatsAppOfficialStatus.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        provider: "evolution",
        status: "not_connected",
        display_phone_number: null,
        verified_name: null,
        quality_rating: null,
        connected_at: null,
        error_message: null,
      },
    });
    services.getWhatsAppOfficialConfig.mockResolvedValue({
      ok: true,
      status: 200,
      data: { app_id: "app", config_id: "cfg", graph_api_version: "v23.0" },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the login form when there is no session", async () => {
    services.getClientMe.mockResolvedValue({ ok: false, status: 401, detail: null });

    render(<ClientPortal />);

    expect(await screen.findByRole("heading", { name: "portal.login.heading" })).toBeInTheDocument();
  });

  it("maps login errors to translated messages", async () => {
    services.getClientMe.mockResolvedValue({ ok: false, status: 401, detail: null });
    services.loginClient.mockResolvedValue({ ok: false, status: 423, detail: "Muitas tentativas." });

    render(<ClientPortal />);
    fireEvent.change(await screen.findByLabelText("portal.login.email"), { target: { value: "dono@clinica.com" } });
    fireEvent.change(screen.getByLabelText("portal.login.password"), { target: { value: "errada" } });
    fireEvent.click(screen.getByRole("button", { name: "portal.login.submit" }));

    expect(await screen.findByText("portal.errors.locked")).toBeInTheDocument();
  });

  it("forces the temporary password change before showing the menu", async () => {
    services.getClientMe.mockResolvedValue({ ok: true, status: 200, data: { ...user, must_change_password: true } });

    render(<ClientPortal />);

    expect(await screen.findByRole("heading", { name: "portal.changePassword.heading" })).toBeInTheDocument();
    expect(screen.queryByText("portal.whatsapp.menu")).not.toBeInTheDocument();
  });

  it("shows the WhatsApp menu with the QR and the official WhatsApp panels", async () => {
    services.getClientMe.mockResolvedValue({ ok: true, status: 200, data: user });

    render(<ClientPortal />);

    expect(await screen.findByText("portal.whatsapp.menu")).toBeInTheDocument();
    expect(screen.getByText("portal.official.title")).toBeInTheDocument();
    expect(await screen.findByText("portal.whatsapp.state.close")).toBeInTheDocument();
  });

  it("hides the QR panel when the QR connection is disabled", async () => {
    services.getClientMe.mockResolvedValue({ ok: true, status: 200, data: { ...user, whatsapp_qr_enabled: false } });

    render(<ClientPortal />);

    expect(await screen.findByText("portal.official.title")).toBeInTheDocument();
    expect(screen.queryByText("portal.whatsapp.state.close")).not.toBeInTheDocument();
    expect(services.getWhatsAppQrStatus).not.toHaveBeenCalled();
  });

  it("generates the QR code and polls until the number is connected", async () => {
    jest.useFakeTimers();
    services.getClientMe.mockResolvedValue({ ok: true, status: 200, data: user });
    services.connectWhatsAppQr.mockResolvedValue({
      ok: true,
      status: 200,
      data: { instance_name: "clinica", state: "connecting", qrcode_base64: "data:image/png;base64,QR1" },
    });
    services.getWhatsAppQrCode.mockResolvedValue({
      ok: true,
      status: 200,
      data: { instance_name: "clinica", state: "open", qrcode_base64: null },
    });

    render(<ClientPortal />);
    fireEvent.click(await screen.findByRole("button", { name: "portal.whatsapp.connectButton" }));

    expect(await screen.findByAltText("portal.whatsapp.qrAlt")).toHaveAttribute(
      "src",
      "data:image/png;base64,QR1",
    );

    services.getWhatsAppQrStatus.mockResolvedValue({
      ok: true,
      status: 200,
      data: { instance_name: "clinica", state: "open", phone_number: "5511999998888", profile_name: "Clínica" },
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    await waitFor(() => expect(screen.getByText("portal.whatsapp.connectedTitle")).toBeInTheDocument());
    expect(services.getWhatsAppQrCode).toHaveBeenCalledTimes(1);
  });

  it("returns to the login screen when the session is revoked", async () => {
    services.getClientMe.mockResolvedValue({ ok: true, status: 200, data: user });
    services.getWhatsAppQrStatus.mockResolvedValue({ ok: false, status: 401, detail: null });

    render(<ClientPortal />);

    expect(await screen.findByText("portal.errors.sessionExpired")).toBeInTheDocument();
  });
});
