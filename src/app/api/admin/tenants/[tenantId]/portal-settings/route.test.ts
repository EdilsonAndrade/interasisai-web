/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { PUT } from "./route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();

describe("admin portal settings proxy", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: "test-secret-with-enough-entropy",
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ whatsapp_qr_enabled: true }), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("forwards the PUT body with the X-Admin-Key", async () => {
    const request = new NextRequest("http://localhost/api/admin/tenants/clinica/portal-settings", {
      method: "PUT",
      body: JSON.stringify({ whatsapp_qr_enabled: true }),
      headers: { cookie: `admin_session=${createAdminSessionToken("test-secret-with-enough-entropy")}` },
    });

    const response = await PUT(request, { params: Promise.resolve({ tenantId: "clinica" }) });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/tenants/clinica/portal-settings");
    expect(init.method).toBe("PUT");
    expect(init.headers["X-Admin-Key"]).toBe("admin-key-123");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ whatsapp_qr_enabled: true }));
    expect(response.status).toBe(200);
  });
});
