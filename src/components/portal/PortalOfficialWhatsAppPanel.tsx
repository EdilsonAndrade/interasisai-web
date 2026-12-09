"use client";

import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  Send,
  TriangleAlert,
  Unplug,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { WhatsAppTemplatesManager } from "@/components/whatsapp-templates/WhatsAppTemplatesManager";
import { useClientWhatsAppOfficial } from "@/hooks/useClientWhatsAppOfficial";
import type { WhatsAppOnboardingType } from "@/services/clientPortal";
import { portalTemplatesApi } from "@/services/whatsappTemplates";

const FACEBOOK_SIGNUP_URL = "https://www.facebook.com/r.php";
const ONBOARDING_OPTIONS: WhatsAppOnboardingType[] = ["coexistence", "cloud_api"];
const CHECKLIST = ["facebook", "phone", "card", "company"] as const;
const QUALITY_RATINGS = ["GREEN", "YELLOW", "RED"];
/** Cartão é sempre cadastrado na Meta (Billing Hub); o portal nunca coleta dados de pagamento. */
const META_BILLING_URL = "https://business.facebook.com/billing_hub/payment_settings";
// Passo a passo real da coexistência (EDI-136, testado em 2026-12-07).
const COEXISTENCE_STEPS = ["connect", "portfolio", "number", "qr", "history", "finish"] as const;
const COEXISTENCE_TIPS = ["page", "portfolio", "sms"] as const;

