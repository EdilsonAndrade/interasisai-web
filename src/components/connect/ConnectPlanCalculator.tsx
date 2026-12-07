"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { CONNECT_PLANS, formatBrl, recommendPlan, type IntegrationNeed } from "./connectPlans";

const MIN_VOLUME = 50;
const MAX_VOLUME = 4000;
const VOLUME_STEP = 50;
const INTEGRATION_OPTIONS: IntegrationNeed[] = ["none", "crm", "full"];
const CHANNEL_OPTIONS = ["both", "wa"] as const;

const fieldClass =
  "min-h-[48px] w-full rounded-xl border border-border-subtle bg-surface-page px-3 font-semibold text-text-strong focus:border-brand-primary focus:outline-none";

/** "Qual plano combina com o seu volume?" — recomenda pelo volume e pela integração (EDI-145). */
export default function ConnectPlanCalculator() {
  const t = useTranslations("connect");
  const locale = useLocale();
  const [volume, setVolume] = useState(400);
  const [integration, setIntegration] = useState<IntegrationNeed>("none");
  const [channels, setChannels] = useState<(typeof CHANNEL_OPTIONS)[number]>("both");

  const recommendation = recommendPlan(volume, integration);
  const plan = CONNECT_PLANS.find((item) => item.id === recommendation.planId)!;
  const price = formatBrl(plan.monthlyPriceCents);
  const setup = formatBrl(plan.setupFeeCents);

  return (
    <div id="calculadora" className="mt-10 grid gap-8 rounded-card border border-border-subtle bg-surface-base p-6 shadow-card sm:p-9 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-bold text-text-strong">{t("calculator.title")}</h3>
          <p className="mt-1 text-sm text-text-body">{t("calculator.sub")}</p>
        </div>
        <div>
          <label htmlFor="connect-volume" className="block text-sm font-bold text-text-strong">
            {t("calculator.volumeLabel")}{" "}
            <output htmlFor="connect-volume" className="text-brand-primary">
              {volume.toLocaleString(locale)}
            </output>
          </label>
          <input
            id="connect-volume"
            type="range"
            min={MIN_VOLUME}
            max={MAX_VOLUME}
            step={VOLUME_STEP}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            className="mt-2 min-h-[44px] w-full accent-[rgb(var(--color-brand-primary))]"
          />
        </div>
        <div>
          <label htmlFor="connect-integration" className="mb-2 block text-sm font-bold text-text-strong">
            {t("calculator.integrationLabel")}
          </label>
          <select
            id="connect-integration"
            value={integration}
            onChange={(event) => setIntegration(event.target.value as IntegrationNeed)}
            className={fieldClass}
          >
            {INTEGRATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t(`calculator.integrationOptions.${option}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="connect-channels" className="mb-2 block text-sm font-bold text-text-strong">
            {t("calculator.channelsLabel")}
          </label>
          <select
            id="connect-channels"
            value={channels}
            onChange={(event) => setChannels(event.target.value as (typeof CHANNEL_OPTIONS)[number])}
            className={fieldClass}
          >
            {CHANNEL_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t(`calculator.channelOptions.${option}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-card bg-surface-subtle p-6" aria-live="polite">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-primary">{t("calculator.resultLabel")}</p>
        <p className="mt-2 text-2xl font-extrabold text-text-strong">{t(`plans.items.${plan.id}.name`)}</p>
        <p className="mt-1 text-text-strong">
          {plan.custom
            ? t("plans.summaryCustom", { price, setup })
            : t("plans.summary", { price, setup })}
        </p>
        <p className="mt-3 text-sm text-text-body">{t(`calculator.reasons.${recommendation.reason}`)}</p>
        <a
          href="#planos"
          className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-full bg-brand-primary px-6 text-sm font-bold text-text-inverse hover:bg-brand-primary-hover"
        >
          {t("calculator.seeDetails")}
        </a>
      </div>
    </div>
  );
}
