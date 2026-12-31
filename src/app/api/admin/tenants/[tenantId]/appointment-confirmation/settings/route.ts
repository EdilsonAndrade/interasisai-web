import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string }> };

/** Configuração da confirmação de agendamento do tenant (EDI-141): ler e salvar. */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId } = await context.params;
  return proxyToAdminBackend(request, `tenants/${encodeURIComponent(tenantId)}/appointment-confirmation/settings`);
}

export const GET = proxy;
export const PUT = proxy;
