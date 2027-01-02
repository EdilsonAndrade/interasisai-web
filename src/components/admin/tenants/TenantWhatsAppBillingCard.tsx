"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { useCallback } from "react";
import { useWhatsAppBilling } from "@/hooks/useWhatsAppBilling";
import { getTenantWhatsAppBilling } from "@/services/whatsappBilling";

const STATUS_LABELS = {
  configured: { text: "Cartão cadastrado", className: "text-green-400" },
  missing: { text: "Falta cadastrar o cartão", className: "text-amber-400" },
  unknown: { text: "Não foi possível verificar o cartão", className: "text-text-body" },
} as const;

/** Situação do cartão da Meta no WhatsApp Oficial do tenant (EDI-161), só leitura. */
export function TenantWhatsAppBillingCard({ tenantId }: { tenantId: string }) {
  const load = useCallback(() => getTenantWhatsAppBilling(tenantId), [tenantId]);
  const { loading, checking, billing, errorStatus, paymentStatus, lastFailureAt, recheck } = useWhatsAppBilling(load);

  // Sem WhatsApp Oficial conectado não há cartão para mostrar.
  if (loading || errorStatus === 404) return null;

  const label = STATUS_LABELS[paymentStatus];

  return (
    <section
      aria-labelledby={`tenant-whatsapp-billing-heading-${tenantId}`}
      className="space-y-3 rounded-card border border-border-subtle bg-surface-base/60 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id={`tenant-whatsapp-billing-heading-${tenantId}`}
          className="text-xs font-semibold uppercase text-text-muted"
        >
          WhatsApp Oficial: cartão na Meta
        </h3>
        <button
          type="button"
          onClick={recheck}
          disabled={checking}
          className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline disabled:opacity-60"
        >
          {checking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Verificar de novo
        </button>
      </div>

      <p className={`text-sm font-semibold ${label.className}`}>{label.text}</p>

      {billing && (
        <p className="text-sm text-text-body">
          {billing.account_name && <span className="block">{billing.account_name}</span>}
          <span className="block text-text-weak">Identificação da conta: {billing.account_id}</span>
        </p>
      )}

      {lastFailureAt && (
        <p role="alert" className="text-sm text-red-300">
          A Meta recusou uma mensagem por falta de pagamento em{" "}
          {new Date(lastFailureAt).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}.
        </p>
      )}
    </section>
  );
}
