"use client";

import { AlertCircle, Loader2, Pencil, Plus, Save, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import {
  centsToInput,
  createPlan,
  formatCents,
  listPlans,
  parseReais,
  updatePlan,
  type Plan,
  type PlanInput,
} from "@/services/billing";

type PlanForm = {
  name: string;
  description: string;
  monthlyPrice: string;
  setupFee: string;
  conversationLimit: string;
  features: string;
  active: boolean;
  sortOrder: string;
};

const EMPTY_FORM: PlanForm = {
  name: "",
  description: "",
  monthlyPrice: "",
  setupFee: "",
  conversationLimit: "",
  features: "",
  active: true,
  sortOrder: "0",
};

const inputClass =
  "w-full rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-text-strong focus:border-brand-primary focus:outline-none";

function toForm(plan: Plan): PlanForm {
  return {
    name: plan.name,
    description: plan.description,
    monthlyPrice: centsToInput(plan.monthly_price_cents),
    setupFee: centsToInput(plan.setup_fee_cents),
    conversationLimit: plan.monthly_conversation_limit === null ? "" : String(plan.monthly_conversation_limit),
    features: plan.features.join("\n"),
    active: plan.active,
    sortOrder: String(plan.sort_order),
  };
}

/** Converte o formulário; devolve a mensagem de erro quando algum campo é inválido. */
function toInput(form: PlanForm): PlanInput | string {
  const name = form.name.trim();
  if (!name) return "Informe o nome do plano.";
  const monthly = parseReais(form.monthlyPrice);
  if (monthly === null) return "Informe a mensalidade (ex.: 697,00).";
  const setup = form.setupFee.trim() ? parseReais(form.setupFee) : 0;
  if (setup === null) return "Implantação inválida (ex.: 1900,00).";
  let limit: number | null = null;
  if (form.conversationLimit.trim()) {
    limit = Number(form.conversationLimit);
    if (!Number.isInteger(limit) || limit < 1) return "O limite de conversas precisa ser um número inteiro maior que zero.";
  }
  const sortOrder = Number(form.sortOrder || "0");
  if (!Number.isInteger(sortOrder)) return "A ordem precisa ser um número inteiro.";
  return {
    name,
    description: form.description.trim(),
    monthly_price_cents: monthly,
    setup_fee_cents: setup,
    monthly_conversation_limit: limit,
    features: form.features
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    active: form.active,
    sort_order: sortOrder,
  };
}

/** Planos do InterasisAI Connect (EDI-139): preço, implantação e limite de conversas editáveis. */
export function PlanManager() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** null = fechado; "new" = criando; id = editando aquele plano. */
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listPlans().then((result) => {
      if (cancelled) return;
      if (result.ok) setPlans(result.data);
      else setLoadError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (plan: Plan | null) => {
    setEditing(plan ? plan.id : "new");
    setForm(plan ? toForm(plan) : EMPTY_FORM);
    setFormError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input = toInput(form);
    if (typeof input === "string") {
      setFormError(input);
      return;
    }
    setSaving(true);
    setFormError(null);
    const result = editing === "new" ? await createPlan(input) : await updatePlan(editing as string, input);
    setSaving(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    const saved = result.data;
    setPlans((current) => {
      const others = (current ?? []).filter((plan) => plan.id !== saved.id);
      return [...others, saved].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    });
    setEditing(null);
  };

  const field = (key: keyof PlanForm) => ({
    value: form[key] as string,
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  return (
    <section aria-labelledby="plans-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="plans-heading" className="text-sm text-text-weak">
          Os valores valem para novas assinaturas. Quem já assinou continua com o preço da contratação.
        </p>
        <button
          type="button"
          onClick={() => open(null)}
          className="flex items-center gap-2 rounded-card bg-brand-primary px-4 py-2 text-sm font-semibold text-text-inverse"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo plano
        </button>
      </div>

      {plans === null && !loadError && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Carregando planos...
        </p>
      )}
      {loadError && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {loadError}
        </p>
      )}

      {editing && (
        <form
          onSubmit={submit}
          noValidate
          aria-label={editing === "new" ? "Novo plano" : "Editar plano"}
          className="space-y-4 rounded-card border border-brand-primary/30 bg-surface-base/60 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="plan-name" className="text-sm text-text-body">Nome</label>
              <input id="plan-name" className={inputClass} {...field("name")} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-limit" className="text-sm text-text-body">Conversas por mês</label>
              <input id="plan-limit" inputMode="numeric" placeholder="Vazio = sem limite" className={inputClass} {...field("conversationLimit")} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-monthly" className="text-sm text-text-body">Mensalidade (R$)</label>
              <input id="plan-monthly" inputMode="decimal" placeholder="697,00" className={inputClass} {...field("monthlyPrice")} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-setup" className="text-sm text-text-body">Implantação (R$)</label>
              <input id="plan-setup" inputMode="decimal" placeholder="1900,00" className={inputClass} {...field("setupFee")} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="plan-description" className="text-sm text-text-body">Descrição</label>
              <input id="plan-description" className={inputClass} {...field("description")} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="plan-features" className="text-sm text-text-body">Itens inclusos (um por linha)</label>
              <textarea id="plan-features" rows={4} className={inputClass} {...field("features")} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-order" className="text-sm text-text-body">Ordem de exibição</label>
              <input id="plan-order" inputMode="numeric" className={inputClass} {...field("sortOrder")} />
            </div>
            <label className="flex cursor-pointer items-center gap-3 self-end text-sm text-text-body">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))}
                className="accent-brand-primary"
              />
              Disponível para contratação no portal
            </label>
          </div>

          {formError && (
            <p role="alert" className="flex items-center gap-2 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-card bg-brand-primary px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              Salvar plano
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="flex items-center gap-2 rounded-card border border-border-subtle px-4 py-2 text-sm text-text-body"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancelar
            </button>
          </div>
        </form>
      )}

      {plans && plans.length === 0 && <p className="text-sm text-text-weak">Nenhum plano cadastrado.</p>}
      {plans && plans.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-3">
          {plans.map((plan) => (
            <li
              key={plan.id}
              className={`space-y-2 rounded-card border border-border-subtle bg-surface-base/60 p-4 ${plan.active ? "" : "opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold text-text-strong">{plan.name}</h2>
                <button
                  type="button"
                  onClick={() => open(plan)}
                  aria-label={`Editar ${plan.name}`}
                  className="rounded-card p-1 text-brand-primary hover:bg-brand-primary/10"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {!plan.active && <p className="text-xs font-semibold uppercase text-text-muted">Inativo</p>}
              <p className="text-sm text-text-strong">
                <strong>{formatCents(plan.monthly_price_cents)}</strong>/mês
              </p>
              <p className="text-sm text-text-body">Implantação: {formatCents(plan.setup_fee_cents)}</p>
              <p className="text-sm text-text-body">
                {plan.monthly_conversation_limit === null
                  ? "Conversas ilimitadas"
                  : `${plan.monthly_conversation_limit.toLocaleString("pt-BR")} conversas/mês`}
              </p>
              {plan.description && <p className="text-xs text-text-weak">{plan.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
