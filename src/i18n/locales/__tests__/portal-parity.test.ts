import ptBR from "../pt-BR/portal.json";
import en from "../en/portal.json";
import es from "../es/portal.json";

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

describe("portal.json i18n parity", () => {
  const ptKeys = keyPaths(ptBR).sort();

  it("has the same key set in en as in pt-BR", () => {
    expect(keyPaths(en).sort()).toEqual(ptKeys);
  });

  it("has the same key set in es as in pt-BR", () => {
    expect(keyPaths(es).sort()).toEqual(ptKeys);
  });

  it("covers every WhatsApp state returned by the backend", () => {
    expect(Object.keys(ptBR.whatsapp.state).sort()).toEqual(["close", "connecting", "not_created", "open"]);
  });
});
