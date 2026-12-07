"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ChatBubble, type ChatMessage } from "./ChatBubble";

type Scenario = "bad" | "good";

const REVEAL_INTERVAL_MS = 450;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** "A mesma conversa, dois desfechos": alterna chatbot comum × Connect e reexibe a conversa (EDI-145). */
export default function ConnectDemoToggle() {
  const t = useTranslations("connect.demo");
  const [scenario, setScenario] = useState<Scenario>("good");
  const [run, setRun] = useState(0);
  const [visible, setVisible] = useState(Number.POSITIVE_INFINITY);

  const messages = t.raw(`scenarios.${scenario}.messages`) as ChatMessage[];

  // A primeira renderização mostra a conversa inteira (SEO e sem JS); a revelação
  // mensagem a mensagem só acontece depois de um clique.
  useEffect(() => {
    if (visible >= messages.length) return;
    const timer = window.setTimeout(() => setVisible((count) => count + 1), REVEAL_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [visible, messages.length]);

  const restart = (next: Scenario) => {
    setScenario(next);
    setRun((value) => value + 1);
    setVisible(prefersReducedMotion() ? Number.POSITIVE_INFINITY : 1);
  };

  const good = scenario === "good";

  return (
    <div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div
          role="group"
          aria-label={t("toggleAriaLabel")}
          className="inline-flex flex-wrap gap-1 rounded-full border border-border-subtle bg-surface-subtle p-1"
        >
          <button
            type="button"
            aria-pressed={!good}
            onClick={() => restart("bad")}
            className={`min-h-[44px] rounded-full px-5 text-sm font-bold ${
              !good ? "bg-red-500/15 text-red-600 dark:text-red-300" : "text-text-body"
            }`}
          >
            {t("toggleBad")}
          </button>
          <button
            type="button"
            aria-pressed={good}
            onClick={() => restart("good")}
            className={`min-h-[44px] rounded-full px-5 text-sm font-bold ${
              good ? "bg-brand-primary text-text-inverse" : "text-text-body"
            }`}
          >
            {t("toggleGood")}
          </button>
        </div>
        <button
          type="button"
          onClick={() => restart(scenario)}
          className="min-h-[44px] rounded-full border border-border-subtle px-4 text-sm font-semibold text-text-body hover:border-brand-primary hover:text-brand-primary"
        >
          {t("replay")}
        </button>
      </div>

      <div className="mt-6 overflow-hidden rounded-card border border-border-subtle bg-surface-page">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="font-bold text-text-strong">{t(`scenarios.${scenario}.title`)}</span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              good ? "bg-brand-primary-soft text-brand-primary" : "bg-red-500/15 text-red-600 dark:text-red-300"
            }`}
          >
            {t(`scenarios.${scenario}.badge`)}
          </span>
        </div>
        <div className="grid min-h-[340px] content-start gap-2 bg-[#ece5dd] p-4 dark:bg-[#0f1d17]" aria-live="polite">
          {messages.slice(0, visible).map((message, index) => (
            <ChatBubble key={`${scenario}-${run}-${index}`} message={message} highlight={good && message.who === "bot"} />
          ))}
        </div>
        <div className="px-5 py-4 text-sm">
          <p className="font-bold text-text-strong">{t(`scenarios.${scenario}.verdictTitle`)}</p>
          <p className="mt-1 text-text-body">{t(`scenarios.${scenario}.verdictText`)}</p>
        </div>
      </div>
    </div>
  );
}
