import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string }> };

/** Configurações do portal do cliente do tenant (QR Code liberado ou não). */
async function proxy(request: NextRequest, context: RouteContext) {
  const { tenantId } = await context.params;
  return proxyToAdminBackend(request, `tenants/${encodeURIComponent(tenantId)}/portal-settings`);
}

export const GET = proxy;
export const PUT = proxy;
