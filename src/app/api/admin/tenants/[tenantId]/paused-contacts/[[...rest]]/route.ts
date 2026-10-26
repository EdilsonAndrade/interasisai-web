import { NextResponse, type NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string; rest?: string[] }> };

/** Contatos em que a IA está pausada (EDI-134): listar e reativar. */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId, rest = [] } = await context.params;
  const allowed = (rest.length === 0 && request.method === "GET") || (rest.length === 1 && request.method === "DELETE");
  if (!allowed) {
    return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
  }
  const segments = [tenantId, "paused-contacts", ...rest].map(encodeURIComponent).join("/");
  return proxyToAdminBackend(request, `tenants/${segments}`);
}

export const GET = proxy;
export const DELETE = proxy;
