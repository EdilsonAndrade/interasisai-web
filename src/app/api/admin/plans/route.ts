import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

/** Planos do InterasisAI Connect (EDI-139): listar e criar. */
async function proxy(request: NextRequest) {
  return proxyToAdminBackend(request, "plans");
}

export const GET = proxy;
export const POST = proxy;
