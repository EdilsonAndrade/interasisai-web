import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ChatBubble, type ChatMessage } from "./ChatBubble";
import ConnectDemoToggle from "./ConnectDemoToggle";
import ConnectPlanCalculator from "./ConnectPlanCalculator";
import { CONNECT_CUSTOM_OFFER, CONNECT_PLANS, formatBrl, whatsappLink } from "./connectPlans";
import { renderRichText } from "./renderRichText";

// Demos ao vivo em /[locale]/demo/<slug> (src/lib/demoTenants.ts), listadas abaixo dos segmentos.
const DEMO_SLUGS = ["clinica", "escola", "buffet", "imob", "rh", "estacio"] as const;
const LIVE_DEMO_SLUG = "clinica";
const NAV_ITEMS = [
  { id: "demonstracao", key: "demo" },
  { id: "segmentos", key: "segments" },
  { id: "como-funciona", key: "how" },
  { id: "comparativo", key: "compare" },
  { id: "planos", key: "plans" },
  { id: "perguntas", key: "faq" },
] as const;

type Numbered = { num: string; title: string; text: string };
type Segment = Numbered & { id: string };
type TitledText = { title: string; text: string };

const bold = (chunks: ReactNode) => <strong className="font-bold text-text-strong">{chunks}</strong>;
const primaryButton =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-bold text-text-inverse transition-transform hover:bg-brand-primary-hover active:scale-[0.98]";
const ghostButton =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-border-subtle px-6 text-sm font-bold text-text-strong hover:border-brand-primary hover:text-brand-primary";

function SectionHeading({ label, title, sub, center = false }: { label: string; title: string; sub?: string; center?: boolean }) {
  return (
    <div className={center ? "text-center" : undefined}>
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-primary">{label}</p>
      <h2 className={`max-w-3xl text-3xl font-extrabold text-text-strong sm:text-4xl ${center ? "mx-auto" : ""}`}>{title}</h2>
      {sub && <p className={`mt-4 max-w-2xl text-base text-text-body sm:text-lg ${center ? "mx-auto" : ""}`}>{sub}</p>}
    </div>
  );
}

