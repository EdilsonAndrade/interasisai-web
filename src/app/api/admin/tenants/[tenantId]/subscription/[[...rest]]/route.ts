import { NextResponse, type NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string; rest?: string[] }> };

/** Ações aceitas depois de /subscription, por método (EDI-139). */
const ALLOWED: Record<string, readonly string[]> = {
  GET: [""],
  PUT: [""],
  POST: ["suspend", "reactivate"],
};

/** Assinatura do tenant: ver, configurar (plano, teste, preço), suspender e reativar. */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId, rest = [] } = await context.params;
  const action = rest.join("/");
  if (!ALLOWED[request.method]?.includes(action)) {
    return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
  }
  const suffix = action ? `/${action}` : "";
  return proxyToAdminBackend(request, `tenants/${encodeURIComponent(tenantId)}/subscription${suffix}`);
}

export const GET = proxy;
export const PUT = proxy;
export const POST = proxy;
