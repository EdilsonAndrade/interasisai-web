import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, hasValidAdminSession } from "@/lib/adminSession";
import { getPythonBackendBaseUrl } from "@/services/pythonBackend";

type RouteContext = { params: Promise<{ tenantId: string; rest?: string[] }> };

/**
 * Gestão dos usuários do portal do cliente (EDI-131). As respostas trazem senha
 * temporária, então o backend exige `X-Admin-Key` — que só existe aqui no
 * servidor, depois de validar a sessão admin.
 */
function isAllowed(method: string, rest: string[]): boolean {
  if (rest.length === 0) return method === "GET" || method === "POST";
  if (rest.length === 1) return method === "PATCH" || method === "DELETE";
  return rest.length === 2 && rest[1] === "reset-password" && method === "POST";
}

async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  if (!hasValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ detail: "Sessão admin inválida." }, { status: 401 });
  }

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (!adminApiKey) {
    return NextResponse.json(
      { detail: "Gestão de usuários indisponível: ADMIN_API_KEY não configurada." },
      { status: 503 },
    );
  }

  const { tenantId, rest = [] } = await context.params;
  if (!isAllowed(request.method, rest)) {
    return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
  }

  const segments = [tenantId, "users", ...rest].map(encodeURIComponent).join("/");
  const headers: Record<string, string> = { "X-Admin-Key": adminApiKey };
  let body: string | undefined;
  if (request.method === "POST" || request.method === "PATCH") {
    body = await request.text();
    headers["Content-Type"] = "application/json";
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${getPythonBackendBaseUrl()}/api/v1/tenants/${segments}`, {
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
  const payload = await backendResponse.json().catch(() => null);
  return NextResponse.json(payload ?? {}, { status: backendResponse.status });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
