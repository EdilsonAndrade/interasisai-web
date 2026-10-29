import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TenantPortalSettingsCard } from "./TenantPortalSettingsCard";
import * as portalSettings from "@/services/portalSettings";

jest.mock("@/services/portalSettings");

const services = portalSettings as jest.Mocked<typeof portalSettings>;

describe("TenantPortalSettingsCard", () => {
  afterEach(() => jest.clearAllMocks());

  it("turns the QR Code connection on for the tenant", async () => {
    services.getPortalSettings.mockResolvedValue({ ok: true, data: { whatsapp_qr_enabled: false } });
    services.updatePortalSettings.mockResolvedValue({ ok: true, data: { whatsapp_qr_enabled: true } });

    render(<TenantPortalSettingsCard tenantId="clinica" />);
    const toggle = await screen.findByRole("checkbox", { name: /Liberar conexão por QR Code/ });
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);

    await waitFor(() => expect(toggle).toBeChecked());
    expect(services.updatePortalSettings).toHaveBeenCalledWith("clinica", { whatsapp_qr_enabled: true });
  });

  it("shows the backend error", async () => {
    services.getPortalSettings.mockResolvedValue({ ok: false, status: 404, message: "Tenant não encontrado." });

    render(<TenantPortalSettingsCard tenantId="sumiu" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Tenant não encontrado.");
  });
});
