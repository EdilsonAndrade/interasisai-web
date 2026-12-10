/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { DELETE, GET, POST } from "./route";
import { GET as listSuggestions } from "../../../../whatsapp-template-suggestions/route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();

function adminRequest(url: string, init: { method?: string; body?: string } = {}, withSession = true) {
  const headers: Record<string, string> = {};
  if (withSession) {
    headers.cookie = `admin_session=${createAdminSessionToken("test-secret-with-enough-entropy")}`;
  }
  return new NextRequest(url, { ...init, headers });
}

function context(rest?: string[]) {
  return { params: Promise.resolve({ tenantId: "clinica", rest }) };
}

describe("admin WhatsApp templates proxy (EDI-140)", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: "test-secret-with-enough-entropy",
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ templates: [], synced: true }), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("requires a valid admin session", async () => {
    const response = await GET(adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates", {}, false), context());
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists and creates with the admin key", async () => {
    await GET(adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates"), context());
    await POST(
      adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates", { method: "POST", body: "{}" }),
      context(),
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://backend.test/api/v1/tenants/clinica/whatsapp-templates",
      "http://backend.test/api/v1/tenants/clinica/whatsapp-templates",
    ]);
    expect(fetchMock.mock.calls[0][1].headers["X-Admin-Key"]).toBe("admin-key-123");
  });

  it("deletes only a valid template name", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const ok = await DELETE(
      adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates/lembrete", { method: "DELETE" }),
      context(["lembrete"]),
    );
    expect(ok.status).toBe(204);
    expect(fetchMock.mock.calls[0][0]).toBe("http://backend.test/api/v1/tenants/clinica/whatsapp-templates/lembrete");

    const invalid = await DELETE(
      adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates/x", { method: "DELETE" }),
      context(["Nome Ruim"]),
    );
    expect(invalid.status).toBe(404);
    const withoutName = await DELETE(
      adminRequest("http://localhost/api/admin/tenants/clinica/whatsapp-templates", { method: "DELETE" }),
      context(),
    );
    expect(withoutName.status).toBe(404);
  });

  it("proxies the suggestions list", async () => {
    await listSuggestions(adminRequest("http://localhost/api/admin/whatsapp-template-suggestions"));
    expect(fetchMock.mock.calls[0][0]).toBe("http://backend.test/api/v1/whatsapp-template-suggestions");
  });
});
