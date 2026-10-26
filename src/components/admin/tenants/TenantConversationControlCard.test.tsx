import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TenantConversationControlCard } from "./TenantConversationControlCard";
import * as conversationControl from "@/services/conversationControl";

jest.mock("@/services/conversationControl", () => ({
  ...jest.requireActual("@/services/conversationControl"),
  getConversationSettings: jest.fn(),
  updateConversationSettings: jest.fn(),
  listPausedContacts: jest.fn(),
  reactivatePausedContact: jest.fn(),
}));

const services = conversationControl as jest.Mocked<typeof conversationControl>;

const settings: conversationControl.ConversationSettings = {
  save_external_messages: false,
  auto_reply_max_count: 5,
  auto_reply_window_minutes: 10,
  auto_reply_pause_hours: 12,
  human_takeover_pause_minutes: 30,
  human_takeover_grace_minutes: 5,
};

describe("TenantConversationControlCard", () => {
  beforeEach(() => {
    services.getConversationSettings.mockResolvedValue({ ok: true, data: settings });
    services.listPausedContacts.mockResolvedValue({
      ok: true,
      data: [
        { phone: "5511999998888", reason: "anti_loop", paused_until: "2026-10-26T22:00:00Z", created_at: null },
      ],
    });
  });

  afterEach(() => jest.clearAllMocks());

  it("saves the settings, including the external history flag", async () => {
    services.updateConversationSettings.mockResolvedValue({
      ok: true,
      data: { ...settings, save_external_messages: true, auto_reply_max_count: 15 },
    });

    render(<TenantConversationControlCard tenantId="clinica" />);

    const maxCount = await screen.findByLabelText("Anti-loop: máximo de respostas (N)");
    fireEvent.change(maxCount, { target: { value: "15" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));

    await waitFor(() =>
      expect(services.updateConversationSettings).toHaveBeenCalledWith("clinica", {
        ...settings,
        save_external_messages: true,
        auto_reply_max_count: 15,
      }),
    );
    expect(await screen.findByText("Configurações salvas.")).toBeInTheDocument();
  });

  it("lists paused contacts and reactivates the AI", async () => {
    services.reactivatePausedContact.mockResolvedValue({ ok: true, data: null });

    render(<TenantConversationControlCard tenantId="clinica" />);

    expect(await screen.findByText("5511999998888")).toBeInTheDocument();
    expect(screen.getByText(/Anti-loop \(possível robô\)/)).toBeInTheDocument();

    services.listPausedContacts.mockResolvedValue({ ok: true, data: [] });
    fireEvent.click(screen.getByRole("button", { name: /Reativar IA/ }));

    await waitFor(() => expect(services.reactivatePausedContact).toHaveBeenCalledWith("clinica", "5511999998888"));
    expect(await screen.findByText("Nenhum contato pausado.")).toBeInTheDocument();
  });

  it("blocks values outside the allowed range", async () => {
    render(<TenantConversationControlCard tenantId="clinica" />);

    const grace = await screen.findByLabelText("IA reassume após (min sem resposta humana)");
    fireEvent.change(grace, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("entre 1 e 60");
    expect(services.updateConversationSettings).not.toHaveBeenCalled();
  });
});
