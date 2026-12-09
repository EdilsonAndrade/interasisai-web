import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import messages from "@/i18n/locales/pt-BR/connect.json";
import ConnectSalesPage from "./ConnectSalesPage";

type Tree = { [key: string]: unknown };

function lookup(namespace: string, key: string): unknown {
  const path = `${namespace}.${key}`.split(".").slice(1);
  return path.reduce<unknown>((node, part) => (node as Tree)?.[part], messages);
}

function interpolate(text: string, params?: Record<string, unknown>): string {
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? `{${name}}`));
}

// Mock mínimo do next-intl lendo o pt-BR real: t, t.rich (tags simples) e t.raw.
jest.mock("next-intl", () => ({
  useLocale: () => "pt-BR",
  useTranslations: (namespace: string) => {
    const t = (key: string, params?: Record<string, unknown>) => interpolate(String(lookup(namespace, key)), params);
    t.raw = (key: string) => lookup(namespace, key);
    t.rich = (key: string, tags: Record<string, (chunks: ReactNode) => ReactNode>) =>
      String(lookup(namespace, key))
        .split(/(<\w+>.*?<\/\w+>)/g)
        .map((part) => {
          const match = /^<(\w+)>(.*)<\/\1>$/.exec(part);
          return match ? tags[match[1]](match[2]) : part;
        });
    return t;
  },
}));

describe("ConnectSalesPage", () => {
  it("shows the hero and the WhatsApp test call to action", () => {
    render(<ConnectSalesPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Seu cliente chama às 23h47");
    const testLinks = screen.getAllByRole("link", { name: "Quero testar — falar no WhatsApp" });
    expect(testLinks[0]).toHaveAttribute(
      "href",
      "https://wa.me/5511977456057?text=Quero%20testar%20o%20InterasisAI%20Connect",
    );
  });

  it("lists the three plans with monthly fee, one-time setup, deadline and WhatsApp links", () => {
    render(<ConnectSalesPage />);

    expect(document.querySelectorAll("article[data-plan]")).toHaveLength(3);
    const expected = [
      ["essential", "Essencial", /^R\$\s?397$/, /900/, "até 1 dia útil"],
      ["professional", "Profissional", /^R\$\s?697$/, /1\.900/, "até 2 dias úteis"],
      ["active", "Gestão Ativa", /^R\$\s?1\.490$/, /3\.900/, "até 5 dias úteis"],
    ] as const;
    for (const [id, name, price, setup, deadline] of expected) {
      const card = document.querySelector(`[data-plan="${id}"]`) as HTMLElement;
      expect(within(card).getByRole("heading", { name })).toBeInTheDocument();
      expect(within(card).getByText(price)).toBeInTheDocument();
      expect(within(card).getByText(/Implantação única/)).toHaveTextContent(setup);
      expect(within(card).getByText(/Prazo:/)).toHaveTextContent(deadline);
      expect(within(card).getByText(/1 revisão em até 7 dias/)).toBeInTheDocument();
      expect(within(card).getByRole("link", { name: "Assinar pelo WhatsApp" })).toHaveAttribute(
        "href",
        `https://wa.me/5511977456057?text=${encodeURIComponent(`Quero assinar o plano ${name}`)}`,
      );
    }

    const essential = document.querySelector('[data-plan="essential"]') as HTMLElement;
    expect(within(essential).getByText(/Teste: 14 dias ou 100 conversas/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Teste:/)).toHaveLength(1);

    const custom = document.querySelector('[data-plan="custom"]') as HTMLElement;
    expect(custom.tagName).not.toBe("ARTICLE");
    expect(within(custom).getByText(/A partir de R\$\s?2\.900\/mês \+ projeto a partir de R\$\s?8\.000/)).toBeInTheDocument();
    expect(within(custom).getByRole("link", { name: "Falar no WhatsApp" })).toHaveAttribute("href", "https://wa.me/5511977456057");
  });

  it("sends every segment card to WhatsApp and offers every live demo in the demo section", () => {
    const { container } = render(<ConnectSalesPage />);

    const segmentLinks = screen.getAllByRole("link", { name: "Falar no WhatsApp →" });
    expect(segmentLinks).toHaveLength(6);
    segmentLinks.forEach((link) => expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/5511977456057/));

    const live = container.querySelector("#teste-ao-vivo") as HTMLElement;
    expect(within(live).getAllByRole("link")).toHaveLength(6);
    expect(within(live).getByRole("link", { name: "Clínica" })).toHaveAttribute("href", "/pt-BR/demo/clinica");
    expect(within(live).getByRole("link", { name: "Escola" })).toHaveAttribute("href", "/pt-BR/demo/escola");
    expect(within(live).getByRole("link", { name: "Imobiliária" })).toHaveAttribute("href", "/pt-BR/demo/imob");
  });

  it("keeps the page lean: one 4-step block, no calculator and at most 5 FAQ items", () => {
    const { container } = render(<ConnectSalesPage />);

    const how = container.querySelector("#como-funciona") as HTMLElement;
    expect(within(how).getAllByRole("heading", { level: 3 })).toHaveLength(4);
    expect(screen.queryByText("Como começar")).not.toBeInTheDocument();
    expect(container.querySelector("#calculadora")).toBeNull();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(container.querySelectorAll("#perguntas details").length).toBeLessThanOrEqual(5);
  });

  it("shows its own fixed menu with the page sections and a WhatsApp button", () => {
    render(<ConnectSalesPage />);

    const nav = screen.getByRole("navigation", { name: "Seções da página" });
    expect(within(nav).getByRole("link", { name: "Planos" })).toHaveAttribute("href", "#planos");
    expect(nav.closest(".sticky")).not.toBeNull();
  });

  it("switches the demo between the regular chatbot and Connect", () => {
    render(<ConnectSalesPage />);

    expect(screen.getByText("Paciente atendido e consulta agendada")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Chatbot comum" }));
    expect(screen.getByText("Paciente sem resposta — e sem consulta marcada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chatbot comum" })).toHaveAttribute("aria-pressed", "true");
  });
});
