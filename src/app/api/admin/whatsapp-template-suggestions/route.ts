import type { NextRequest } from "next/server";
import { proxyToAdminBackend } from "@/lib/adminBackendProxy";

/** Modelos sugeridos de template do WhatsApp (EDI-140), para pré-preencher o formulário. */
export async function GET(request: NextRequest) {
  return proxyToAdminBackend(request, "whatsapp-template-suggestions");
}
