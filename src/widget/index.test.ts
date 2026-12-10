const initSessionMock = jest.fn();
const mountWidgetMock = jest.fn();

type HostFlags = {
  __INTERASIS_WIDGET_OPEN_ON_LOAD__?: boolean;
  __INTERASIS_WIDGET_GREETING__?: string;
};

function hostFlags(): HostFlags {
  return window as unknown as HostFlags;
}

async function loadIndexWithTenantId(tenantId: string, tenantName = ""): Promise<void> {
  (globalThis as unknown as { __INTERASIS_TENANT_ID__: string }).__INTERASIS_TENANT_ID__ =
    tenantId;
  (globalThis as unknown as { __INTERASIS_TENANT_NAME__: string }).__INTERASIS_TENANT_NAME__ =
    tenantName;
  await import("./index");
  // Let the fire-and-forget bootstrap() promise chain settle.
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("widget bootstrap (src/widget/index.ts)", () => {
  beforeEach(() => {
    jest.resetModules();
    delete hostFlags().__INTERASIS_WIDGET_OPEN_ON_LOAD__;
    delete hostFlags().__INTERASIS_WIDGET_GREETING__;
    initSessionMock.mockReset();
    mountWidgetMock.mockReset();
    jest.doMock("./state", () => ({ initSession: initSessionMock }));
    jest.doMock("./render", () => ({ mountWidget: mountWidgetMock }));
  });

  it("mounts the widget when session initialization succeeds", async () => {
    initSessionMock.mockResolvedValue(true);

    await loadIndexWithTenantId("demo-cliente");

    expect(initSessionMock).toHaveBeenCalledWith("demo-cliente");
    expect(mountWidgetMock).toHaveBeenCalledTimes(1);
  });

  it("passes the injected tenant name through to mountWidget", async () => {
    initSessionMock.mockResolvedValue(true);

    await loadIndexWithTenantId("demo-cliente", "Demo Cliente Ltda");

    expect(mountWidgetMock).toHaveBeenCalledWith({ tenantName: "Demo Cliente Ltda" });
  });

  it("opens the panel on load and shows the greeting when the host page asks for it (demo pages)", async () => {
    initSessionMock.mockResolvedValue(true);
    hostFlags().__INTERASIS_WIDGET_OPEN_ON_LOAD__ = true;
    hostFlags().__INTERASIS_WIDGET_GREETING__ = "Olá! Sou o assistente desta demonstração.";

    await loadIndexWithTenantId("demo-clinica", "Clínica Demo");

    expect(mountWidgetMock).toHaveBeenCalledWith({
      tenantName: "Clínica Demo",
      openOnLoad: true,
      greetingMessage: "Olá! Sou o assistente desta demonstração.",
    });
  });

  it("keeps the widget closed and without greeting when the host page sets no flags (client websites)", async () => {
    initSessionMock.mockResolvedValue(true);

    await loadIndexWithTenantId("cliente-real", "Cliente Real");

    expect(mountWidgetMock).toHaveBeenCalledWith({
      tenantName: "Cliente Real",
      openOnLoad: undefined,
      greetingMessage: undefined,
    });
  });

  it("renders nothing when session initialization fails (unauthorized domain, deleted tenant, network error)", async () => {
    initSessionMock.mockResolvedValue(false);

    await loadIndexWithTenantId("demo-cliente");

    expect(initSessionMock).toHaveBeenCalledWith("demo-cliente");
    expect(mountWidgetMock).not.toHaveBeenCalled();
  });

  it("never calls initSession when no tenantId is injected", async () => {
    await loadIndexWithTenantId("   ");

    expect(initSessionMock).not.toHaveBeenCalled();
    expect(mountWidgetMock).not.toHaveBeenCalled();
  });
});
