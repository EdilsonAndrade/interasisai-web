import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppointmentConfirmationManager } from "./AppointmentConfirmationManager";
import type {
  AppointmentConfirmationApi,
  ConfirmationItem,
  ConfirmationSettings,
} from "@/services/appointmentConfirmation";
import { splitOffset, toMinutes } from "@/services/appointmentConfirmation";
import type { TemplatesApi, WhatsAppTemplate } from "@/services/whatsappTemplates";

jest.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
  useLocale: () => "pt-BR",
}));

const T = "portal.appointmentConfirmation";

const settings: ConfirmationSettings = {
  enabled: false,
  reminders: [{ offset_minutes: 1440, template_name: null, template_variables: [] }],
  no_response_followup_minutes: 240,
  no_response_deadline_minutes: 180,
  no_response_action: "notify",
  quiet_hours: { start: "21:00", end: "08:00" },
  pre_appointment_instructions: null,
  timezone: "America/Sao_Paulo",
  release_template_name: null,
  release_template_variables: [],
};

const approved: WhatsAppTemplate = {
  name: "confirmacao_consulta",
  language: "pt_BR",
  category: "UTILITY",
  status: "APPROVED",
  body: "Olá, {{1}}! Sua consulta com {{2}} está marcada para {{3}}.",
  examples: ["Maria", "Dra. Ana", "12/01 às 14h"],
  buttons: [{ type: "QUICK_REPLY", text: "Confirmar" }],
  rejected_reason: null,
  updated_at: null,
};

const item: ConfirmationItem = {
  appointment_id: 1,
  source: "google_calendar",
  patient_name: "Maria Silva",
  patient_phone: "5511988887777",
  starts_at: "2026-12-22T14:00:00-03:00",
  professional: null,
  status: "confirmed",
  last_message_at: null,
};

function makeApi(overrides: Partial<AppointmentConfirmationApi> = {}): jest.Mocked<AppointmentConfirmationApi> {
  return {
    getSettings: jest.fn().mockResolvedValue({ ok: true, data: settings }),
    saveSettings: jest.fn().mockImplementation(async (body: ConfirmationSettings) => ({ ok: true, data: body })),
    list: jest.fn().mockResolvedValue({ ok: true, data: [item] }),
    ...overrides,
  } as jest.Mocked<AppointmentConfirmationApi>;
}

function makeTemplatesApi(): TemplatesApi {
  return {
    list: jest.fn().mockResolvedValue({ ok: true, data: { templates: [approved], synced: true } }),
    create: jest.fn(),
    remove: jest.fn(),
    suggestions: jest.fn(),
  };
}

