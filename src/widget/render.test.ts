import { mountWidget } from "./render";

jest.mock("./state", () => ({
  getState: () => ({ ready: true, messages: [], isLoading: false, error: null }),
  subscribe: jest.fn(),
  sendUserMessage: jest.fn(),
}));

const HOST_ELEMENT_ID = "interasis-chat-widget";

function widgetShadowRoot(): ShadowRoot {
  const host = document.getElementById(HOST_ELEMENT_ID);
  if (!host?.shadowRoot) throw new Error("widget host not mounted");
  return host.shadowRoot;
}

function panel(): HTMLDivElement {
  return widgetShadowRoot().querySelector<HTMLDivElement>(".panel")!;
}

function bubble(): HTMLButtonElement {
  return widgetShadowRoot().querySelector<HTMLButtonElement>(".bubble")!;
}

describe("mountWidget (src/widget/render.ts)", () => {
  beforeEach(() => {
    document.getElementById(HOST_ELEMENT_ID)?.remove();
    document.body.innerHTML = "";
  });

  it("keeps the panel closed and only the bubble visible by default (client websites)", () => {
    mountWidget({ tenantName: "Cliente Real" });

    expect(panel().hidden).toBe(true);
    expect(bubble().hidden).toBe(false);
  });

  it("mounts with the panel already open when openOnLoad is set (demo pages)", () => {
    mountWidget({ tenantName: "Clínica Demo", openOnLoad: true });

    expect(panel().hidden).toBe(false);
    expect(bubble().hidden).toBe(true);
  });

  it("shows the greeting message inside the open panel", () => {
    mountWidget({ openOnLoad: true, greetingMessage: "Olá! Faça sua pergunta aqui." });

    expect(panel().querySelector(".message.ai")?.textContent).toBe(
      "Olá! Faça sua pergunta aqui.",
    );
  });

  it("closing the auto-opened panel brings the bubble back, and clicking it reopens", () => {
    mountWidget({ openOnLoad: true });

    widgetShadowRoot().querySelector<HTMLButtonElement>(".close-button")!.click();
    expect(panel().hidden).toBe(true);
    expect(bubble().hidden).toBe(false);

    bubble().click();
    expect(panel().hidden).toBe(false);
    expect(bubble().hidden).toBe(true);
  });
});
