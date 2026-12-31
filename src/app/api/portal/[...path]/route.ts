import { NextResponse, type NextRequest } from "next/server";
import { getPythonBackendBaseUrl } from "@/services/pythonBackend";
import {
  CLIENT_SESSION_COOKIE,
  CLIENT_SESSION_DEFAULT_MAX_AGE,
  clientSessionCookieOptions,
  isAllowedPortalRoute,
  returnsNewToken,
} from "@/lib/clientPortalSession";

type RouteContext = { params: Promise<{ path: string[] }> };

/**
 * Proxy do portal do cliente (EDI-131): o navegador nunca vê o JWT. Só as rotas
 * do allowlist em `clientPortalSession.ts` passam; o token sai do cookie httpOnly.
 */
async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { path } = await context.params;
  const backendPath = path.join("/");
  if (!isAllowedPortalRoute(request.method, backendPath)) {
    return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
  }

  const headers: Record<string, string> = {};
  const token = request.cookies.get(CLIENT_SESSION_COOKIE)?.value;
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: string | undefined;
  if (request.method !== "GET") {
    body = await request.text();
    headers["Content-Type"] = "application/json";
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${getPythonBackendBaseUrl()}/api/v1/${backendPath}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: body || undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Serviço indisponível." }, { status: 503 });
  }

  if (backendResponse.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const payload = (await backendResponse.json().catch(() => null)) as Record<string, unknown> | null;

  if (backendResponse.ok && returnsNewToken(backendPath) && typeof payload?.access_token === "string") {
    const maxAge =
      typeof payload.expires_in === "number" && payload.expires_in > 0
        ? payload.expires_in
        : CLIENT_SESSION_DEFAULT_MAX_AGE;
    const response = NextResponse.json({ user: payload.user }, { status: backendResponse.status });
    response.cookies.set(CLIENT_SESSION_COOKIE, payload.access_token, { ...clientSessionCookieOptions, maxAge });
    return response;
  }

  const response = NextResponse.json(payload ?? {}, { status: backendResponse.status });
  if (backendResponse.status === 401 && token) {
    // Sessão expirada ou revogada (troca de senha, usuário desativado): limpa o cookie.
    response.cookies.set(CLIENT_SESSION_COOKIE, "", { ...clientSessionCookieOptions, maxAge: 0 });
  }
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
