"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export const BILLING_GUIDE_STEPS = ["accounts", "account", "add", "card"] as const;
export type BillingGuideStep = (typeof BILLING_GUIDE_STEPS)[number];

// Dados fictícios: nunca usar os de um cliente real.
const EXAMPLE_ID = "000000000000000";
const EXAMPLE_CARD = "•••• •••• •••• 0000";

const INK = "#1c2b33";
const MUTED = "#65727a";
const LINE = "#d5dbe0";
const META_BLUE = "#0064e0";

/** Desenhos simplificados das telas da Meta (EDI-161). Os textos vêm das traduções. */
export function BillingGuideIllustration({ step }: { step: BillingGuideStep }) {
  const t = useTranslations("portal.official.billing.guide");
  const label = (key: string) => t(`screen.${key}`);

  const drawings: Record<BillingGuideStep, ReactNode> = {
    accounts: (
      <>
        <text x="16" y="56" fontSize="11" fill={MUTED}>
          {label("adAccounts")}
        </text>
        <text x="160" y="56" fontSize="11" fontWeight="700" fill={META_BLUE}>
          {label("messagingAccounts")}
        </text>
        <line x1="0" x2="320" y1="68" y2="68" stroke={LINE} />
        <line x1="160" x2="290" y1="68" y2="68" stroke={META_BLUE} strokeWidth="3" />
        <rect x="16" y="84" width="288" height="44" rx="6" fill="#eef4ff" stroke={META_BLUE} />
        <text x="28" y="103" fontSize="11" fontWeight="700" fill={INK}>
          {label("company")}
        </text>
        <text x="28" y="119" fontSize="10" fill={MUTED}>
          ID: {EXAMPLE_ID}
        </text>
      </>
    ),
    account: (
      <>
        <text x="16" y="62" fontSize="13" fontWeight="700" fill={INK}>
          {label("company")}
        </text>
        <text x="16" y="80" fontSize="10" fill={MUTED}>
          {label("whatsappAccount")}
        </text>
        <rect x="16" y="94" width="170" height="26" rx="6" fill="#eef4ff" stroke={META_BLUE} />
        <text x="26" y="111" fontSize="11" fill={INK}>
          ID: {EXAMPLE_ID}
        </text>
      </>
    ),
    add: (
      <>
        <text x="16" y="62" fontSize="12" fontWeight="700" fill={INK}>
          {label("paymentMethods")}
        </text>
        <rect x="16" y="76" width="288" height="1" fill={LINE} />
        <rect x="16" y="92" width="210" height="32" rx="6" fill={META_BLUE} />
        <text x="121" y="112" fontSize="11" fontWeight="700" fill="#ffffff" textAnchor="middle">
          {label("addPayment")}
        </text>
      </>
    ),
    card: (
      <>
        <text x="16" y="54" fontSize="11" fill={MUTED}>
          {label("cardNumber")}
        </text>
        <rect x="16" y="62" width="288" height="28" rx="6" fill="#ffffff" stroke={LINE} />
        <text x="28" y="80" fontSize="12" fill={INK}>
          {EXAMPLE_CARD}
        </text>
        <rect x="204" y="104" width="100" height="28" rx="6" fill={META_BLUE} />
        <text x="254" y="122" fontSize="11" fontWeight="700" fill="#ffffff" textAnchor="middle">
          {label("save")}
        </text>
      </>
    ),
  };

  return (
    <svg
      role="img"
      aria-label={t(`alt.${step}`)}
      viewBox="0 0 320 148"
      className="w-full max-w-sm rounded-card border border-border-subtle"
    >
      <rect width="320" height="148" fill="#ffffff" />
      <rect width="320" height="32" fill="#f1f4f7" />
      <text x="16" y="21" fontSize="11" fontWeight="700" fill={INK}>
        {label("header")}
      </text>
      {drawings[step]}
    </svg>
  );
}
