"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { CONNECT_CUSTOM_OFFER, CONNECT_PLANS, formatBrl, recommendPlan, type ConnectNeed } from "./connectPlans";

const MIN_VOLUME = 50;
const MAX_VOLUME = 4000;
const VOLUME_STEP = 50;
const NEED_OPTIONS: ConnectNeed[] = ["answers", "schedule", "activeSchedule", "integration"];
const CHANNEL_OPTIONS = ["both", "wa"] as const;

const fieldClass =
  "min-h-[48px] w-full rounded-xl border border-border-subtle bg-surface-page px-3 font-semibold text-text-strong focus:border-brand-primary focus:outline-none";

/** "Qual plano combina com você?" — recomenda pelo volume e pelo que a IA precisa fazer (EDI-145). */
export default function ConnectPlanCalculator() {
  const t = useTranslations("connect");
  const locale = useLocale();
  const [volume, setVolume] = useState(200);
  const [need, setNeed] = useState<ConnectNeed>("answers");
  const [channels, setChannels] = useState<(typeof CHANNEL_OPTIONS)[number]>("both");

  const recommendation = recommendPlan(volume, need);
  const plan = CONNECT_PLANS.find((item) => item.id === recommendation.planId);
  const name = plan ? t(`plans.items.${plan.id}.name`) : t("plans.custom.name");
  const summary = plan
    ? t("plans.summary", { price: formatBrl(plan.monthlyPriceCents), setup: formatBrl(plan.setupFeeCents) })
    : t("plans.custom.summary", {
        price: formatBrl(CONNECT_CUSTOM_OFFER.monthlyPriceCents),
        setup: formatBrl(CONNECT_CUSTOM_OFFER.projectFromCents),
      });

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
          <label htmlFor="connect-need" className="mb-2 block text-sm font-bold text-text-strong">
            {t("calculator.needLabel")}
          </label>
          <select
            id="connect-need"
            value={need}
            onChange={(event) => setNeed(event.target.value as ConnectNeed)}
            className={fieldClass}
          >
            {NEED_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t(`calculator.needOptions.${option}`)}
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
        <p className="mt-2 text-2xl font-extrabold text-text-strong">{name}</p>
        <p className="mt-1 text-text-strong">{summary}</p>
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
