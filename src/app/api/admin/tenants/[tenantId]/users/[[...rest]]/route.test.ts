/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { DELETE, GET, PATCH, POST } from "./route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();

function context(tenantId: string, rest?: string[]) {
  return { params: Promise.resolve({ tenantId, rest }) };
}

function adminRequest(url: string, init: { method?: string; body?: string } = {}, withSession = true) {
  const headers: Record<string, string> = {};
  if (withSession) {
    headers.cookie = `admin_session=${createAdminSessionToken("test-secret-with-enough-entropy")}`;
  }
  return new NextRequest(url, { ...init, headers });
}

describe("admin tenant users proxy", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: "test-secret-with-enough-entropy",
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("requires a valid admin session", async () => {
    const response = await GET(adminRequest("http://localhost/api/admin/tenants/clinica/users", {}, false), context("clinica"));
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("injects the X-Admin-Key only on the server side", async () => {
    await GET(adminRequest("http://localhost/api/admin/tenants/clinica/users"), context("clinica"));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/tenants/clinica/users");
    expect(init.headers["X-Admin-Key"]).toBe("admin-key-123");
  });

  it("returns 503 when ADMIN_API_KEY is missing", async () => {
    delete process.env.ADMIN_API_KEY;
    const response = await GET(adminRequest("http://localhost/api/admin/tenants/clinica/users"), context("clinica"));
    expect(response.status).toBe(503);
  });

  it("forwards create, update, reset and delete to the matching backend route", async () => {
    await POST(
      adminRequest("http://localhost/api/admin/tenants/clinica/users", { method: "POST", body: '{"name":"M","email":"m@x.com"}' }),
      context("clinica"),
    );
    await PATCH(
      adminRequest("http://localhost/api/admin/tenants/clinica/users/u1", { method: "PATCH", body: '{"is_active":false}' }),
      context("clinica", ["u1"]),
    );
    await POST(
      adminRequest("http://localhost/api/admin/tenants/clinica/users/u1/reset-password", { method: "POST", body: "{}" }),
      context("clinica", ["u1", "reset-password"]),
    );
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const deleted = await DELETE(
      adminRequest("http://localhost/api/admin/tenants/clinica/users/u1", { method: "DELETE" }),
      context("clinica", ["u1"]),
    );

    expect(fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
      "POST http://backend.test/api/v1/tenants/clinica/users",
      "PATCH http://backend.test/api/v1/tenants/clinica/users/u1",
      "POST http://backend.test/api/v1/tenants/clinica/users/u1/reset-password",
      "DELETE http://backend.test/api/v1/tenants/clinica/users/u1",
    ]);
    expect(deleted.status).toBe(204);
  });

  it("rejects route shapes outside the contract", async () => {
    const response = await POST(
      adminRequest("http://localhost/api/admin/tenants/clinica/users/u1/other", { method: "POST", body: "{}" }),
      context("clinica", ["u1", "other"]),
    );
    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
