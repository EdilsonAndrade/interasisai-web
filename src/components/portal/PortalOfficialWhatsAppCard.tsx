import { BadgeCheck } from "lucide-react";
import { useTranslations } from "next-intl";

/** Placeholder da Fase 2 (EDI-133): conexão do WhatsApp Oficial via Embedded Signup da Meta. */
export function PortalOfficialWhatsAppCard() {
  const t = useTranslations("portal.official");

  return (
    <section
      aria-labelledby="portal-official-heading"
      className="space-y-2 rounded-card border border-dashed border-border-subtle bg-surface-base/40 p-5 opacity-80 sm:p-7"
    >
      <div className="flex flex-wrap items-center gap-3">
        <BadgeCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
        <h2 id="portal-official-heading" className="text-lg font-bold text-text-strong">
          {t("title")}
        </h2>
        <span className="rounded-full bg-brand-primary/15 px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
          {t("badge")}
        </span>
      </div>
      <p className="text-sm text-text-weak">{t("description")}</p>
    </section>
  );
}