/** WhatsApp Oficial (Meta Cloud API) com passo a passo guiado (EDI-133). */
export function PortalOfficialWhatsAppPanel({
  onSessionExpired,
  showQrWarning = false,
}: {
  onSessionExpired: () => void;
  /** Aviso para desconectar o QR antes; só faz sentido quando o QR está liberado no portal. */
  showQrWarning?: boolean;
}) {
  const t = useTranslations("portal.official");
  const { loading, status, sdkReady, busy, error, testSent, connected, connect, sendTest, disconnect, reload } =
    useClientWhatsAppOfficial(onSessionExpired);
  const [onboardingType, setOnboardingType] = useState<WhatsAppOnboardingType>("coexistence");
  const [testPhone, setTestPhone] = useState("");
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);

  const testPhoneDigits = testPhone.replace(/\D/g, "");
  const testPhoneValid = testPhoneDigits.length >= 10 && testPhoneDigits.length <= 15;

  return (
    <section
      aria-labelledby="portal-official-heading"
      className="space-y-6 rounded-card border border-brand-primary/20 bg-surface-base/60 p-5 backdrop-blur-xl sm:p-7"
    >
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          <h2 id="portal-official-heading" className="text-lg font-bold text-text-strong">
            {t("title")}
          </h2>
        </div>
        <p className="text-sm text-text-weak">{t("subtitle")}</p>
      </header>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-300">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {t(`errors.${error.key}`)}
            {error.detail && <span className="block text-xs text-red-200/80">{error.detail}</span>}
          </span>
          {(error.key === "unavailable" || error.key === "generic") && (
            <button
              type="button"
              onClick={() => void reload()}
              className="inline-flex items-center gap-1 text-brand-primary hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t("retry")}
            </button>
          )}
        </div>
      )}

      {!loading && connected && status && (
        <div className="space-y-5">
          <div className="flex gap-3 rounded-card border border-green-500/30 bg-green-500/10 p-4">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-text-strong">{t("connected.title")}</p>
              {status.display_phone_number && (
                <p className="text-text-body">{t("connected.phone", { phone: status.display_phone_number })}</p>
              )}
              {status.verified_name && (
                <p className="text-text-body">{t("connected.name", { name: status.verified_name })}</p>
              )}
              {status.quality_rating && (
                <p className="text-text-body">
                  {t("connected.quality", {
                    quality: QUALITY_RATINGS.includes(status.quality_rating)
                      ? t(`quality.${status.quality_rating}`)
                      : t("quality.UNKNOWN"),
                  })}
                </p>
              )}
              <p className="text-text-weak">{t("connected.hint")}</p>
            </div>
          </div>

          <div className="flex gap-3 rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm">
            <CreditCard className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div className="space-y-2">
              <p className="text-text-body">{t("billing.notice")}</p>
              <a
                href={META_BILLING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
              >
                {t("billing.link")}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (testPhoneValid) void sendTest(testPhoneDigits);
            }}
          >
            <label htmlFor="official-test-phone" className="text-sm text-text-body">
              {t("test.label")}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="official-test-phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="5511999998888"
                value={testPhone}
                onChange={(event) => setTestPhone(event.target.value)}
                aria-describedby="official-test-hint"
                className="w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-text-strong focus:border-brand-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={!testPhoneValid || busy !== null}
                className="flex items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60"
              >
                {busy === "testing" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                {t("test.submit")}
              </button>
            </div>
            <p id="official-test-hint" className="text-xs text-text-weak">
              {t("test.hint")}
            </p>
            {testSent && (
              <p role="status" className="text-sm text-green-400">
                {t("test.sent")}
              </p>
            )}
          </form>

          {confirmingDisconnect ? (
            <div className="space-y-3">
              <p className="text-sm text-text-body">{t("disconnect.warning")}</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={async () => {
                    await disconnect();
                    setConfirmingDisconnect(false);
                  }}
                  className="flex items-center justify-center gap-2 rounded-card bg-red-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {busy === "disconnecting" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Unplug className="h-4 w-4" aria-hidden="true" />
                  )}
                  {t("disconnect.confirm")}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setConfirmingDisconnect(false)}
                  className="rounded-card border border-border-subtle px-4 py-2.5 text-sm text-text-body"
                >
                  {t("disconnect.cancel")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDisconnect(true)}
              className="flex items-center justify-center gap-2 rounded-card border border-border-subtle px-4 py-2.5 text-sm text-text-body"
            >
              <Unplug className="h-4 w-4" aria-hidden="true" />
              {t("disconnect.button")}
            </button>
          )}

          {/* EDI-140: templates para mensagens fora da janela de 24h (lembretes, confirmações). */}
          <div className="border-t border-border-subtle pt-6">
            <WhatsAppTemplatesManager api={portalTemplatesApi} onSessionExpired={onSessionExpired} />
          </div>
        </div>
      )}

      {!loading && status && !connected && (
        <div className="space-y-6">
          {status.status === "error" && status.error_message && (
            <div className="rounded-card border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-text-body">
              <p className="font-semibold text-text-strong">{t("lastError")}</p>
              <p>{status.error_message}</p>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text-strong">{t("wizard.before.title")}</h3>
            <ul className="space-y-2 text-sm text-text-body">
              {CHECKLIST.map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                  <span>{t(`wizard.before.${item}`)}</span>
                </li>
              ))}
            </ul>
            <a
              href={FACEBOOK_SIGNUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline"
            >
              {t("wizard.before.noFacebook")}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-text-strong">{t("wizard.type.title")}</legend>
            {ONBOARDING_OPTIONS.map((option) => (
              <label
                key={option}
                className={`flex cursor-pointer gap-3 rounded-card border p-4 text-sm ${
                  onboardingType === option ? "border-brand-primary bg-brand-primary/10" : "border-border-subtle"
                }`}
              >
                <input
                  type="radio"
                  name="official-onboarding-type"
                  value={option}
                  checked={onboardingType === option}
                  onChange={() => setOnboardingType(option)}
                  className="mt-1 accent-brand-primary"
                />
                <span className="space-y-1">
                  <span className="block font-semibold text-text-strong">{t(`wizard.type.${option}.label`)}</span>
                  <span className="block text-text-weak">{t(`wizard.type.${option}.description`)}</span>
                </span>
              </label>
            ))}
            {showQrWarning && <p className="text-xs text-text-weak">{t("wizard.type.qrWarning")}</p>}
          </fieldset>

          {onboardingType === "coexistence" && (
            <div className="space-y-3 rounded-card border border-brand-primary/20 bg-brand-primary/5 p-4 text-sm">
              <h3 className="text-sm font-semibold text-text-strong">{t("wizard.coexistence.title")}</h3>
              <p className="flex gap-2 text-text-body">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <span>{t("wizard.coexistence.requirement")}</span>
              </p>
              <ol className="list-decimal space-y-1.5 pl-5 text-text-body">
                {COEXISTENCE_STEPS.map((step) => (
                  <li key={step}>{t(`wizard.coexistence.steps.${step}`)}</li>
                ))}
              </ol>
              <details className="text-text-body">
                <summary className="cursor-pointer font-semibold text-text-strong">
                  {t("wizard.coexistence.tips.title")}
                </summary>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  {COEXISTENCE_TIPS.map((tip) => (
                    <li key={tip}>{t(`wizard.coexistence.tips.${tip}`)}</li>
                  ))}
                </ul>
              </details>
              <p className="text-xs text-text-weak">{t("wizard.coexistence.keepAlive")}</p>
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={!sdkReady || busy !== null}
              onClick={() => void connect(onboardingType)}
              className="flex w-full items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-3 text-sm font-semibold text-text-inverse transition-transform hover:scale-[1.02] disabled:opacity-60 sm:w-auto"
            >
              {busy === "connecting" || busy === "finishing" || !sdkReady ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {busy === "finishing" ? t("wizard.finishing") : t("wizard.connect")}
            </button>
            {busy === "connecting" && (
              <p role="status" className="text-xs text-text-weak">
                {t("wizard.inProgress")}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
