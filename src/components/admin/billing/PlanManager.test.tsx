import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanManager } from "./PlanManager";
import * as billing from "@/services/billing";

jest.mock("@/services/billing", () => ({
  ...jest.requireActual("@/services/billing"),
  listPlans: jest.fn(),
  createPlan: jest.fn(),
  updatePlan: jest.fn(),
}));

const services = billing as jest.Mocked<typeof billing>;

const essencial: billing.Plan = {
  id: "p1",
  name: "Essencial",
  description: "",
  monthly_price_cents: 69700,
  setup_fee_cents: 190000,
  monthly_conversation_limit: 500,
  features: [],
  active: true,
  sort_order: 1,
};

describe("PlanManager", () => {
  afterEach(() => jest.clearAllMocks());

  it("lists the plans with their prices", async () => {
    services.listPlans.mockResolvedValue({ ok: true, data: [essencial] });

    render(<PlanManager />);

    expect(await screen.findByText("Essencial")).toBeInTheDocument();
    expect(screen.getByText("500 conversas/mês")).toBeInTheDocument();
  });

  it("edits the monthly price in reais and sends cents", async () => {
    services.listPlans.mockResolvedValue({ ok: true, data: [essencial] });
    services.updatePlan.mockResolvedValue({ ok: true, data: { ...essencial, monthly_price_cents: 79700 } });

    render(<PlanManager />);
    fireEvent.click(await screen.findByRole("button", { name: "Editar Essencial" }));
    fireEvent.change(screen.getByLabelText("Mensalidade (R$)"), { target: { value: "797,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar plano" }));

    await waitFor(() =>
      expect(services.updatePlan).toHaveBeenCalledWith("p1", expect.objectContaining({ monthly_price_cents: 79700 })),
    );
  });

  it("blocks a plan without price", async () => {
    services.listPlans.mockResolvedValue({ ok: true, data: [] });

    render(<PlanManager />);
    fireEvent.click(await screen.findByRole("button", { name: "Novo plano" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar plano" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Informe a mensalidade");
    expect(services.createPlan).not.toHaveBeenCalled();
  });
});

describe("parseReais", () => {
  it.each([
    ["1.490,50", 149050],
    ["1490.5", 149050],
    ["697", 69700],
    ["", null],
    ["abc", null],
  ])("%s → %s", (value, cents) => {
    expect(billing.parseReais(value)).toBe(cents);
  });
});
