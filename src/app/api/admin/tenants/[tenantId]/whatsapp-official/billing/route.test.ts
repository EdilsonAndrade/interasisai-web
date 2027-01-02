/** @jest-environment node */

import { NextRequest } from "next/server";
import { createAdminSessionToken } from "@/lib/adminSession";
import { GET } from "./route";

const ORIGINAL_ENV = process.env;
const SECRET = "test-secret-with-enough-entropy";
const URL = "http://localhost/api/admin/tenants/clinica/whatsapp-official/billing";
const context = { params: Promise.resolve({ tenantId: "clinica" }) };
const fetchMock = jest.fn();

describe("admin whatsapp billing proxy", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test",
      ADMIN_SESSION_SECRET: SECRET,
      ADMIN_API_KEY: "admin-key-123",
    };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ payment_status: "configured" }), { status: 200 }));
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("forwards the request with the X-Admin-Key", async () => {
    const request = new NextRequest(URL, {
      headers: { cookie: `admin_session=${createAdminSessionToken(SECRET)}` },
    });

    const response = await GET(request, context);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/tenants/clinica/whatsapp-official/billing");
    expect(init.method).toBe("GET");
    expect(init.headers["X-Admin-Key"]).toBe("admin-key-123");
    expect(response.status).toBe(200);
  });

  it("refuses without an admin session", async () => {
    const response = await GET(new NextRequest(URL), context);

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
