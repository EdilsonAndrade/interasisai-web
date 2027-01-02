import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string }> };

/** Situação do cartão da Meta no WhatsApp Oficial do tenant (EDI-161). */
export async function GET(request: NextRequest, context: RouteContext) {
  const { tenantId } = await context.params;
  return proxyToAdminBackend(request, `tenants/${encodeURIComponent(tenantId)}/whatsapp-official/billing`);
}
