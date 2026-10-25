"use client";

import Image from "next/image";
import { CheckCircle2, Loader2, QrCode, RefreshCw, TriangleAlert, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useClientWhatsAppQr } from "@/hooks/useClientWhatsAppQr";

export function PortalWhatsAppQrPanel({ onSessionExpired }: { onSessionExpired: () => void }) {
  const t = useTranslations("portal.whatsapp");
  const { loading, status, qrCode, busy, error, connect, disconnect, reload } =
    useClientWhatsAppQr(onSessionExpired);
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);

  const state = status?.state ?? "not_created";
  const connected = state === "open";
  const waitingScan = state === "connecting";

  return (
    <section
      aria-labelledby="portal-whatsapp-heading"
      className="space-y-6 rounded-card border border-brand-primary/20 bg-surface-base/60 p-5 backdrop-blur-xl sm:p-7"
    >
      <header className="space-y-1">
        <h2 id="portal-whatsapp-heading" className="text-lg font-bold text-text-strong">
          {t("heading")}
        </h2>
        <p className="text-sm text-text-weak">{t("subtitle")}</p>
      </header>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      ) : (
        <p className="text-sm text-text-body" role="status">
          <span
            className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${connected ? "bg-green-500" : waitingScan ? "bg-amber-400" : "bg-gray-400"}`}
            aria-hidden="true"
          />
          {t(`state.${state}`)}
        </p>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-300">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t("error")}
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex items-center gap-1 text-brand-primary hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {!loading && connected && (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-card border border-green-500/30 bg-green-500/10 p-4">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-text-strong">{t("connectedTitle")}</p>
              {status?.phone_number && (
                <p className="text-text-body">{t("connectedAs", { phone: status.phone_number })}</p>
              )}
              <p className="text-text-weak">{t("connectedHint")}</p>
            </div>
          </div>

          {confirmingDisconnect ? (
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
                {busy === "disconnecting" ? t("disconnecting") : t("disconnectConfirm")}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setConfirmingDisconnect(false)}
                className="rounded-card border border-border-subtle px-4 py-2.5 text-sm text-text-body"
              >
                {t("disconnectCancel")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDisconnect(true)}
              className="flex items-center justify-center gap-2 rounded-card border border-border-subtle px-4 py-2.5 text-sm text-text-body"
            >
              <Unplug className="h-4 w-4" aria-hidden="true" />
              {t("disconnect")}
            </button>
          )}
        </div>
      )}

      {!loading && !connected && (
        <div className="space-y-5">
          {waitingScan ? (
            <div className="space-y-3">
              <div
                className="mx-auto flex min-h-[300px] max-w-[320px] items-center justify-center rounded-card border border-brand-primary/20 bg-white p-4"
                aria-live="polite"
              >
                {qrCode ? (
                  <Image
                    src={qrCode}
                    alt={t("qrAlt")}
                    width={280}
                    height={280}
                    unoptimized
                    className="h-auto w-full max-w-[280px]"
                  />
                ) : (
                  <p className="flex items-center gap-2 text-sm text-gray-700">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    {t("generating")}
                  </p>
                )}
              </div>
              <p className="text-center text-xs text-text-weak">{t("autoRefresh")}</p>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void connect()}
              className="flex w-full items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-3 text-sm font-semibold text-text-inverse transition-transform hover:scale-[1.02] disabled:opacity-60 sm:w-auto"
            >
              {busy === "connecting" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <QrCode className="h-4 w-4" aria-hidden="true" />
              )}
              {busy === "connecting" ? t("generating") : t("connectButton")}
            </button>
          )}

          <ol className="space-y-3 text-sm text-text-body">
            <li className="flex gap-3">
              <strong className="text-brand-primary">1.</strong>
              <span>{t("steps.one")}</span>
            </li>
            <li className="flex gap-3">
              <strong className="text-brand-primary">2.</strong>
              <span>{t("steps.two")}</span>
            </li>
            <li className="flex gap-3">
              <strong className="text-brand-primary">3.</strong>
              <span>{t("steps.three")}</span>
            </li>
          </ol>
        </div>
      )}
    </section>
  );
}