describe("AppointmentConfirmationManager", () => {
  it("loads the settings and the confirmations list", async () => {
    const api = makeApi();
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    expect(await screen.findByText(`${T}.enabled`)).toBeInTheDocument();
    expect(await screen.findByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getAllByText(`${T}.statuses.confirmed`).length).toBeGreaterThan(0);
    expect(screen.getByText(`${T}.sources.google_calendar`)).toBeInTheDocument();
    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String), to: expect.any(String) }));
  });

  it("saves reminders with template variables and the no-response action", async () => {
    const api = makeApi();
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    await screen.findByText(`${T}.enabled`);
    fireEvent.click(screen.getByLabelText(`${T}.enabled`));
    await screen.findByRole("option", { name: "confirmacao_consulta (pt_BR)" });
    fireEvent.change(screen.getByLabelText(`${T}.reminders.template`), { target: { value: "confirmacao_consulta" } });
    expect(screen.getByLabelText("{{3}}")).toHaveValue("data_hora");
    fireEvent.click(screen.getByLabelText(new RegExp(`${T}.noResponse.actions.release_slot.label`)));
    fireEvent.change(screen.getByLabelText(`${T}.instructions.title`), { target: { value: "Jejum de 8h" } });
    fireEvent.click(screen.getByRole("button", { name: `${T}.save` }));

    await waitFor(() => expect(api.saveSettings).toHaveBeenCalled());
    expect(api.saveSettings.mock.calls[0][0]).toEqual({
      ...settings,
      enabled: true,
      no_response_action: "release_slot",
      pre_appointment_instructions: "Jejum de 8h",
      reminders: [
        { offset_minutes: 1440, template_name: "confirmacao_consulta", template_variables: ["nome", "empresa", "data_hora"] },
      ],
    });
    expect(await screen.findByText(`${T}.saved`)).toBeInTheDocument();
  });

  it("blocks invalid values before calling the backend", async () => {
    const api = makeApi();
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    await screen.findByText(`${T}.enabled`);
    fireEvent.click(screen.getByRole("button", { name: `${T}.reminders.add` }));
    const offsets = screen.getAllByRole("spinbutton");
    fireEvent.change(offsets[1], { target: { value: "24" } });
    fireEvent.click(screen.getByRole("button", { name: `${T}.save` }));
    expect(await screen.findByText(`${T}.validation.duplicate`)).toBeInTheDocument();
    expect(api.saveSettings).not.toHaveBeenCalled();
  });

  it("requires a 2h deadline to release the slot", async () => {
    const api = makeApi();
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    await screen.findByText(`${T}.enabled`);
    fireEvent.click(screen.getByLabelText(new RegExp(`${T}.noResponse.actions.release_slot.label`)));
    fireEvent.change(screen.getByLabelText(`${T}.noResponse.deadline`), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: `${T}.save` }));
    expect(await screen.findByText(`${T}.validation.releaseSlotDeadline`)).toBeInTheDocument();
    expect(api.saveSettings).not.toHaveBeenCalled();
  });

  it("asks for the cancellation notice template when releasing the slot", async () => {
    const api = makeApi();
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    await screen.findByText(`${T}.enabled`);
    expect(screen.queryByLabelText(`${T}.releaseNotice.template`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(new RegExp(`${T}.noResponse.actions.release_slot.label`)));
    expect(screen.getByText(`${T}.releaseNotice.missing`)).toBeInTheDocument();
    await screen.findAllByRole("option", { name: "confirmacao_consulta (pt_BR)" });
    fireEvent.change(screen.getByLabelText(`${T}.releaseNotice.template`), {
      target: { value: "confirmacao_consulta" },
    });
    expect(screen.queryByText(`${T}.releaseNotice.missing`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `${T}.save` }));

    await waitFor(() => expect(api.saveSettings).toHaveBeenCalled());
    expect(api.saveSettings.mock.calls[0][0]).toMatchObject({
      no_response_action: "release_slot",
      release_template_name: "confirmacao_consulta",
      release_template_variables: ["nome", "empresa", "data_hora"],
    });
  });

  it("shows the backend 422 detail", async () => {
    const api = makeApi({
      saveSettings: jest.fn().mockResolvedValue({ ok: false, status: 422, detail: "Template não aprovado." }),
    });
    render(<AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} />);
    await screen.findByText(`${T}.enabled`);
    fireEvent.click(screen.getByRole("button", { name: `${T}.save` }));
    expect(await screen.findByText("Template não aprovado.")).toBeInTheDocument();
  });

  it("calls onSessionExpired on 401", async () => {
    const onSessionExpired = jest.fn();
    const api = makeApi({ getSettings: jest.fn().mockResolvedValue({ ok: false, status: 401, detail: null }) });
    render(
      <AppointmentConfirmationManager api={api} templatesApi={makeTemplatesApi()} onSessionExpired={onSessionExpired} />,
    );
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});

describe("offset helpers", () => {
  it("splits and joins minutes", () => {
    expect(splitOffset(2880)).toEqual({ value: 48, unit: "hours" });
    expect(splitOffset(90)).toEqual({ value: 90, unit: "minutes" });
    expect(toMinutes(2, "hours")).toBe(120);
  });
});
