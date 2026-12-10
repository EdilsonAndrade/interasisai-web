import ptBR from "../pt-BR/connect.json";
import en from "../en/connect.json";
import es from "../es/connect.json";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    return value.length > 0 ? keyPaths(value[0], `${prefix}[]`) : [`${prefix}[]`];
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      keyPaths(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe("connect.json i18n parity", () => {
  const ptKeys = keyPaths(ptBR).sort();
  const enKeys = keyPaths(en).sort();
  const esKeys = keyPaths(es).sort();

  it("has the same key set in en as in pt-BR", () => {
    expect(enKeys).toEqual(ptKeys);
  });

  it("has the same key set in es as in pt-BR", () => {
    expect(esKeys).toEqual(ptKeys);
  });

  it("uses the same segment ids, in the same order, across locales", () => {
    const ids = ptBR.segments.items.map((segment) => segment.id);
    expect(en.segments.items.map((segment) => segment.id)).toEqual(ids);
    expect(es.segments.items.map((segment) => segment.id)).toEqual(ids);
  });

  it("has the same number of plan features, FAQ items and comparison rows in every locale", () => {
    const sizes = (messages: typeof ptBR) => [
      messages.plans.items.essential.features.length,
      messages.plans.items.professional.features.length,
      messages.plans.items.active.features.length,
      messages.plans.rules.length,
      messages.faq.items.length,
      messages.compare.rows.length,
    ];
    expect(sizes(en)).toEqual(sizes(ptBR));
    expect(sizes(es)).toEqual(sizes(ptBR));
  });
});
