import { NextResponse, type NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string; rest?: string[] }> };

const TEMPLATE_NAME = /^[a-z0-9_]{1,512}$/;

/** Templates do WhatsApp Oficial do tenant (EDI-140): listar, criar e apagar por nome. */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId, rest = [] } = await context.params;
  const base = `tenants/${encodeURIComponent(tenantId)}/whatsapp-templates`;

  if (request.method === "DELETE") {
    const [name, ...extra] = rest;
    if (!name || extra.length > 0 || !TEMPLATE_NAME.test(name)) {
      return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
    }
    return proxyToAdminBackend(request, `${base}/${name}`);
  }
  if (rest.length > 0) {
    return NextResponse.json({ detail: "Rota não encontrada." }, { status: 404 });
  }
  return proxyToAdminBackend(request, base);
}

export const GET = proxy;
export const POST = proxy;
export const DELETE = proxy;
