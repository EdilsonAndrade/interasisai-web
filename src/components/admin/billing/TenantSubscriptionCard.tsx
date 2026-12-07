"use client";

import { AlertCircle, Loader2, Pause, Play, Save } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import {
  SUBSCRIPTION_STATUS_LABELS,
  centsToInput,
  configureTenantSubscription,
  formatCents,
  getTenantSubscription,
  listPlans,
  parseReais,
  reactivateTenantSubscription,
  suspendTenantSubscription,
  type AdminSubscription,
  type Plan,
} from "@/services/billing";

type ConfigForm = {
  planId: string;
  trialDays: string;
  trialConversations: string;
  customMonthly: string;
  customSetup: string;
  setupFeeWaived: boolean;
};

const inputClass =
  "w-full rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-text-strong focus:border-brand-primary focus:outline-none";

const DEFAULT_TRIAL_DAYS = "14";

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "—";
}

function daysLeft(value: string | null): number | null {
  if (!value) return null;
  return Math.max(Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000), 0);
}

function initialForm(subscription: AdminSubscription | null, plans: Plan[]): ConfigForm {
  if (subscription) {
    return {
      planId: subscription.plan.id,
      trialDays: String(daysLeft(subscription.trial_ends_at) ?? ""),
      trialConversations: subscription.trial_conversation_limit === null ? "" : String(subscription.trial_conversation_limit),
      customMonthly: centsToInput(subscription.custom_monthly_price_cents),
      customSetup: centsToInput(subscription.custom_setup_fee_cents),
      setupFeeWaived: subscription.setup_fee_waived,
    };
  }
  return {
    planId: plans.find((plan) => plan.active)?.id ?? "",
    trialDays: DEFAULT_TRIAL_DAYS,
    trialConversations: "",
    customMonthly: "",
    customSetup: "",
    setupFeeWaived: false,
  };
}

/**
 * Assinatura do tenant (EDI-139): plano, teste grátis, preço sob medida e
 * suspensão. Sem assinatura configurada, a IA do tenant não é bloqueada.
 */