function Check({ off = false }: { off?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 grid h-[22px] w-[22px] flex-none place-items-center rounded-full bg-surface-subtle text-xs font-extrabold ${
        off ? "text-text-body" : "text-brand-primary"
      }`}
    >
      {off ? "—" : "✓"}
    </span>
  );
}

/** Página de vendas do InterasisAI Connect (EDI-145), convertida do HTML do Muse para o visual do site. */
export default function ConnectSalesPage() {
  const t = useTranslations("connect");
  const locale = useLocale();
  const testLink = whatsappLink(t("whatsapp.testMessage"));
  const demoHref = (slug: string) => `/${locale}/demo/${slug}`;

  const segments = t.raw("segments.items") as Segment[];
  const pains = t.raw("pains.items") as Numbered[];
  const howSteps = t.raw("how.steps") as TitledText[];
  const startSteps = t.raw("steps.items") as TitledText[];
  const compareRows = t.raw("compare.rows") as { criterion: string; common: string; connect: string }[];
  const planRules = t.raw("plans.rules") as string[];
  const faq = t.raw("faq.items") as { question: string; answer: string }[];
  const phoneMessages = t.raw("hero.phone.messages") as ChatMessage[];

  return (
    <div className="pb-20">
      {/* HERO */}
      <section className="bg-[radial-gradient(900px_480px_at_85%_-10%,rgb(var(--color-brand-primary)/0.14),transparent_60%)] pb-16 pt-10 sm:pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <nav aria-label={t("nav.ariaLabel")} className="-mx-4 mb-10 overflow-x-auto px-4">
            <ul className="flex w-max gap-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="inline-flex min-h-[40px] items-center rounded-full border border-border-subtle bg-surface-base px-4 text-sm font-semibold text-text-body hover:border-brand-primary hover:text-brand-primary"
                  >
                    {t(`nav.${item.key}`)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface-base px-4 py-2 text-sm font-bold text-text-body">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-primary shadow-[0_0_0_4px_rgb(var(--color-brand-primary)/0.2)]" />
                {t("hero.pill")}
              </span>
              <h1 className="mb-4 mt-6 text-4xl font-extrabold leading-tight text-text-strong sm:text-5xl">
                {t.rich("hero.title", { em: (chunks) => <em className="not-italic text-brand-primary">{chunks}</em> })}
              </h1>
              <p className="max-w-xl text-lg text-text-body">{t("hero.lead")}</p>

              <div aria-label={t("hero.trainedAriaLabel")} className="mt-5 max-w-xl rounded-2xl border border-border-subtle bg-surface-base px-5 pb-2 pt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">{t("hero.trainedTitle")}</p>
                <ul>
                  {(t.raw("hero.trained") as { label: string; value: string }[]).map((item) => (
                    <li key={item.label} className="grid gap-1 border-t border-border-subtle py-2.5 first:border-t-0 sm:grid-cols-[132px_1fr] sm:gap-3">
                      <span className="text-sm font-bold text-text-strong">{item.label}</span>
                      <span className="text-sm text-text-body">{item.value}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-5 max-w-xl text-text-strong">{t.rich("hero.outcome", { b: bold })}</p>
              <ul aria-label={t("hero.guaranteesAriaLabel")} className="mt-4 flex max-w-xl flex-wrap gap-2">
                {(t.raw("hero.guarantees") as string[]).map((item) => (
                  <li key={item} className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1.5 text-sm font-bold text-text-strong">
                    <span aria-hidden="true" className="text-brand-primary">✓</span>
                    {item}
                  </li>
                ))}
              </ul>

              <div className="my-7 flex flex-wrap gap-3">
                <a href={testLink} target="_blank" rel="noopener noreferrer" className={primaryButton}>
                  {t("hero.ctaTest")}
                </a>
                <a href="#planos" className={ghostButton}>
                  {t("hero.ctaPlans")}
                </a>
                <a href="#demonstracao" className={ghostButton}>
                  {t("hero.ctaDemo")}
                </a>
              </div>
              <p className="max-w-xl text-sm text-text-body">{t("hero.note")}</p>
              <ul className="mt-5 grid gap-2.5">
                {(t.raw("hero.points") as string[]).map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm font-semibold text-text-strong">
                    <Check />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="flex justify-center">
                <div aria-label={t("hero.phone.ariaLabel")} className="w-full max-w-[380px] rounded-[38px] bg-[#0b1410] p-2.5 shadow-card">
                  <div className="overflow-hidden rounded-[30px] bg-[#ece5dd] dark:bg-[#0f1d17]">
                    <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3.5 text-white">
                      <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-white font-extrabold text-[#075e54]">
                        {t("hero.phone.avatar")}
                      </span>
                      <div>
                        <b className="block text-[0.95rem] leading-tight">{t("hero.phone.name")}</b>
                        <span className="text-xs opacity-85">{t("hero.phone.status")}</span>
                      </div>
                    </div>
                    <div className="grid min-h-[380px] content-start gap-2 px-3.5 pb-2.5 pt-4">
                      {phoneMessages.map((message, index) => (
                        <ChatBubble
                          key={index}
                          message={message}
                          highlight={message.who === "bot"}
                          tag={index === 1 ? t("hero.phone.tag") : undefined}
                        />
                      ))}
                    </div>
                    <div className="flex gap-2 px-3.5 pb-4 pt-2.5">
                      <span className="flex-1 rounded-full bg-white px-4 py-2.5 text-sm text-[#888] dark:bg-[#1c2f26] dark:text-[#9db4a7]">
                        {t("hero.phone.input")}
                      </span>
                      <span aria-hidden="true" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-[#00a884] text-white">
                        ➤
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-center text-sm font-semibold text-text-body">{t("hero.phone.caption")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* DEMO */}
      <section id="demonstracao" className="scroll-mt-24 border-y border-border-subtle bg-surface-base py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("demo.label")} title={t("demo.title")} sub={t("demo.sub")} />
          <div className="mt-2 grid items-start gap-8 lg:grid-cols-2">
            <ConnectDemoToggle />
            <div className="lg:pt-[72px]">
              <h3 className="mb-3 text-xl font-bold text-text-strong">{t("demo.whyTitle")}</h3>
              {(t.raw("demo.why") as string[]).map((paragraph) => (
                <p key={paragraph.slice(0, 32)} className="mb-4 text-text-body">
                  {renderRichText(paragraph)}
                </p>
              ))}
              <div className="mt-6 rounded-card border border-brand-primary/30 bg-brand-primary-soft/40 p-5">
                <p className="text-sm text-text-strong">{t("demo.tryLiveHint")}</p>
                <Link href={demoHref(LIVE_DEMO_SLUG)} className={`${primaryButton} mt-4`}>
                  {t("demo.tryLive")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SEGMENTOS */}
      <section id="segmentos" className="scroll-mt-24 pb-2 pt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("segments.label")} title={t("segments.title")} sub={t("segments.sub")} />
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {segments.map((segment) => (
              <article key={segment.id} className="flex flex-col rounded-card border border-border-subtle bg-surface-base p-6">
                <span className="text-sm font-extrabold tracking-[0.1em] text-brand-primary">{segment.num}</span>
                <h3 className="mb-2 mt-3 text-lg font-bold text-text-strong">{segment.title}</h3>
                <p className="flex-1 text-sm text-text-body">{segment.text}</p>
                <a href={testLink} target="_blank" rel="noopener noreferrer" className="mt-5 text-sm font-bold text-brand-primary hover:underline">
                  {t("segments.talkWhatsApp")} →
                </a>
              </article>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-text-body">{t.rich("segments.footer", { b: bold })}</p>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text-body">
            {t("segments.moreDemos")}
            {DEMO_SLUGS.map((slug) => (
              <Link
                key={slug}
                href={demoHref(slug)}
                className="rounded-full border border-border-subtle px-3 py-1 font-semibold text-brand-primary hover:border-brand-primary"
              >
                {t(`segments.moreDemoLabels.${slug}`)}
              </Link>
            ))}
          </p>
        </div>
      </section>

      {/* DORES */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("pains.label")} title={t("pains.title")} sub={t("pains.sub")} />
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {pains.map((pain) => (
              <article key={pain.num} className="rounded-card border border-border-subtle bg-surface-base p-6">
                <span className="text-sm font-extrabold tracking-[0.1em] text-brand-primary">{pain.num}</span>
                <h3 className="mb-2 mt-3 text-lg font-bold text-text-strong">{pain.title}</h3>
                <p className="text-sm text-text-body">{pain.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="scroll-mt-24 bg-gradient-to-br from-surface-hero-start to-surface-hero-end py-16 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-white/75">{t("how.label")}</p>
          <h2 className="max-w-3xl text-3xl font-extrabold sm:text-4xl">{t("how.title")}</h2>
          <p className="mt-4 max-w-2xl text-white/80 sm:text-lg">{t("how.sub")}</p>
          <div className="mt-10 grid gap-4 lg:grid-cols-4">
            {howSteps.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-white/15 bg-white/10 p-6">
                <span className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-white font-extrabold text-surface-hero-start">{index + 1}</span>
                <h3 className="mb-2 font-bold">{step.title}</h3>
                <p className="text-sm text-white/80">{step.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-5">
            <span aria-hidden="true" className="text-xl">🛡️</span>
            <p className="text-white/90 [&_strong]:text-white">{t.rich("how.note", { b: (chunks) => <strong className="font-bold">{chunks}</strong> })}</p>
          </div>
        </div>
      </section>

      {/* FOTO */}
      <section className="pt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl shadow-card">
            <Image
              src="/images/connect/salao-de-eventos.webp"
              alt={t("photo.alt")}
              width={1600}
              height={900}
              sizes="(min-width: 1152px) 1104px, 100vw"
              className="h-[420px] w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-black/85 px-6 pb-6 pt-16 text-white">
              <h3 className="max-w-xl text-2xl font-extrabold">{t("photo.title")}</h3>
              <p className="mt-2 max-w-xl text-sm text-white/85">{t("photo.text")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* COMPARATIVO */}
      <section id="comparativo" className="scroll-mt-24 pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("compare.label")} title={t("compare.title")} />
          <div role="table" aria-label={t("compare.ariaLabel")} className="mt-8 overflow-hidden rounded-card border border-border-subtle bg-surface-base">
            <div role="row" className="hidden bg-brand-primary font-bold text-text-inverse md:grid md:grid-cols-[1.1fr_1fr_1fr]">
              <div role="columnheader" className="px-5 py-4">{t("compare.headers.criterion")}</div>
              <div role="columnheader" className="px-5 py-4">{t("compare.headers.common")}</div>
              <div role="columnheader" className="px-5 py-4">{t("compare.headers.connect")}</div>
            </div>
            {compareRows.map((row) => (
              <div role="row" key={row.criterion} className="grid border-t border-border-subtle first:border-t-0 md:grid-cols-[1.1fr_1fr_1fr]">
                <div role="rowheader" className="px-5 py-3 text-sm font-extrabold text-text-strong md:py-4">{row.criterion}</div>
                <div role="cell" className="bg-red-500/5 px-5 py-3 text-sm text-text-body md:py-4">
                  <span className="font-bold text-red-600 dark:text-red-300 md:hidden">{t("compare.headers.common")} — </span>
                  {row.common}
                </div>
                <div role="cell" className="bg-brand-primary-soft/40 px-5 py-3 text-sm font-semibold text-text-strong md:py-4">
                  <span className="font-bold text-brand-primary md:hidden">{t("compare.headers.connect")} — </span>
                  {row.connect}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMO COMEÇAR + CALCULADORA */}
      <section className="pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("steps.label")} title={t("steps.title")} />
          <ol className="mt-9 grid gap-4 lg:grid-cols-4">
            {startSteps.map((step, index) => (
              <li key={step.title} className="rounded-card border border-border-subtle bg-surface-base p-6">
                <span aria-hidden="true" className="mb-3 block text-2xl font-extrabold text-brand-primary/40">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mb-2 font-bold text-text-strong">{step.title}</h3>
                <p className="text-sm text-text-body">{renderRichText(step.text)}</p>
              </li>
            ))}
          </ol>
          <ConnectPlanCalculator />
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="scroll-mt-24 pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("plans.label")} title={t("plans.title")} sub={t("plans.sub")} />
          <ul className="mt-6 grid max-w-3xl gap-2">
            {planRules.map((rule) => (
              <li key={rule} className="flex items-start gap-2.5 text-sm text-text-body">
                <Check />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          <div className="mt-10 grid items-stretch gap-5 lg:grid-cols-3">
            {CONNECT_PLANS.map((plan) => {
              const name = t(`plans.items.${plan.id}.name`);
              const price = formatBrl(plan.monthlyPriceCents);
              const features = t.raw(`plans.items.${plan.id}.features`) as string[];
              const days = plan.deliveryBusinessDays;
              return (
                <article
                  key={plan.id}
                  data-plan={plan.id}
                  className={`flex flex-col rounded-3xl bg-surface-base p-7 ${
                    plan.featured ? "border-2 border-brand-primary shadow-card" : "border border-border-subtle"
                  }`}
                >
                  <h3 className="text-xl font-bold text-text-strong">{name}</h3>
                  <p className="mt-3">
                    <span className="text-3xl font-extrabold text-text-strong">{price}</span>{" "}
                    <span className="font-semibold text-text-body">{t("plans.perMonth")}</span>
                  </p>
                  <p className="mt-2 text-sm font-semibold text-text-strong">
                    {t("plans.setup", { amount: formatBrl(plan.setupFeeCents) })}
                  </p>
                  <p className="mt-1 text-sm text-text-body">
                    {t("plans.delivery", { days, unit: t(days === 1 ? "plans.businessDay" : "plans.businessDays") })}
                  </p>
                  {plan.trial && (
                    <p className="mt-3 rounded-xl bg-brand-primary/10 p-3 text-sm text-text-strong">
                      {t("plans.trial", { days: plan.trial.days, conversations: plan.trial.conversations, price })}
                    </p>
                  )}
                  <ul className="mb-4 mt-5 grid content-start gap-2.5">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-text-strong">
                        <Check />
                        <span>{renderRichText(feature)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="flex-1 text-sm text-text-body">
                    <strong className="font-bold text-text-strong">{t("plans.notIncludedLabel")}</strong>{" "}
                    {t(`plans.items.${plan.id}.notIncluded`)}
                  </p>
                  <p className="mb-6 mt-4 text-xs text-text-body">{t("plans.revision")}</p>
                  <a
                    href={whatsappLink(t("whatsapp.planMessage", { plan: name }))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={plan.featured ? primaryButton : ghostButton}
                  >
                    {t("plans.ctaSubscribe")}
                  </a>
                </article>
              );
            })}
          </div>
          <div data-plan="custom" className="mt-6 flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-base p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-text-strong">
              {t("plans.custom.line", {
                price: formatBrl(CONNECT_CUSTOM_OFFER.monthlyPriceCents),
                setup: formatBrl(CONNECT_CUSTOM_OFFER.projectFromCents),
              })}
            </p>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={`${ghostButton} shrink-0`}>
              {t("plans.custom.cta")}
            </a>
          </div>
          <div className="mt-6 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-sm text-text-strong">
            {t.rich("plans.metaNote", { b: (chunks) => <strong className="font-bold text-amber-700 dark:text-amber-300">{chunks}</strong> })}
          </div>
          <p className="mt-4 max-w-3xl text-sm text-text-body">{t.rich("plans.paymentNote", { b: bold })}</p>
        </div>
      </section>

      {/* PERGUNTAS */}
      <section id="perguntas" className="scroll-mt-24 pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading label={t("faq.label")} title={t("faq.title")} center />
          <div className="mx-auto mt-8 grid max-w-3xl gap-3">
            {faq.map((item) => (
              <details key={item.question} className="group rounded-2xl border border-border-subtle bg-surface-base px-5">
                <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 py-3.5 font-bold text-text-strong [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <span aria-hidden="true" className="text-xl font-extrabold text-brand-primary group-open:hidden">+</span>
                  <span aria-hidden="true" className="hidden text-xl font-extrabold text-brand-primary group-open:inline">–</span>
                </summary>
                <p className="pb-5 text-text-body">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CHAMADA FINAL */}
      <section className="pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-[28px] bg-gradient-to-br from-surface-hero-start to-surface-hero-end px-7 py-12 text-center text-white">
            <h2 className="mx-auto mb-3 max-w-2xl text-3xl font-extrabold sm:text-4xl">{t("final.title")}</h2>
            <p className="mx-auto mb-7 max-w-xl text-white/80">{t("final.text")}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a
                href={testLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-white px-6 text-sm font-bold text-surface-hero-start"
              >
                {t("final.ctaTest")}
              </a>
              <a
                href="#demonstracao"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/40 px-6 text-sm font-bold text-white"
              >
                {t("final.ctaDemo")}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
