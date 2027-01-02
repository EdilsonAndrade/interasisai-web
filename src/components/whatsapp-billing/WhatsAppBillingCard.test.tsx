import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WhatsAppBillingCard } from "./WhatsAppBillingCard";
import { getPortalWhatsAppBilling, type WhatsAppBilling } from "@/services/whatsappBilling";

let locale = "pt-BR";
jest.mock("next-intl", () => ({
  useLocale: () => locale,
  useTranslations: () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(" ")}` : key,
}));
jest.mock("@/services/whatsappBilling");

const getBilling = jest.mocked(getPortalWhatsAppBilling);
const DIRECT_URL = "https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=000000000000000";

const billing = (changes: Partial<WhatsAppBilling> = {}) => ({
  ok: true as const,
  data: {
    payment_status: "configured" as const,
    account_name: "Clínica Exemplo",
    account_id: "000000000000000",
    billing_url: DIRECT_URL,
    last_payment_failure_at: null,
    ...changes,
  },
});

describe("WhatsAppBillingCard", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    locale = "pt-BR";
  });

  it("shows the card as registered without asking for anything", async () => {
    getBilling.mockResolvedValue(billing());

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("configured.title")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each(["missing", "unknown"] as const)("links to the account on Meta when the status is %s", async (status) => {
    getBilling.mockResolvedValue(billing({ payment_status: status }));

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);

    expect(await screen.findByText(`${status}.title`)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "link" });
    expect(link).toHaveAttribute("href", DIRECT_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("shows which account to look for and copies its id", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    getBilling.mockResolvedValue(billing({ payment_status: "missing" }));

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("name Clínica Exemplo")).toBeInTheDocument();
    expect(screen.getByText("id 000000000000000")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "copy" }));
    expect(await screen.findByRole("button", { name: "copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("000000000000000");
  });

  it("offers the guide only when there is something to do", async () => {
    getBilling.mockResolvedValueOnce(billing({ payment_status: "unknown" }));
    getBilling.mockResolvedValueOnce(billing());

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);
    expect(await screen.findByText("title")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "recheck" }));

    expect(await screen.findByText("configured.title")).toBeInTheDocument();
    expect(screen.queryByText("title")).not.toBeInTheDocument();
  });

  it("never links outside Meta", async () => {
    getBilling.mockResolvedValue(
      billing({ payment_status: "missing", billing_url: "https://business.facebook.com.evil.test/" }),
    );

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);

    expect(await screen.findByRole("link", { name: "link" })).toHaveAttribute(
      "href",
      "https://business.facebook.com/billing_hub/payment_settings",
    );
  });

  it.each([0, 404, 500])("says it could not check when the API fails with %s", async (status) => {
    getBilling.mockResolvedValue({ ok: false, status, message: "erro" });
    const onSessionExpired = jest.fn();

    render(<WhatsAppBillingCard onSessionExpired={onSessionExpired} />);

    expect(await screen.findByText("unknown.title")).toBeInTheDocument();
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("ends the session on 401", async () => {
    getBilling.mockResolvedValue({ ok: false, status: 401, message: "erro" });
    const onSessionExpired = jest.fn();

    render(<WhatsAppBillingCard onSessionExpired={onSessionExpired} />);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledTimes(1));
  });

  it("checks again when the window regains focus", async () => {
    getBilling.mockResolvedValueOnce(billing({ payment_status: "missing" }));
    getBilling.mockResolvedValueOnce(billing());

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);
    await screen.findByText("missing.title");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    expect(await screen.findByText("configured.title")).toBeInTheDocument();
  });

  it("checks again with the button", async () => {
    getBilling.mockResolvedValueOnce(billing({ payment_status: "unknown" }));
    getBilling.mockResolvedValueOnce(billing());

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "recheck" }));

    expect(await screen.findByText("configured.title")).toBeInTheDocument();
  });

  it.each([
    ["pt-BR", /15 de jan\. de 2027/],
    ["en", /Jan 15, 2027/],
    ["es", /15 ene 2027/],
  ])("warns about a payment refusal with the date in %s, even with a card", async (language, date) => {
    locale = language;
    getBilling.mockResolvedValue(billing({ last_payment_failure_at: "2027-01-15T12:00:00Z" }));

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(date);
    expect(screen.getByText("configured.title")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "link" })).toBeInTheDocument();
  });

  it("keeps the refusal warning when a later check fails", async () => {
    getBilling.mockResolvedValueOnce(billing({ last_payment_failure_at: "2027-01-15T12:00:00Z" }));
    getBilling.mockResolvedValueOnce({ ok: false, status: 500, message: "erro" });

    render(<WhatsAppBillingCard onSessionExpired={jest.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "recheck" }));

    expect(await screen.findByText("unknown.title")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