export function TenantSubscriptionCard({ tenantId }: { tenantId: string }) {
  /** undefined = carregando; null = tenant sem assinatura. */
  const [subscription, setSubscription] = useState<AdminSubscription | null | undefined>(undefined);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [form, setForm] = useState<ConfigForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getTenantSubscription(tenantId), listPlans()]).then(([subResult, plansResult]) => {
      if (cancelled) return;
      const loadedPlans = plansResult.ok ? plansResult.data : [];
      setPlans(loadedPlans);
      if (subResult.ok) {
        setSubscription(subResult.data);
        setForm(initialForm(subResult.data, loadedPlans));
      } else if (subResult.status === 404) {
        setSubscription(null);
        setForm(initialForm(null, loadedPlans));
      } else {
        setError(subResult.message);
      }
      if (!plansResult.ok) setError(plansResult.message);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const apply = (result: Awaited<ReturnType<typeof getTenantSubscription>>) => {
    if (result.ok) {
      setSubscription(result.data);
      setForm(initialForm(result.data, plans));
    } else {
      setError(result.message);
    }
    return result.ok;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (!form.planId) {
      setError("Escolha um plano.");
      return;
    }
    const trialDays = form.trialDays.trim() ? Number(form.trialDays) : null;
    if (trialDays !== null && (!Number.isInteger(trialDays) || trialDays < 0 || trialDays > 365)) {
      setError("Dias de teste: use um número de 0 a 365.");
      return;
    }
    const trialConversations = form.trialConversations.trim() ? Number(form.trialConversations) : null;
    if (trialConversations !== null && (!Number.isInteger(trialConversations) || trialConversations < 1)) {
      setError("Conversas no teste: use um número inteiro maior que zero.");
      return;
    }
    // Reenvia o teste só quando o admin mexeu nele: o backend recomeça a contagem a partir de hoje.
    const original = initialForm(subscription ?? null, plans);
    const trialChanged =
      subscription === null ||
      form.trialDays !== original.trialDays ||
      form.trialConversations !== original.trialConversations;
    const customMonthly = parseReais(form.customMonthly);
    const customSetup = parseReais(form.customSetup);
    if ((form.customMonthly.trim() && customMonthly === null) || (form.customSetup.trim() && customSetup === null)) {
      setError("Preço sob medida inválido (ex.: 1290,00).");
      return;
    }

    setBusy(true);
    setError(null);
    setSaved(false);
    const ok = apply(
      await configureTenantSubscription(tenantId, {
        plan_id: form.planId,
        trial_days: trialEditable && trialChanged ? trialDays : null,
        trial_conversation_limit: trialConversations,
        custom_monthly_price_cents: customMonthly,
        custom_setup_fee_cents: customSetup,
        setup_fee_waived: form.setupFeeWaived,
      }),
    );
    setBusy(false);
    setSaved(ok);
  };

  const toggleSuspension = async () => {
    if (!subscription) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    apply(
      subscription.status === "suspended"
        ? await reactivateTenantSubscription(tenantId)
        : await suspendTenantSubscription(tenantId),
    );
    setBusy(false);
  };

  const editField = (key: Exclude<keyof ConfigForm, "setupFeeWaived">) => ({
    value: form?.[key] ?? "",
    onChange: (event: { target: { value: string } }) =>
      setForm((current) => (current ? { ...current, [key]: event.target.value } : current)),
  });

  const trialEditable = subscription === null || subscription?.status === "trialing" || subscription?.status === "pending_payment";

  return (
    <section
      aria-labelledby={`tenant-subscription-heading-${tenantId}`}
      className="space-y-4 rounded-card border border-border-subtle bg-surface-base/60 p-4"
    >
      <h3 id={`tenant-subscription-heading-${tenantId}`} className="text-xs font-semibold uppercase text-text-muted">
        Assinatura e teste grátis
      </h3>

      {subscription === undefined && !error && (
        <Loader2 className="h-5 w-5 animate-spin text-brand-primary" aria-label="Carregando" />
      )}

      {subscription === null && (
        <p className="text-sm text-text-weak">
          Sem assinatura configurada: a IA deste tenant funciona sem bloqueio. Ao salvar, começa o teste grátis (ou fica
          aguardando pagamento, se os dias de teste forem 0).
        </p>
      )}

      {subscription && (
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">Situação</dt>
            <dd className="mt-1 font-semibold text-text-strong">{SUBSCRIPTION_STATUS_LABELS[subscription.status]}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">IA</dt>
            <dd className={`mt-1 font-semibold ${subscription.ai_enabled ? "text-green-400" : "text-red-400"}`}>
              {subscription.ai_enabled ? "Respondendo" : "Bloqueada"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">Plano</dt>
            <dd className="mt-1 text-text-strong">
              {subscription.plan.name} — {formatCents(subscription.monthly_price_cents)}/mês
            </dd>
          </div>
          {subscription.status === "trialing" && (
            <div>
              <dt className="text-xs font-semibold uppercase text-text-muted">Teste termina em</dt>
              <dd className="mt-1 text-text-strong">
                {formatDate(subscription.trial_ends_at)} · {subscription.trial_conversations_used}
                {subscription.trial_conversation_limit !== null && ` de ${subscription.trial_conversation_limit}`} conversas
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">Conversas no mês</dt>
            <dd className="mt-1 text-text-strong">
              {subscription.conversations_this_month}
              {subscription.plan.monthly_conversation_limit !== null && ` de ${subscription.plan.monthly_conversation_limit}`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-text-muted">Implantação</dt>
            <dd className="mt-1 text-text-strong">
              {subscription.setup_fee_waived
                ? "Isenta"
                : subscription.setup_fee_paid
                  ? "Paga"
                  : `${formatCents(subscription.setup_fee_cents)} pendente`}
            </dd>
          </div>
          {subscription.current_period_end && (
            <div>
              <dt className="text-xs font-semibold uppercase text-text-muted">Pago até</dt>
              <dd className="mt-1 text-text-strong">
                {formatDate(subscription.current_period_end)}
                {subscription.cancel_at_period_end && " (cancelada pelo cliente)"}
              </dd>
            </div>
          )}
          {subscription.status === "past_due" && (
            <div>
              <dt className="text-xs font-semibold uppercase text-text-muted">Carência até</dt>
              <dd className="mt-1 text-text-strong">{formatDate(subscription.grace_until)}</dd>
            </div>
          )}
        </dl>
      )}

      {form && (
        <form onSubmit={submit} noValidate className="space-y-4" aria-label="Configurar assinatura">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor={`sub-plan-${tenantId}`} className="text-sm text-text-body">Plano</label>
              <select id={`sub-plan-${tenantId}`} className={inputClass} {...editField("planId")}>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatCents(plan.monthly_price_cents)}
                    {plan.active ? "" : " (inativo)"}
                  </option>
                ))}
              </select>
            </div>
            {trialEditable && (
              <>
                <div className="space-y-1">
                  <label htmlFor={`sub-trial-days-${tenantId}`} className="text-sm text-text-body">Dias de teste grátis</label>
                  <input id={`sub-trial-days-${tenantId}`} inputMode="numeric" className={inputClass} {...editField("trialDays")} />
                </div>
                <div className="space-y-1">
                  <label htmlFor={`sub-trial-conv-${tenantId}`} className="text-sm text-text-body">Conversas no teste</label>
                  <input
                    id={`sub-trial-conv-${tenantId}`}
                    inputMode="numeric"
                    placeholder="Vazio = sem limite"
                    className={inputClass}
                    {...editField("trialConversations")}
                  />
                </div>
              </>
            )}
            <div className="space-y-1">
              <label htmlFor={`sub-custom-monthly-${tenantId}`} className="text-sm text-text-body">Mensalidade sob medida (R$)</label>
              <input
                id={`sub-custom-monthly-${tenantId}`}
                inputMode="decimal"
                placeholder="Vazio = preço do plano"
                className={inputClass}
                {...editField("customMonthly")}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor={`sub-custom-setup-${tenantId}`} className="text-sm text-text-body">Implantação sob medida (R$)</label>
              <input
                id={`sub-custom-setup-${tenantId}`}
                inputMode="decimal"
                placeholder="Vazio = preço do plano"
                className={inputClass}
                {...editField("customSetup")}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-3 self-end text-sm text-text-body">
              <input
                type="checkbox"
                checked={form.setupFeeWaived}
                onChange={(event) => setForm((current) => (current ? { ...current, setupFeeWaived: event.target.checked } : current))}
                className="accent-brand-primary"
              />
              Isentar implantação
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-2 rounded-card bg-brand-primary px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {subscription ? "Salvar assinatura" : "Iniciar teste grátis"}
            </button>
            {subscription && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void toggleSuspension()}
                className="flex items-center gap-2 rounded-card border border-border-subtle px-4 py-2 text-sm text-text-body disabled:opacity-60"
              >
                {subscription.status === "suspended" ? (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Reativar
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    Suspender IA
                  </>
                )}
              </button>
            )}
            {saved && (
              <p role="status" className="text-sm text-green-400">
                Assinatura salva.
              </p>
            )}
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-400">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </p>
      )}
    </section>
  );
}
