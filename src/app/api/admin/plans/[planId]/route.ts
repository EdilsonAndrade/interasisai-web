import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

type RouteContext = { params: Promise<{ planId: string }> };

/** Edita um plano (EDI-139): nome, preços, limite de conversas, ativo. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const { planId } = await context.params;
  return proxyToAdminBackend(request, `plans/${encodeURIComponent(planId)}`);
}
