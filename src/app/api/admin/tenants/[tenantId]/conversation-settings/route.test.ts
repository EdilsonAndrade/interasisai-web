/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { GET, PATCH } from "./route";
import { DELETE as deletePausedContact, GET as listPausedContacts } from "../paused-contacts/[[...rest]]/route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();

function adminRequest(url: string, init: { method?: string; body?: string } = {}, withSession = true) {
  const headers: Record<string, string> = {};
  if (withSession) {
    headers.cookie = `admin_session=${createAdminSessionToken("test-secret-with-enough-entropy")}`;
  }
  return new NextRequest(url, { ...init, headers });
}

describe("admin conversation control proxy", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: "test-secret-with-enough-entropy",
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("requires a valid admin session", async () => {
    const response = await GET(
      adminRequest("http://localhost/api/admin/tenants/clinica/conversation-settings", {}, false),
      { params: Promise.resolve({ tenantId: "clinica" }) },
    );
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the settings update with the X-Admin-Key", async () => {
    await PATCH(
      adminRequest("http://localhost/api/admin/tenants/clinica/conversation-settings", {
        method: "PATCH",
        body: JSON.stringify({ auto_reply_max_count: 15 }),
      }),
      { params: Promise.resolve({ tenantId: "clinica" }) },
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/tenants/clinica/conversation-settings");
    expect(init.method).toBe("PATCH");
    expect(init.headers["X-Admin-Key"]).toBe("admin-key-123");
    expect(init.body).toBe(JSON.stringify({ auto_reply_max_count: 15 }));
  });

  it("lists and reactivates paused contacts", async () => {
    await listPausedContacts(adminRequest("http://localhost/api/admin/tenants/clinica/paused-contacts"), {
      params: Promise.resolve({ tenantId: "clinica" }),
    });
    expect(fetchMock.mock.calls[0][0]).toBe("http://backend.test/api/v1/tenants/clinica/paused-contacts");

    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await deletePausedContact(
      adminRequest("http://localhost/api/admin/tenants/clinica/paused-contacts/5511999", { method: "DELETE" }),
      { params: Promise.resolve({ tenantId: "clinica", rest: ["5511999"] }) },
    );
    expect(response.status).toBe(204);
    expect(fetchMock.mock.calls[1][0]).toBe("http://backend.test/api/v1/tenants/clinica/paused-contacts/5511999");
  });

  it("rejects deleting the whole list", async () => {
    const response = await deletePausedContact(
      adminRequest("http://localhost/api/admin/tenants/clinica/paused-contacts", { method: "DELETE" }),
      { params: Promise.resolve({ tenantId: "clinica" }) },
    );
    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
