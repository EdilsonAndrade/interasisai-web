import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PortalHumanHandoffPanel } from "./PortalHumanHandoffPanel";
import * as clientPortal from "@/services/clientPortal";

jest.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string) => (namespace ? `${namespace}.${key}` : key),
}));

jest.mock("@/services/clientPortal");

const services = clientPortal as jest.Mocked<typeof clientPortal>;

const settings: clientPortal.ClientConversationSettings = {
  human_takeover_pause_minutes: 30,
  human_takeover_grace_minutes: 5,
  save_external_messages: false,
  auto_reply_max_count: 5,
  auto_reply_window_minutes: 10,
  auto_reply_pause_hours: 12,
  editable_fields: ["human_takeover_pause_minutes", "human_takeover_grace_minutes"],
};

describe("PortalHumanHandoffPanel", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("shows the pause times and saves only the editable fields", async () => {
    services.getClientConversationSettings.mockResolvedValue({ ok: true, status: 200, data: settings });
    services.updateClientConversationSettings.mockResolvedValue({
      ok: true,
      status: 200,
      data: { ...settings, human_takeover_pause_minutes: 45 },
    });

    render(<PortalHumanHandoffPanel onSessionExpired={jest.fn()} />);

    const pause = await screen.findByLabelText("portal.handoff.fields.human_takeover_pause_minutes.label");
    expect(pause).toHaveValue(30);
    expect(screen.getByText("portal.handoff.readOnly.externalOff")).toBeInTheDocument();

    fireEvent.change(pause, { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: /portal.handoff.save/ }));

    await waitFor(() =>
      expect(services.updateClientConversationSettings).toHaveBeenCalledWith({
        human_takeover_pause_minutes: 45,
        human_takeover_grace_minutes: 5,
      }),
    );
    expect(await screen.findByText("portal.handoff.saved")).toBeInTheDocument();
  });

  it("validates the range before calling the backend", async () => {
    services.getClientConversationSettings.mockResolvedValue({ ok: true, status: 200, data: settings });

    render(<PortalHumanHandoffPanel onSessionExpired={jest.fn()} />);

    const grace = await screen.findByLabelText("portal.handoff.fields.human_takeover_grace_minutes.label");
    fireEvent.change(grace, { target: { value: "90" } });
    fireEvent.click(screen.getByRole("button", { name: /portal.handoff.save/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("portal.handoff.errors.range");
    expect(services.updateClientConversationSettings).not.toHaveBeenCalled();
  });

  it("expires the session when the backend rejects the token", async () => {
    const onSessionExpired = jest.fn();
    services.getClientConversationSettings.mockResolvedValue({ ok: false, status: 401, detail: null });

    render(<PortalHumanHandoffPanel onSessionExpired={onSessionExpired} />);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});
