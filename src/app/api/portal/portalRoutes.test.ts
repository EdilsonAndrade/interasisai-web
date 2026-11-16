/** @jest-environment node */

import { NextRequest } from "next/server";
import { DELETE as logout, POST as login } from "./session/route";
import { DELETE as proxyDelete, GET as proxyGet, PATCH as proxyPatch, POST as proxyPost } from "./[...path]/route";

const ORIGINAL_ENV = process.env;
const fetchMock = jest.fn();

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function context(path: string) {
  return { params: Promise.resolve({ path: path.split("/") }) };
}

describe("portal session and proxy routes", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, NEXT_PUBLIC_PYTHON_BACKEND_URL: "http://backend.test" };
    global.fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockReset();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("stores the backend JWT in an httpOnly cookie on login and never returns it", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { access_token: "jwt-123", expires_in: 3600, user: { id: "u1", must_change_password: true } }),
    );

    const response = await login(
      new Request("http://localhost/api/portal/session", {
        method: "POST",
        body: JSON.stringify({ email: "dono@clinica.com", password: "Senha123" }),
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://backend.test/api/v1/client-auth/login",
      expect.objectContaining({ method: "POST" }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/client_session=jwt-123.*HttpOnly/i);
    const body = await response.json();
    expect(body).toEqual({ user: { id: "u1", must_change_password: true } });
  });

  it("passes backend login errors through without setting a cookie", async () => {
    fetchMock.mockResolvedValue(jsonResponse(423, { detail: "Muitas tentativas." }));

    const response = await login(
      new Request("http://localhost/api/portal/session", {
        method: "POST",
        body: JSON.stringify({ email: "dono@clinica.com", password: "errada" }),
      }),
    );

    expect(response.status).toBe(423);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects malformed login bodies before calling the backend", async () => {
    const response = await login(new Request("http://localhost/api/portal/session", { method: "POST", body: "x" }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("expires the cookie on logout", async () => {
    const response = await logout();
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
  });

  it("forwards allowed routes with the bearer token from the cookie", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { state: "open" }));
    const request = new NextRequest("http://localhost/api/portal/client/whatsapp-qr/status", {
      headers: { cookie: "client_session=jwt-abc" },
    });

    const response = await proxyGet(request, context("client/whatsapp-qr/status"));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/client/whatsapp-qr/status");
    expect(init.headers.Authorization).toBe("Bearer jwt-abc");
  });

  it("forwards the official WhatsApp disconnect as DELETE", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const request = new NextRequest("http://localhost/api/portal/client/whatsapp-official", {
      method: "DELETE",
      headers: { cookie: "client_session=jwt-abc" },
    });

    const response = await proxyDelete(request, context("client/whatsapp-official"));

    expect(response.status).toBe(204);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/client/whatsapp-official");
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe("Bearer jwt-abc");
  });

  it("forwards the human handoff settings update as PATCH with its body", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { human_takeover_pause_minutes: 45 }));
    const request = new NextRequest("http://localhost/api/portal/client/conversation-settings", {
      method: "PATCH",
      headers: { cookie: "client_session=jwt-abc" },
      body: JSON.stringify({ human_takeover_pause_minutes: 45 }),
    });

    const response = await proxyPatch(request, context("client/conversation-settings"));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/client/conversation-settings");
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(JSON.stringify({ human_takeover_pause_minutes: 45 }));
  });

  it("blocks PATCH on routes outside the allowlist", async () => {
    const request = new NextRequest("http://localhost/api/portal/client-auth/me", {
      method: "PATCH",
      headers: { cookie: "client_session=jwt-abc" },
      body: "{}",
    });

    const response = await proxyPatch(request, context("client-auth/me"));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks DELETE on routes outside the allowlist", async () => {
    const request = new NextRequest("http://localhost/api/portal/client/whatsapp-qr/status", {
      method: "DELETE",
      headers: { cookie: "client_session=jwt-abc" },
    });

    const response = await proxyDelete(request, context("client/whatsapp-qr/status"));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the results period as query string (D5)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { horarios_recuperados: { total: 3 } }));
    const request = new NextRequest("http://localhost/api/portal/client/results?start=2026-11-01&end=2026-11-15", {
      headers: { cookie: "client_session=jwt-abc" },
    });

    const response = await proxyGet(request, context("client/results"));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/client/results?start=2026-11-01&end=2026-11-15");
    expect(init.headers.Authorization).toBe("Bearer jwt-abc");
  });

  it("forwards the average ticket update as PATCH (D5)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { average_ticket: "150.00" }));
    const request = new NextRequest("http://localhost/api/portal/client/results/settings", {
      method: "PATCH",
      headers: { cookie: "client_session=jwt-abc" },
      body: JSON.stringify({ average_ticket: 150 }),
    });

    const response = await proxyPatch(request, context("client/results/settings"));

    expect(response.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe("http://backend.test/api/v1/client/results/settings");
  });

  it("blocks routes outside the allowlist", async () => {
    const request = new NextRequest("http://localhost/api/portal/tenants", {
      headers: { cookie: "client_session=jwt-abc" },
    });

    const response = await proxyGet(request, context("tenants"));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("swaps the cookie when the password changes and strips the new token from the body", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { access_token: "jwt-new", expires_in: 3600, user: { id: "u1", must_change_password: false } }),
    );
    const request = new NextRequest("http://localhost/api/portal/client-auth/change-password", {
      method: "POST",
      headers: { cookie: "client_session=jwt-old" },
      body: JSON.stringify({ current_password: "Temp1234", new_password: "NovaSenha1" }),
    });

    const response = await proxyPost(request, context("client-auth/change-password"));

    expect(response.headers.get("set-cookie")).toMatch(/client_session=jwt-new/);
    expect(await response.json()).toEqual({ user: { id: "u1", must_change_password: false } });
  });

  it("clears the cookie when the backend rejects the session", async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, { detail: "Sessão inválida ou expirada." }));
    const request = new NextRequest("http://localhost/api/portal/client-auth/me", {
      headers: { cookie: "client_session=jwt-revoked" },
    });

    const response = await proxyGet(request, context("client-auth/me"));

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toMatch(/client_session=;.*Max-Age=0/i);
  });
});
