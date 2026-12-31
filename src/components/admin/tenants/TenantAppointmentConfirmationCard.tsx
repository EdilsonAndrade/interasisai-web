"use client";

import { useMemo } from "react";
import { AppointmentConfirmationManager } from "@/components/appointment-confirmation/AppointmentConfirmationManager";
import { adminConfirmationApi } from "@/services/appointmentConfirmation";
import { adminTemplatesApi } from "@/services/whatsappTemplates";

/** Confirmação automática de agendamento do tenant (EDI-141): mesma tela do portal. */
export function TenantAppointmentConfirmationCard({ tenantId }: { tenantId: string }) {
  const api = useMemo(() => adminConfirmationApi(tenantId), [tenantId]);
  const templatesApi = useMemo(() => adminTemplatesApi(tenantId), [tenantId]);
  return <AppointmentConfirmationManager api={api} templatesApi={templatesApi} />;
}
