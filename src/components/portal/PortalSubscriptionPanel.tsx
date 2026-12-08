"use client";

import { AlertCircle, CheckCircle2, CreditCard, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import {
  cancelClientSubscription,
  getClientPlans,
  getClientSubscription,
  startSetupFeeCheckout,
  startSubscriptionCheckout,
  lookupPostalCode,
  type ClientCheckoutInput,
  type ClientPlan,
  type ClientSubscription,
  type PortalResult,
} from "@/services/clientPortal";

const SUPPORT_WHATSAPP = "https://wa.me/5511977456057";
const CHECKOUT_RETURNS = ["sucesso", "cancelado", "expirado"] as const;
type CheckoutReturn = (typeof CHECKOUT_RETURNS)[number];

const inputClass =
  "w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-text-strong focus:border-brand-primary focus:outline-none";
const primaryButton =
  "flex items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60";

type LoadState =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error" }
  | { kind: "ready"; subscription: ClientSubscription; plans: ClientPlan[] };

/** Retorno do checkout do Asaas (`?checkout=sucesso|cancelado|expirado`). */
function readCheckoutReturn(): CheckoutReturn | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("checkout");
  return CHECKOUT_RETURNS.find((item) => item === value) ?? null;
}

/** Aba "Assinatura" do portal (EDI-139): teste grátis, contratação por cartão, implantação e cancelamento. */
export function PortalSubscriptionPanel({ onSessionExpired }: { onSessionExpired: () => void }) {
  const t = useTranslations("portal.subscription");
  const format = useFormatter();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [checkoutReturn] = useState(readCheckoutReturn);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getClientSubscription(), getClientPlans()]).then(([sub, plans]) => {
      if (cancelled) return;
      if ([sub, plans].some((result) => !result.ok && (result.status === 401 || result.status === 403))) {
        onSessionExpired();
        return;
      }
      if (!sub.ok) {
        setState({ kind: sub.status === 404 ? "missing" : "error" });
        return;
      }
      setState({ kind: "ready", subscription: sub.data, plans: plans.ok ? plans.data : [] });
    });
    return () => {
      cancelled = true;
    };
  }, [onSessionExpired, reloadKey]);

  const money = (cents: number) => format.number(cents / 100, { style: "currency", currency: "BRL" });
  const date = (value: string | null) => (value ? format.dateTime(new Date(value), { dateStyle: "short" }) : "—");
  const reload = () => {
    setState({ kind: "loading" });
    setReloadKey((key) => key + 1);
  };

  return (
    <section aria-labelledby="portal-subscription-heading" className="space-y-5 rounded-card border border-border-subtle bg-surface-base/60 p-5 sm:p-6">
      <header className="space-y-1">
        <h2 id="portal-subscription-heading" className="flex items-center gap-2 text-lg font-bold text-text-strong">
          <CreditCard className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          {t("title")}
        </h2>
      </header>

      {checkoutReturn && (
        <p
          role="status"
          className={`flex gap-2 rounded-card border p-3 text-sm ${
            checkoutReturn === "sucesso" ? "border-green-500/40 text-green-400" : "border-yellow-500/40 text-yellow-300"
          }`}
        >
          {checkoutReturn === "sucesso" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {t(`checkoutReturn.${checkoutReturn}`)}
        </p>
      )}

      {state.kind === "loading" && (
        <p role="status" className="flex items-center gap-2 text-sm text-text-body">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      )}

      {state.kind === "missing" && (
        <div className="space-y-3">
          <p className="text-sm text-text-body">{t("missing")}</p>
          <a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer" className={`${primaryButton} w-fit`}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {t("talkToUs")}
          </a>
        </div>
      )}

      {state.kind === "error" && (
        <div className="space-y-3">
          <p role="alert" className="flex items-center gap-2 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t("errors.load")}
          </p>
          <button type="button" onClick={reload} className="flex items-center gap-2 text-sm text-brand-primary hover:underline">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {state.kind === "ready" && (
        <SubscriptionDetails
          subscription={state.subscription}
          plans={state.plans}
          money={money}
          date={date}
          onChanged={reload}
          onSessionExpired={onSessionExpired}
        />
      )}
    </section>
  );
}

function SubscriptionDetails({
  subscription,
  plans,
  money,
  date,
  onChanged,
  onSessionExpired,
}: {
  subscription: ClientSubscription;
  plans: ClientPlan[];
  money: (cents: number) => string;
  date: (value: string | null) => string;
  onChanged: () => void;
  onSessionExpired: () => void;
}) {
  const t = useTranslations("portal.subscription");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const { status } = subscription;
  const canSubscribe = status === "trialing" || status === "pending_payment" || status === "canceled";
  const hasPaidPlan = status === "active" || status === "past_due";

  /** Trata a resposta de uma ação; devolve os dados quando deu certo. */
  const handle = <T,>(result: PortalResult<T>): T | null => {
    if (result.ok) return result.data;
    if (result.status === 401 || result.status === 403) onSessionExpired();
    else setError(result.status === 503 ? t("errors.gateway") : (result.detail ?? t("errors.action")));
    return null;
  };

  const goToCheckout = async (start: () => Promise<PortalResult<{ checkout_url: string }>>) => {
    setBusy(true);
    setError(null);
    const data = handle(await start());
    if (data) {
      window.location.assign(data.checkout_url);
      return;
    }
    setBusy(false);
  };

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const result = await cancelClientSubscription();
    setBusy(false);
    setConfirmingCancel(false);
    if (result.ok) onChanged();
    else handle(result);
  };

  const limit = subscription.plan.monthly_conversation_limit;

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.status")}</dt>
          <dd className="mt-1 font-semibold text-text-strong">{t(`status.${status}`)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.ai")}</dt>
          <dd className={`mt-1 font-semibold ${subscription.ai_enabled ? "text-green-400" : "text-red-300"}`}>
            {subscription.ai_enabled ? t("aiOn") : t("aiOff")}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.plan")}</dt>
          <dd className="mt-1 text-text-strong">
            {t("planPrice", { name: subscription.plan.name, price: money(subscription.plan.monthly_price_cents) })}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.usage")}</dt>
          <dd className="mt-1 text-text-strong">
            {limit === null
              ? t("usageUnlimited", { used: subscription.conversations_this_month })
              : t("usage", { used: subscription.conversations_this_month, limit })}
          </dd>
        </div>
        {status === "trialing" && subscription.trial_days_left !== null && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.trial")}</dt>
            <dd className="mt-1 text-text-strong">
              {t("trialDaysLeft", { days: subscription.trial_days_left })}
              {subscription.trial_conversations_left !== null &&
                ` · ${t("trialConversationsLeft", { count: subscription.trial_conversations_left })}`}
            </dd>
          </div>
        )}
        {hasPaidPlan && subscription.current_period_end && (
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">{t("fields.paidUntil")}</dt>
            <dd className="mt-1 text-text-strong">{date(subscription.current_period_end)}</dd>
          </div>
        )}
      </dl>

      {status === "past_due" && <Notice>{t("notices.pastDue", { date: date(subscription.grace_until) })}</Notice>}
      {status === "suspended" && <Notice>{t("notices.suspended")}</Notice>}
      {status === "pending_payment" && !subscription.ai_enabled && <Notice>{t("notices.trialOver")}</Notice>}
      {subscription.cancel_at_period_end && (
        <Notice>{t("notices.canceling", { date: date(subscription.current_period_end) })}</Notice>
      )}

      {canSubscribe && (
        <CheckoutForm
          subscription={subscription}
          plans={plans}
          money={money}
          busy={busy}
          onSubmit={(input) => void goToCheckout(() => startSubscriptionCheckout(input))}
        />
      )}

      {hasPaidPlan && subscription.setup_fee_due && (
        <div className="space-y-2 rounded-card border border-border-subtle p-4">
          <p className="text-sm text-text-body">{t("setupFee.explanation")}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void goToCheckout(startSetupFeeCheckout)}
            className={`${primaryButton} w-fit`}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {t("setupFee.pay")}
          </button>
        </div>
      )}

      {status === "active" && !subscription.cancel_at_period_end && (
        <div className="space-y-2 border-t border-border-subtle pt-4">
          {confirmingCancel ? (
            <div className="space-y-2">
              <p className="text-sm text-text-body">
                {t("cancel.confirm", { date: date(subscription.current_period_end) })}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void cancel()}
                  className="rounded-card border border-red-400/60 px-4 py-2 text-sm font-semibold text-red-300 disabled:opacity-60"
                >
                  {t("cancel.yes")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(false)}
                  className="rounded-card border border-border-subtle px-4 py-2 text-sm text-text-body"
                >
                  {t("cancel.no")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmingCancel(true)} className="text-sm text-text-weak hover:underline">
              {t("cancel.button")}
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-card border border-yellow-500/40 p-3 text-sm text-yellow-300">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

type CheckoutFields = {
  name: string;
  document: string;
  email: string;
  phone: string;
  postalCode: string;
  address: string;
  addressNumber: string;
  complement: string;
  province: string;
  city: string;
};

function initialFields(billing: ClientSubscription["billing"]): CheckoutFields {
  return {
    name: billing?.name ?? "",
    document: billing?.cpf_cnpj ?? "",
    email: billing?.email ?? "",
    phone: billing?.phone ?? "",
    postalCode: billing?.postal_code ?? "",
    address: billing?.address ?? "",
    addressNumber: billing?.address_number ?? "",
    complement: billing?.complement ?? "",
    province: billing?.province ?? "",
    city: billing?.city ?? "",
  };
}

/** Mensagem do primeiro campo inválido, ou null. Espelha a validação do backend. */
function validateFields(fields: CheckoutFields): string | null {
  const digits = (value: string) => value.replace(/\D/g, "");
  if (!fields.name.trim()) return "name";
  if (![11, 14].includes(digits(fields.document).length)) return "document";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.email.trim())) return "email";
  if (![10, 11].includes(digits(fields.phone).length)) return "phone";
  if (digits(fields.postalCode).length !== 8) return "postalCode";
  if (!fields.address.trim()) return "address";
  if (!fields.addressNumber.trim()) return "addressNumber";
  if (!fields.province.trim()) return "province";
  if (!fields.city.trim()) return "city";
  return null;
}

function CheckoutForm({
  subscription,
  plans,
  money,
  busy,
  onSubmit,
}: {
  subscription: ClientSubscription;
  plans: ClientPlan[];
  money: (cents: number) => string;
  busy: boolean;
  onSubmit: (input: ClientCheckoutInput) => void;
}) {
  const t = useTranslations("portal.subscription");
  // O plano atual vem com o preço já ajustado para o cliente (sob medida, quando houver).
  const options = [subscription.plan, ...plans.filter((plan) => plan.id !== subscription.plan.id)];
  const [planId, setPlanId] = useState(subscription.plan.id);
  const [fields, setFields] = useState<CheckoutFields>(() => initialFields(subscription.billing));
  const [lookingUp, setLookingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof CheckoutFields) => (event: { target: { value: string } }) =>
    setFields((current) => ({ ...current, [key]: event.target.value }));

  /** Preenche rua, bairro e cidade pelo CEP; o cliente pode corrigir depois. */
  const fillAddress = async () => {
    if (fields.postalCode.replace(/\D/g, "").length !== 8) return;
    setLookingUp(true);
    const found = await lookupPostalCode(fields.postalCode);
    setLookingUp(false);
    if (!found) return;
    setFields((current) => ({
      ...current,
      address: found.address || current.address,
      province: found.province || current.province,
      city: found.city || current.city,
    }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateFields(fields);
    if (invalid) {
      setError(t(`errors.${invalid}`));
      return;
    }
    setError(null);
    const digits = (value: string) => value.replace(/\D/g, "");
    onSubmit({
      plan_id: planId,
      billing_name: fields.name.trim(),
      billing_cpf_cnpj: digits(fields.document),
      billing_email: fields.email.trim(),
      billing_phone: digits(fields.phone),
      billing_postal_code: digits(fields.postalCode),
      billing_address: fields.address.trim(),
      billing_address_number: fields.addressNumber.trim(),
      billing_complement: fields.complement.trim(),
      billing_province: fields.province.trim(),
      billing_city: fields.city.trim(),
    });
  };

  const input = (key: keyof CheckoutFields, props: { inputMode?: "numeric" | "tel" | "email"; type?: string; className?: string } = {}) => (
    <div className={`space-y-1.5 ${props.className ?? ""}`}>
      <label htmlFor={`billing-${key}`} className="text-sm text-text-body">
        {t(`checkout.${key}`)}
      </label>
      <input
        id={`billing-${key}`}
        type={props.type ?? "text"}
        inputMode={props.inputMode}
        value={fields[key]}
        onChange={set(key)}
        onBlur={key === "postalCode" ? () => void fillAddress() : undefined}
        className={inputClass}
      />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-card border border-brand-primary/30 p-4" aria-label={t("checkout.title")}>
      <h3 className="text-sm font-semibold text-text-strong">{t("checkout.title")}</h3>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm text-text-body">{t("checkout.choosePlan")}</legend>
        {options.map((plan) => (
          <label
            key={plan.id}
            className={`flex cursor-pointer items-start gap-3 rounded-card border p-3 text-sm ${
              planId === plan.id ? "border-brand-primary bg-brand-primary/10" : "border-border-subtle"
            }`}
          >
            <input
              type="radio"
              name="plan"
              value={plan.id}
              checked={planId === plan.id}
              onChange={() => setPlanId(plan.id)}
              className="mt-1 accent-brand-primary"
            />
            <span>
              <span className="block font-semibold text-text-strong">
                {t("planPrice", { name: plan.name, price: money(plan.monthly_price_cents) })}
              </span>
              <span className="block text-text-weak">
                {plan.monthly_conversation_limit === null
                  ? t("checkout.unlimited")
                  : t("checkout.limit", { limit: plan.monthly_conversation_limit })}
                {subscription.setup_fee_due && plan.setup_fee_cents > 0 && ` · ${t("checkout.setupFee", { price: money(plan.setup_fee_cents) })}`}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        {input("name", { className: "sm:col-span-2" })}
        {input("document", { inputMode: "numeric" })}
        {input("email", { type: "email", inputMode: "email" })}
        {input("phone", { type: "tel", inputMode: "tel" })}
        <div className="space-y-1.5">
          {input("postalCode", { inputMode: "numeric" })}
          {lookingUp && (
            <p role="status" className="flex items-center gap-1 text-xs text-text-weak">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {t("checkout.lookingUp")}
            </p>
          )}
        </div>
        {input("address", { className: "sm:col-span-2" })}
        {input("addressNumber")}
        {input("complement")}
        {input("province")}
        {input("city")}
      </div>

      <p className="text-xs text-text-weak">{t("checkout.hint")}</p>

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-fit`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
        {t("checkout.submit")}
      </button>
    </form>
  );
}
