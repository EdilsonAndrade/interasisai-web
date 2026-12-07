import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, hasValidAdminSession } from "@/lib/adminSession";
import { getPythonBackendBaseUrl } from "@/services/pythonBackend";

/**
 * Repassa uma chamada do painel admin para uma rota do backend protegida por
 * `X-Admin-Key` (EDI-134). A chave só existe aqui no servidor, depois de
 * validar a sessão admin.
 */
export async function proxyToAdminBackend(request: NextRequest, backendPath: string): Promise<NextResponse> {
  if (!hasValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ detail: "Sessão admin inválida." }, { status: 401 });
  }

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (!adminApiKey) {
    return NextResponse.json({ detail: "Serviço indisponível: ADMIN_API_KEY não configurada." }, { status: 503 });
  }

  const headers: Record<string, string> = { "X-Admin-Key": adminApiKey };
  let body: string | undefined;
  if (request.method === "POST" || request.method === "PUT" || request.method === "PATCH") {
    body = await request.text();
    headers["Content-Type"] = "application/json";
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${getPythonBackendBaseUrl()}/api/v1/${backendPath}`, {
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
