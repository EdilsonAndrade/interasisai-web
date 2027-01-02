import { render, screen } from "@testing-library/react";
import en from "@/i18n/locales/en/portal.json";
import es from "@/i18n/locales/es/portal.json";
import ptBR from "@/i18n/locales/pt-BR/portal.json";
import { BillingGuide } from "./BillingGuide";

const GUIDES = {
  "pt-BR": ptBR.official.billing.guide,
  en: en.official.billing.guide,
  es: es.official.billing.guide,
};
type Language = keyof typeof GUIDES;

let language: Language = "pt-BR";
jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) =>
    key.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown>)[part], GUIDES[language]),
}));

const keys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" && child !== null ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

describe("BillingGuide", () => {
  it.each(Object.keys(GUIDES) as Language[])("shows the steps, drawings and ad account warning in %s", (current) => {
    language = current;
    const guide = GUIDES[current];

    const { container } = render(<BillingGuide />);

    Object.values(guide.steps).forEach((step) => expect(screen.getByText(step)).toBeInTheDocument());
    expect(screen.getByText(guide.adAccountWarning)).toBeInTheDocument();
    expect(screen.getByText(guide.portfolioNote)).toBeInTheDocument();
    Object.values(guide.alt).forEach((alt) => expect(container.querySelector(`svg[aria-label='${alt}']`)).not.toBeNull());
  });

  it("only shows made-up card and account numbers", () => {
    language = "pt-BR";
    const { container } = render(<BillingGuide />);

    const numbers = container.textContent?.match(/\d{4,}/g) ?? [];
    expect(numbers.length).toBeGreaterThan(0);
    numbers.forEach((number) => expect(number).toMatch(/^0+$/));
  });

  it("starts closed and uses a native control that works with the keyboard", () => {
    language = "pt-BR";
    const { container } = render(<BillingGuide />);

    expect(container.querySelector("details")).not.toHaveAttribute("open");
    expect(container.querySelector("details > summary")).toHaveTextContent(GUIDES["pt-BR"].title);
  });

  it("has the same texts in the three languages", () => {
    const billing = (portal: typeof ptBR) => keys(portal.official.billing).sort();
    expect(billing(en)).toEqual(billing(ptBR));
    expect(billing(es)).toEqual(billing(ptBR));
  });
});
