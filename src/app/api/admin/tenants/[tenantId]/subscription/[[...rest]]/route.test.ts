/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { POST, PUT } from "./route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();
const SECRET = "test-secret-with-enough-entropy";

function adminRequest(url: string, init: { method: string; body?: string }) {
  return new NextRequest(url, { ...init, headers: { cookie: `admin_session=${createAdminSessionToken(SECRET)}` } });
}

describe("admin subscription proxy", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: SECRET,
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "trialing" }), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("forwards the PUT body to the tenant subscription", async () => {
    const body = JSON.stringify({ plan_id: "p1", trial_days: 14 });
    const response = await PUT(
      adminRequest("http://localhost/api/admin/tenants/clinica/subscription", { method: "PUT", body }),
      { params: Promise.resolve({ tenantId: "clinica" }) },
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/tenants/clinica/subscription");
    expect(init.headers["X-Admin-Key"]).toBe("admin-key-123");
    expect(init.body).toBe(body);
    expect(response.status).toBe(200);
  });

  it("forwards suspend", async () => {
    await POST(adminRequest("http://localhost/api/admin/tenants/clinica/subscription/suspend", { method: "POST" }), {
      params: Promise.resolve({ tenantId: "clinica", rest: ["suspend"] }),
    });

    expect(fetchMock.mock.calls[0][0]).toBe("http://backend.test/api/v1/tenants/clinica/subscription/suspend");
  });

  it("rejects unknown actions", async () => {
    const response = await POST(
      adminRequest("http://localhost/api/admin/tenants/clinica/subscription/delete", { method: "POST" }),
      { params: Promise.resolve({ tenantId: "clinica", rest: ["delete"] }) },
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
