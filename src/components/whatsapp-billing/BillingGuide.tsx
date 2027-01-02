"use client";

import { ExternalLink, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { BILLING_GUIDE_STEPS, BillingGuideIllustration } from "./BillingGuideIllustrations";

/** Abre em "Contas de anúncios": por isso a etapa de trocar para as contas de mensagens. */
const META_ACCOUNTS_URL = "https://business.facebook.com/latest/billing_hub/accounts/";

/** Passo a passo para cadastrar o cartão na conta certa da Meta (EDI-161). */
export function BillingGuide() {
  const t = useTranslations("portal.official.billing.guide");

  return (
    <details className="text-text-body">
      <summary className="cursor-pointer font-semibold text-text-strong">{t("title")}</summary>
      <div className="mt-3 space-y-4">
        <p className="flex gap-2">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>{t("adAccountWarning")}</span>
        </p>
        <p>
          {t("intro")}{" "}
          <a
            href={META_ACCOUNTS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-brand-primary hover:underline"
          >
            {t("accountsLink")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </p>
        <ol className="list-decimal space-y-4 pl-5">
          {BILLING_GUIDE_STEPS.map((step) => (
            <li key={step} className="space-y-2">
              <p>{t(`steps.${step}`)}</p>
              <BillingGuideIllustration step={step} />
            </li>
          ))}
          <li>{t("steps.back")}</li>
        </ol>
        <p className="text-xs text-text-weak">{t("portfolioNote")}</p>
      </div>
    </details>
  );
}
