import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PortalResultsPanel } from "./PortalResultsPanel";
import * as clientPortal from "@/services/clientPortal";

jest.mock("next-intl", () => ({
  useLocale: () => "pt-BR",
  useTranslations:
    (namespace?: string) =>
    (key: string, values?: Record<string, unknown>) =>
      `${namespace ? `${namespace}.${key}` : key}${values ? ` ${JSON.stringify(values)}` : ""}`,
}));

jest.mock("@/services/clientPortal");

const services = clientPortal as jest.Mocked<typeof clientPortal>;

const results: clientPortal.ClientResults = {
  periodo: { start: "2026-11-01", end: "2026-11-16", timezone: "America/Sao_Paulo" },
  dados_desde: "2026-11-02",
  ticket_medio: null,
  confirmacao: { pedidos_enviados: 3, confirmados: 1, cancelados_antecipado: 1, nao_confirmou: 1 },
  fila_espera: { vagas_abertas: 2, preenchidas_fila: 1, preenchidas_adiantar: 0 },
  recuperacao_leads: { leads_contatados: 3, responderam: 1, agendaram: 1 },
  retorno: { lembretes_enviados: 1, agendaram: 1 },
  horarios_recuperados: { total: 3, preenchimentos: 1, recuperacao_leads: 1, retorno: 1, valor: null },
  semanal: [
    { semana_inicio: "2026-10-26", recuperados: 0, confirmados: 0 },
    { semana_inicio: "2026-11-02", recuperados: 2, confirmados: 1 },
  ],
};

describe("PortalResultsPanel", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    services.getClientResultsSettings.mockResolvedValue({ ok: true, status: 200, data: { average_ticket: null } });
  });

  it("shows the numbers, the data start date and no money without an average ticket", async () => {
    services.getClientResults.mockResolvedValue({ ok: true, status: 200, data: results });

    render(<PortalResultsPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText("3", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText(/portal.results.dataSince/)).toHaveTextContent("02/11/2026");
    expect(screen.getByText("portal.results.recovered.noTicket")).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(services.getClientResults).toHaveBeenCalledWith({});
  });

  it("shows the estimated value only when the backend sends it", async () => {
    services.getClientResults.mockResolvedValue({
      ok: true,
      status: 200,
      data: { ...results, ticket_medio: "150.00", horarios_recuperados: { ...results.horarios_recuperados, valor: "450.00" } },
    });

    render(<PortalResultsPanel onSessionExpired={jest.fn()} />);

    expect(await screen.findByText(/portal.results.recovered.value/)).toHaveTextContent(/R\$\s450,00/);
  });

  it("applies a custom period", async () => {
    services.getClientResults.mockResolvedValue({ ok: true, status: 200, data: results });

    render(<PortalResultsPanel onSessionExpired={jest.fn()} />);

    await screen.findByText(/portal.results.period.showing/);
    const start = screen.getByLabelText("portal.results.period.start");
    expect(screen.getByLabelText("portal.results.period.end")).toHaveValue("2026-11-16");
    fireEvent.change(start, { target: { value: "2026-11-05" } });
    fireEvent.click(screen.getByRole("button", { name: "portal.results.period.apply" }));

    await waitFor(() =>
      expect(services.getClientResults).toHaveBeenLastCalledWith({ start: "2026-11-05", end: "2026-11-16" }),
    );
  });

  it("saves the average ticket and reloads the numbers", async () => {
    services.getClientResults.mockResolvedValue({ ok: true, status: 200, data: results });
    services.updateClientResultsSettings.mockResolvedValue({ ok: true, status: 200, data: { average_ticket: "150.00" } });

    render(<PortalResultsPanel onSessionExpired={jest.fn()} />);

    const ticket = await screen.findByLabelText("portal.results.ticket.label");
    fireEvent.change(ticket, { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /portal.results.ticket.save/ }));

    await waitFor(() => expect(services.updateClientResultsSettings).toHaveBeenCalledWith(150));
    expect(await screen.findByText("portal.results.ticket.saved")).toBeInTheDocument();
    expect(services.getClientResults).toHaveBeenCalledTimes(2);
  });

  it("rejects a negative ticket without calling the backend", async () => {
    services.getClientResults.mockResolvedValue({ ok: true, status: 200, data: results });

    render(<PortalResultsPanel onSessionExpired={jest.fn()} />);

    fireEvent.change(await screen.findByLabelText("portal.results.ticket.label"), { target: { value: "-5" } });
    fireEvent.click(screen.getByRole("button", { name: /portal.results.ticket.save/ }));

    expect(await screen.findByText("portal.results.ticket.invalid")).toBeInTheDocument();
    expect(services.updateClientResultsSettings).not.toHaveBeenCalled();
  });

  it("expires the session on 401", async () => {
    services.getClientResults.mockResolvedValue({ ok: false, status: 401, detail: null });
    const onSessionExpired = jest.fn();

    render(<PortalResultsPanel onSessionExpired={onSessionExpired} />);

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});
