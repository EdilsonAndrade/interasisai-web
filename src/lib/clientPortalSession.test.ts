import { isAllowedPortalRoute } from "./clientPortalSession";

describe("isAllowedPortalRoute — templates do WhatsApp (EDI-140)", () => {
  it("allows listing, creating and suggestions", () => {
    expect(isAllowedPortalRoute("GET", "client/whatsapp-official/templates")).toBe(true);
    expect(isAllowedPortalRoute("POST", "client/whatsapp-official/templates")).toBe(true);
    expect(isAllowedPortalRoute("GET", "client/whatsapp-official/template-suggestions")).toBe(true);
  });

  it("allows deleting only a valid template name", () => {
    expect(isAllowedPortalRoute("DELETE", "client/whatsapp-official/templates/confirmacao_consulta")).toBe(true);
    expect(isAllowedPortalRoute("DELETE", "client/whatsapp-official/templates/../subscription")).toBe(false);
    expect(isAllowedPortalRoute("DELETE", "client/whatsapp-official/templates/a/b")).toBe(false);
    expect(isAllowedPortalRoute("GET", "client/whatsapp-official/templates/confirmacao_consulta")).toBe(false);
  });

  it("keeps the existing exact routes", () => {
    expect(isAllowedPortalRoute("DELETE", "client/whatsapp-official")).toBe(true);
    expect(isAllowedPortalRoute("DELETE", "client/subscription")).toBe(false);
  });
});

describe("isAllowedPortalRoute — confirmação de agendamento (EDI-141)", () => {
  it("allows reading and saving the settings and listing the confirmations", () => {
    expect(isAllowedPortalRoute("GET", "client/appointment-confirmation/settings")).toBe(true);
    expect(isAllowedPortalRoute("PUT", "client/appointment-confirmation/settings")).toBe(true);
    expect(isAllowedPortalRoute("GET", "client/appointment-confirmations")).toBe(true);
  });

  it("does not open other methods", () => {
    expect(isAllowedPortalRoute("DELETE", "client/appointment-confirmation/settings")).toBe(false);
    expect(isAllowedPortalRoute("PUT", "client/appointment-confirmations")).toBe(false);
    expect(isAllowedPortalRoute("PUT", "client/results/settings")).toBe(false);
  });
});

describe("isAllowedPortalRoute — cartão da Meta (EDI-161)", () => {
  it("only allows reading the payment status", () => {
    expect(isAllowedPortalRoute("GET", "client/whatsapp-official/billing")).toBe(true);
    expect(isAllowedPortalRoute("POST", "client/whatsapp-official/billing")).toBe(false);
  });
});
