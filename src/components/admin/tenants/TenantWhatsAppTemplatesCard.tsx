"use client";

import { useMemo } from "react";
import { WhatsAppTemplatesManager } from "@/components/whatsapp-templates/WhatsAppTemplatesManager";
import { adminTemplatesApi } from "@/services/whatsappTemplates";

/** Templates do WhatsApp Oficial do tenant (EDI-140), para deixar tudo pronto na implantação. */
export function TenantWhatsAppTemplatesCard({ tenantId }: { tenantId: string }) {
  const api = useMemo(() => adminTemplatesApi(tenantId), [tenantId]);
  return (
    <div className="rounded-card border border-border-subtle bg-surface-base/60 p-4">
      <WhatsAppTemplatesManager api={api} />
    </div>
  );
}
