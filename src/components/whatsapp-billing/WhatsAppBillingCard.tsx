"use client";

import { CheckCircle2, Copy, CreditCard, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useWhatsAppBilling } from "@/hooks/useWhatsAppBilling";
import { getPortalWhatsAppBilling } from "@/services/whatsappBilling";
import { BillingGuide } from "./BillingGuide";

const META_ORIGIN = "https://business.facebook.com/";
/** Usado quando a nossa API não respondeu e não sabemos qual é a conta. */
const META_BILLING_HOME = "https://business.facebook.com/billing_hub/payment_settings";

/** Nome e identificação da conta, para o cliente achar a certa na lista da Meta. */
function AccountToFind({ name, id }: { name: string | null; id: string }) {
  const t = useTranslations("portal.official.billing.account");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
    } catch {
      setCopied(false); // sem permissão: a identificação está na tela para copiar à mão
    }
  };

  return (
    <div className="text-text-body">
      {name && <p>{t("name", { name })}</p>}
      <p className="flex flex-wrap items-center gap-x-3">
        <span>{t("id", { id })}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1 text-brand-primary hover:underline"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied ? t("copied") : t("copy")}
        </button>
      </p>
    </div>
  );
}

/** Situação do cartão na Meta, no portal do cliente (EDI-161). O portal nunca coleta dados de pagamento. */
export function WhatsAppBillingCard({ onSessionExpired }: { onSessionExpired: () => void }) {
  const t = useTranslations("portal.official.billing");
  const locale = useLocale();
  const { loading, checking, billing, errorStatus, paymentStatus, lastFailureAt, recheck } =
    useWhatsAppBilling(getPortalWhatsAppBilling);

  const sessionExpired = errorStatus === 401 || errorStatus === 403;
  useEffect(() => {
    if (sessionExpired) onSessionExpired();
  }, [sessionExpired, onSessionExpired]);

  if (sessionExpired) return null;
  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-text-body">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {t("loading")}
      </p>
    );
  }

  const configured = paymentStatus === "configured";
  const needsAction = !configured || lastFailureAt !== null;
  const billingUrl = billing?.billing_url.startsWith(META_ORIGIN) ? billing.billing_url : META_BILLING_HOME;

  return (
    <div className="space-y-3">
      {lastFailureAt && (
        <div role="alert" className="flex gap-3 rounded-card border border-red-500/30 bg-red-500/10 p-4 text-sm">
          <TriangleAlert className="h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-text-strong">{t("failure.title")}</p>
            <p className="text-text-body">
              {t("failure.description", {
                date: new Date(lastFailureAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }),
              })}
            </p>
          </div>
        </div>
      )}

      <div
        className={`flex gap-3 rounded-card border p-4 text-sm ${
          configured ? "border-green-500/30 bg-green-500/10" : "border-amber-400/30 bg-amber-400/10"
        }`}
      >
        {configured ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" aria-hidden="true" />
        ) : (
          <CreditCard className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
        )}
        <div className="space-y-2">
          <p className="font-semibold text-text-strong">{t(`${paymentStatus}.title`)}</p>
          <p className="text-text-body">{t(`${paymentStatus}.description`)}</p>
          {needsAction && billing && <AccountToFind name={billing.account_name} id={billing.account_id} />}
          {needsAction && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={billingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
              >
                {t("link")}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={recheck}
                disabled={checking}
                className="inline-flex items-center gap-1 text-brand-primary hover:underline disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
                {t("recheck")}
              </button>
            </div>
          )}
          {needsAction && <BillingGuide />}
        </div>
      </div>
    </div>
  );
}
