import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { WhatsAppTemplatesManager } from "./WhatsAppTemplatesManager";
import {
  normalizeTemplateName,
  templateVariables,
  type TemplatesApi,
  type TemplateSuggestion,
  type WhatsAppTemplate,
} from "@/services/whatsappTemplates";

jest.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
}));

const approved: WhatsAppTemplate = {
  name: "lembrete_consulta",
  language: "pt_BR",
  category: "UTILITY",
  status: "APPROVED",
  body: "Olá, {{1}}! Sua consulta é {{2}}.",
  examples: ["Maria", "amanhã"],
  buttons: [{ type: "QUICK_REPLY", text: "Confirmar" }],
  rejected_reason: null,
  updated_at: null,
};

const rejected: WhatsAppTemplate = {
  ...approved,
  name: "promo",
  category: "MARKETING",
  status: "REJECTED",
  buttons: [],
  rejected_reason: "INVALID_FORMAT",
};

const suggestion: TemplateSuggestion = {
  key: "appointment_confirmation",
  title: "Confirmação de consulta",
  name: "confirmacao_consulta",
  language: "pt_BR",
  category: "UTILITY",
  body: "Olá, {{1}}! Sua consulta com {{2}} está marcada.",
  examples: ["Maria", "Dra. Ana"],
  buttons: [
    { type: "QUICK_REPLY", text: "Confirmar" },
    { type: "QUICK_REPLY", text: "Cancelar" },
  ],
};

function makeApi(overrides: Partial<TemplatesApi> = {}): jest.Mocked<TemplatesApi> {
  return {
    list: jest.fn().mockResolvedValue({ ok: true, data: { templates: [approved, rejected], synced: true } }),
    create: jest.fn(),
    remove: jest.fn().mockResolvedValue({ ok: true, data: null }),
    suggestions: jest.fn().mockResolvedValue({ ok: true, data: [suggestion] }),
    ...overrides,
  } as jest.Mocked<TemplatesApi>;
}

describe("WhatsAppTemplatesManager", () => {
  it("lists templates with status and rejection reason", async () => {
    render(<WhatsAppTemplatesManager api={makeApi()} />);
    const item = await screen.findByText("lembrete_consulta");
    expect(item.closest("li")).toHaveTextContent("portal.templates.status.APPROVED");
    const promo = screen.getByText("promo").closest("li") as HTMLElement;
    expect(promo).toHaveTextContent("portal.templates.status.REJECTED");
    expect(promo).toHaveTextContent("INVALID_FORMAT");
  });

  it("warns when the list came from the local cache", async () => {
    const api = makeApi({ list: jest.fn().mockResolvedValue({ ok: true, data: { templates: [], synced: false } }) });
    render(<WhatsAppTemplatesManager api={api} />);
    expect(await screen.findByText("portal.templates.notSynced")).toBeInTheDocument();
    expect(screen.getByText("portal.templates.empty")).toBeInTheDocument();
  });

  it("shows the not connected message on 404", async () => {
    const api = makeApi({ list: jest.fn().mockResolvedValue({ ok: false, status: 404, detail: null }) });
    render(<WhatsAppTemplatesManager api={api} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("portal.templates.errors.notConnected");
  });

  it("creates a template from a suggestion with examples and buttons", async () => {
    const api = makeApi();
    api.create.mockResolvedValue({ ok: true, data: { ...approved, name: "confirmacao_consulta", status: "PENDING" } });
    render(<WhatsAppTemplatesManager api={api} />);
    await screen.findByText("lembrete_consulta");

    fireEvent.click(screen.getByRole("button", { name: /portal.templates.new/ }));
    fireEvent.change(screen.getByLabelText(/^portal\.templates\.form\.suggestion/), {
      target: { value: "appointment_confirmation" },
    });
    expect(screen.getByLabelText("portal.templates.form.example {{2}}")).toHaveValue("Dra. Ana");

    fireEvent.click(screen.getByRole("button", { name: "portal.templates.form.submit" }));
    await waitFor(() => expect(api.create).toHaveBeenCalled());
    expect(api.create).toHaveBeenCalledWith({
      name: "confirmacao_consulta",
      language: "pt_BR",
      category: "UTILITY",
      body: suggestion.body,
      examples: ["Maria", "Dra. Ana"],
      buttons: suggestion.buttons,
    });
    const created = (await screen.findByText("confirmacao_consulta")).closest("li") as HTMLElement;
    expect(created).toHaveTextContent("portal.templates.status.PENDING");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("blocks submit without an example and shows Meta's refusal", async () => {
    const api = makeApi();
    api.create.mockResolvedValue({ ok: false, status: 422, detail: "A Meta recusou: texto inválido" });
    render(<WhatsAppTemplatesManager api={api} />);
    await screen.findByText("lembrete_consulta");

    fireEvent.click(screen.getByRole("button", { name: /portal.templates.new/ }));
    const form = screen.getByRole("form");
    fireEvent.change(within(form).getByLabelText(/^portal\.templates\.form\.name/), { target: { value: "Aviso Geral" } });
    expect(within(form).getByLabelText(/^portal\.templates\.form\.name/)).toHaveValue("aviso_geral");
    fireEvent.change(within(form).getByLabelText(/^portal\.templates\.form\.body/), { target: { value: "Oi {{1}}, tudo certo?" } });
    fireEvent.click(within(form).getByRole("button", { name: "portal.templates.form.submit" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("portal.templates.form.missingExamples");
    expect(api.create).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText("portal.templates.form.example {{1}}"), { target: { value: "Ana" } });
    fireEvent.click(within(form).getByRole("button", { name: "portal.templates.form.submit" }));
    await waitFor(() => expect(within(form).getByRole("alert")).toHaveTextContent("A Meta recusou: texto inválido"));
  });

  it("deletes after confirmation", async () => {
    const api = makeApi();
    render(<WhatsAppTemplatesManager api={api} />);
    await screen.findByText("promo");
    fireEvent.click(screen.getByRole("button", { name: "portal.templates.delete promo" }));
    const promo = screen.getByText("promo").closest("li") as HTMLElement;
    fireEvent.click(within(promo).getByRole("button", { name: "portal.templates.delete" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("promo"));
    await waitFor(() => expect(screen.queryByText("promo")).not.toBeInTheDocument());
  });

  it("expires the portal session on 401", async () => {
    const onSessionExpired = jest.fn();
    const api = makeApi({ list: jest.fn().mockResolvedValue({ ok: false, status: 401, detail: null }) });
    render(<WhatsAppTemplatesManager api={api} onSessionExpired={onSessionExpired} />);
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});

describe("template helpers", () => {
  it("finds variables and normalizes names", () => {
    expect(templateVariables("Oi {{2}} e {{1}}, {{ 1 }}")).toEqual([1, 2]);
    expect(normalizeTemplateName("Confirmação Consulta")).toBe("confirmacao_consulta");
  });
});
