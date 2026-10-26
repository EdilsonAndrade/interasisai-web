import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string }> };

/** Configurações de conversa do tenant (EDI-134): pausa humana, anti-loop e histórico externo. */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId } = await context.params;
  return proxyToAdminBackend(request, `tenants/${encodeURIComponent(tenantId)}/conversation-settings`);
}

export const GET = proxy;
export const PATCH = proxy;
