import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ tenantId: string }> };

const ALLOWED_PARAMS = ["from", "to", "status"] as const;

/** Lista de confirmações do tenant (EDI-141); só repassa os filtros conhecidos. */
export async function GET(request: NextRequest, context: RouteContext) {
  const { tenantId } = await context.params;
  const params = new URLSearchParams();
  for (const name of ALLOWED_PARAMS) {
    const value = request.nextUrl.searchParams.get(name);
    if (value) params.set(name, value);
  }
  const search = params.toString();
  return proxyToAdminBackend(
    request,
    `tenants/${encodeURIComponent(tenantId)}/appointment-confirmations${search ? `?${search}` : ""}`,
  );
}
