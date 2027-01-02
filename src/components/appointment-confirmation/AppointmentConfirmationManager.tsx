"use client";

import { CalendarCheck, Info, Loader2, Plus, RefreshCw, Save, Trash2, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  CONFIRMATION_STATUSES,
  TEMPLATE_VARIABLE_KEYS,
  splitOffset,
  toMinutes,
  type AppointmentConfirmationApi,
  type ConfirmationFilter,
  type ConfirmationItem,
  type ConfirmationSettings,
  type ConfirmationStatus,
  type NoResponseAction,
  type TemplateVariableKey,
} from "@/services/appointmentConfirmation";
import { templateVariables, type TemplatesApi, type WhatsAppTemplate } from "@/services/whatsappTemplates";

const MAX_REMINDERS = 5;
const MAX_INSTRUCTIONS = 1000;
const OFFSET_RANGE = [30, 7 * 24 * 60] as const;
const FOLLOWUP_RANGE = [30, 48 * 60] as const;
const DEADLINE_RANGE = [0, 48 * 60] as const;
/** Liberar a vaga exige 2h30: a lista de espera só oferece horários a mais de 2h (+ folga do robô). */
const RELEASE_SLOT_MIN_DEADLINE = 2 * 60 + 30;

type Unit = "minutes" | "hours";
type Duration = { value: string; unit: Unit };

type ReminderForm = { key: number; offset: Duration; template: string; variables: TemplateVariableKey[] };

type FormState = {
  enabled: boolean;
  reminders: ReminderForm[];
  followupEnabled: boolean;
  followup: Duration;
  deadline: Duration;
  action: NoResponseAction;
  releaseTemplate: string;
  releaseVariables: TemplateVariableKey[];
  quietStart: string;
  quietEnd: string;
  instructions: string;
  timezone: string;
};

/** Mesmo padrão do backend: variáveis montadas pelo número de {{n}} do template. */
const DEFAULT_VARIABLES: Record<number, TemplateVariableKey[]> = {
  0: [],
  1: ["nome"],
  2: ["nome", "data_hora"],
  3: ["nome", "empresa", "data_hora"],
  4: ["nome", "empresa", "data_hora", "instrucoes"],
};

function defaultVariables(count: number): TemplateVariableKey[] {
  if (DEFAULT_VARIABLES[count]) return [...DEFAULT_VARIABLES[count]];
  return [...DEFAULT_VARIABLES[4], ...Array<TemplateVariableKey>(count - 4).fill("instrucoes")];
}

const STATUS_STYLES: Record<ConfirmationStatus, string> = {
  scheduled: "bg-surface-subtle text-text-body",
  sent: "bg-blue-500/15 text-blue-300",
  confirmed: "bg-green-500/15 text-green-400",
  cancel_requested: "bg-yellow-500/15 text-yellow-300",
  cancelled: "bg-red-500/15 text-red-300",
  reschedule_requested: "bg-yellow-500/15 text-yellow-300",
  rescheduled: "bg-purple-500/15 text-purple-300",
  no_response: "bg-orange-500/15 text-orange-300",
};

const INPUT =
  "rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-sm text-text-strong focus:border-brand-primary focus:outline-none";

let nextKey = 1;

function toDuration(minutes: number): Duration {
  const { value, unit } = splitOffset(minutes);
  return { value: String(value), unit };
}

function formFromSettings(settings: ConfirmationSettings): FormState {
  return {
    enabled: settings.enabled,
    reminders: settings.reminders.map((reminder) => ({
      key: nextKey++,
      offset: toDuration(reminder.offset_minutes),
      template: reminder.template_name ?? "",
      variables: [...reminder.template_variables],
    })),
    followupEnabled: settings.no_response_followup_minutes !== null,
    followup: toDuration(settings.no_response_followup_minutes ?? 240),
    deadline: toDuration(settings.no_response_deadline_minutes),
    action: settings.no_response_action,
    releaseTemplate: settings.release_template_name ?? "",
    releaseVariables: [...(settings.release_template_variables ?? [])],
    quietStart: settings.quiet_hours.start,
    quietEnd: settings.quiet_hours.end,
    instructions: settings.pre_appointment_instructions ?? "",
    timezone: settings.timezone,
  };
}

function durationMinutes(duration: Duration): number | null {
  const value = Number(duration.value.replace(",", "."));
  if (!duration.value.trim() || !Number.isFinite(value) || value < 0) return null;
  return toMinutes(value, duration.unit);
}

function inRange(value: number | null, [min, max]: readonly [number, number]) {
  return value !== null && value >= min && value <= max;
}

/** Hoje (AAAA-MM-DD) no fuso informado. */
function todayIn(timezone: string, plusDays = 0): string {
  const date = new Date(Date.now() + plusDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(date);
}

function DurationInput({
  id,
  label,
  duration,
  onChange,
  t,
}: {
  id: string;
  label: string;
  duration: Duration;
  onChange: (duration: Duration) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs text-text-body">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="number"
          min={0}
          inputMode="numeric"
          value={duration.value}
          onChange={(event) => onChange({ ...duration, value: event.target.value })}
          className={`${INPUT} w-24`}
        />
        <select
          aria-label={t("units.label")}
          value={duration.unit}
          onChange={(event) => onChange({ ...duration, unit: event.target.value as Unit })}
          className={INPUT}
        >
          <option value="hours">{t("units.hours")}</option>
          <option value="minutes">{t("units.minutes")}</option>
        </select>
      </div>
    </div>
  );
}

/** Template aprovado + o valor de cada {{n}} (lembretes e aviso de vaga liberada). */
function TemplateSelect({
  id,
  label,
  value,
  templates,
  onChange,
  t,
}: {
  id: string;
  label: string;
  value: string;
  templates: WhatsAppTemplate[];
  onChange: (name: string) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs text-text-body">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={INPUT}>
        <option value="">{t("reminders.noTemplate")}</option>
        {value && !templates.some((tpl) => tpl.name === value) && <option value={value}>{value}</option>}
        {templates.map((tpl) => (
          <option key={`${tpl.name}-${tpl.language}`} value={tpl.name}>
            {tpl.name} ({tpl.language})
          </option>
        ))}
      </select>
    </div>
  );
}

function TemplateVariablesInput({
  idPrefix,
  count,
  variables,
  onChange,
  t,
}: {
  idPrefix: string;
  count: number;
  variables: TemplateVariableKey[];
  onChange: (variables: TemplateVariableKey[]) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  if (count === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs text-text-weak">{t("reminders.variablesHint")}</p>
      <div className="flex flex-wrap gap-3">
        {Array.from({ length: count }, (_, position) => (
          <div key={position} className="space-y-1">
            <label htmlFor={`${idPrefix}-var-${position}`} className="text-xs text-text-body">
              {`{{${position + 1}}}`}
            </label>
            <select
              id={`${idPrefix}-var-${position}`}
              value={variables[position] ?? "nome"}
              onChange={(event) => {
                const next = [...variables];
                while (next.length < count) next.push("nome");
                next[position] = event.target.value as TemplateVariableKey;
                onChange(next.slice(0, count));
              }}
              className={INPUT}
            >
              {TEMPLATE_VARIABLE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(`variables.${key}`)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

type Props = {
  api: AppointmentConfirmationApi;
  templatesApi: TemplatesApi;
  onSessionExpired?: () => void;
};

/**
 * Confirmação automática de agendamento (EDI-141): liga/desliga, lembretes com
 * antecedência e template, segundo aviso, ação sem resposta, horário de silêncio,
 * instruções pré-consulta e a lista de confirmações. Usado no portal e no admin.
 */
export function AppointmentConfirmationManager({ api, templatesApi, onSessionExpired }: Props) {
  const t = useTranslations("portal.appointmentConfirmation");
  const locale = useLocale();
  const [form, setForm] = useState<FormState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [filter, setFilter] = useState<ConfirmationFilter>({});
  const [items, setItems] = useState<ConfirmationItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  // Cada pedido tem uma chave (filtro + recarga); está carregando enquanto a última resposta é de outra chave.
  const [settingsReload, setSettingsReload] = useState(0);
  const [listReload, setListReload] = useState(0);
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const listKey = `${filter.from ?? ""}|${filter.to ?? ""}|${filter.status ?? ""}|${listReload}`;
  const listLoading = Boolean(filter.from) && loadedListKey !== listKey;

  const expired = useCallback(
    (status: number) => {
      if (status === 401 && onSessionExpired) {
        onSessionExpired();
        return true;
      }
      return false;
    },
    [onSessionExpired],
  );

  useEffect(() => {
    let cancelled = false;
    void api.getSettings().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (!expired(result.status)) setLoadError(true);
        return;
      }
      setLoadError(false);
      setForm(formFromSettings(result.data));
      setFilter((current) =>
        current.from ? current : { from: todayIn(result.data.timezone), to: todayIn(result.data.timezone, 14) },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [api, expired, settingsReload]);

  useEffect(() => {
    let cancelled = false;
    void templatesApi.list().then((result) => {
      if (!cancelled && result.ok) setTemplates(result.data.templates.filter((tpl) => tpl.status === "APPROVED"));
    });
    return () => {
      cancelled = true;
    };
  }, [templatesApi]);

  useEffect(() => {
    if (!filter.from) return;
    let cancelled = false;
    void api.list(filter).then((result) => {
      if (cancelled) return;
      setLoadedListKey(listKey);
      if (!result.ok) {
        if (!expired(result.status)) setListError(result.detail ?? t("errors.list"));
        return;
      }
      setListError(null);
      setItems(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [api, expired, filter, listKey, t]);

  const templatesByName = useMemo(() => new Map(templates.map((tpl) => [tpl.name, tpl])), [templates]);

  const variableCount = (name: string) => {
    const tpl = templatesByName.get(name);
    return tpl ? templateVariables(tpl.body).length : 0;
  };

  const update = (changes: Partial<FormState>) => setForm((current) => (current ? { ...current, ...changes } : current));

  const updateReminder = (key: number, changes: Partial<ReminderForm>) =>
    setForm((current) =>
      current
        ? { ...current, reminders: current.reminders.map((r) => (r.key === key ? { ...r, ...changes } : r)) }
        : current,
    );

  const chooseTemplate = (key: number, name: string) =>
    updateReminder(key, { template: name, variables: name ? defaultVariables(variableCount(name)) : [] });

  const addReminder = () =>
    setForm((current) =>
      current && current.reminders.length < MAX_REMINDERS
        ? {
            ...current,
            reminders: [...current.reminders, { key: nextKey++, offset: { value: "2", unit: "hours" }, template: "", variables: [] }],
          }
        : current,
    );

  const removeReminder = (key: number) =>
    setForm((current) => (current ? { ...current, reminders: current.reminders.filter((r) => r.key !== key) } : current));

  /** Monta o corpo do PUT; devolve a chave do erro de validação quando algo está fora do intervalo. */
  const buildPayload = (state: FormState): ConfirmationSettings | { error: string } => {
    const offsets = state.reminders.map((r) => durationMinutes(r.offset));
    if (offsets.some((value) => !inRange(value, OFFSET_RANGE))) return { error: "validation.offset" };
    if (new Set(offsets).size !== offsets.length) return { error: "validation.duplicate" };
    if (state.enabled && offsets.length === 0) return { error: "validation.noReminders" };
    const followup = state.followupEnabled ? durationMinutes(state.followup) : null;
    if (state.followupEnabled && !inRange(followup, FOLLOWUP_RANGE)) return { error: "validation.followup" };
    const deadline = durationMinutes(state.deadline);
    if (!inRange(deadline, DEADLINE_RANGE)) return { error: "validation.deadline" };
    if (state.action === "release_slot" && (deadline as number) < RELEASE_SLOT_MIN_DEADLINE) {
      return { error: "validation.releaseSlotDeadline" };
    }
    if (offsets.length && (deadline as number) >= Math.min(...(offsets as number[]))) {
      return { error: "validation.deadlineBeforeReminder" };
    }
    if (!/^\d{2}:\d{2}$/.test(state.quietStart) || !/^\d{2}:\d{2}$/.test(state.quietEnd)) {
      return { error: "validation.quiet" };
    }
    return {
      enabled: state.enabled,
      reminders: state.reminders.map((r, index) => ({
        offset_minutes: offsets[index] as number,
        template_name: r.template || null,
        template_variables: r.template ? r.variables : [],
      })),
      no_response_followup_minutes: followup,
      no_response_deadline_minutes: deadline as number,
      no_response_action: state.action,
      release_template_name: state.releaseTemplate || null,
      release_template_variables: state.releaseTemplate ? state.releaseVariables : [],
      quiet_hours: { start: state.quietStart, end: state.quietEnd },
      pre_appointment_instructions: state.instructions.trim() || null,
      timezone: state.timezone,
    };
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const payload = buildPayload(form);
    if ("error" in payload) {
      setMessage({ kind: "error", text: t(payload.error) });
      return;
    }
    setSaving(true);
    setMessage(null);
    const result = await api.saveSettings(payload);
    setSaving(false);
    if (!result.ok) {
      if (expired(result.status)) return;
      setMessage({ kind: "error", text: result.detail ?? t("errors.save") });
      return;
    }
    setForm(formFromSettings(result.data));
    setMessage({ kind: "ok", text: t("saved") });
  };

  const formatDateTime = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "short",
          timeStyle: "short",
          timeZone: form?.timezone ?? "America/Sao_Paulo",
        }).format(new Date(value))
      : "—";

  return (
    <section
      aria-labelledby="appointment-confirmation-heading"
      className="space-y-6 rounded-card border border-border-subtle bg-surface-base/60 p-5 backdrop-blur-xl sm:p-7"
    >
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          <h2 id="appointment-confirmation-heading" className="text-lg font-bold text-text-strong">
            {t("title")}
          </h2>
        </div>
        <p className="text-sm text-text-weak">{t("subtitle")}</p>
      </header>

      {!form && !loadError && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      )}

      {loadError && (
        <div className="flex items-center gap-3 text-sm text-red-300" role="alert">
          <TriangleAlert className="h-4 w-4" aria-hidden="true" />
          {t("errors.load")}
          <button
            type="button"
            onClick={() => {
              setLoadError(false);
              setSettingsReload((value) => value + 1);
            }}
            className="text-brand-primary hover:underline"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {form && (
        <form className="space-y-6" onSubmit={save} noValidate>
          <label className="flex items-center gap-3 text-sm font-semibold text-text-strong">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) => update({ enabled: event.target.checked })}
              className="h-4 w-4 accent-brand-primary"
            />
            {t("enabled")}
          </label>

          <p className="flex items-start gap-2 text-xs text-text-weak">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {t("officialHint")}
          </p>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-text-strong">{t("reminders.title")}</legend>
            <p className="text-xs text-text-weak">{t("reminders.hint")}</p>
            {form.reminders.length === 0 && <p className="text-sm text-text-body">{t("reminders.empty")}</p>}
            {form.reminders.map((reminder, index) => {
              const count = reminder.template ? variableCount(reminder.template) : 0;
              return (
                <div key={reminder.key} className="space-y-3 rounded-card border border-border-subtle p-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <DurationInput
                      id={`reminder-offset-${reminder.key}`}
                      label={t("reminders.offset", { number: index + 1 })}
                      duration={reminder.offset}
                      onChange={(offset) => updateReminder(reminder.key, { offset })}
                      t={t}
                    />
                    <TemplateSelect
                      id={`reminder-template-${reminder.key}`}
                      label={t("reminders.template")}
                      value={reminder.template}
                      templates={templates}
                      onChange={(name) => chooseTemplate(reminder.key, name)}
                      t={t}
                    />
                    <button
                      type="button"
                      onClick={() => removeReminder(reminder.key)}
                      aria-label={t("reminders.remove", { number: index + 1 })}
                      className="ml-auto rounded-card p-2 text-text-body hover:bg-surface-subtle hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <TemplateVariablesInput
                    idPrefix={`reminder-${reminder.key}`}
                    count={count}
                    variables={reminder.variables}
                    onChange={(variables) => updateReminder(reminder.key, { variables })}
                    t={t}
                  />
                </div>
              );
            })}
            <button
              type="button"
              onClick={addReminder}
              disabled={form.reminders.length >= MAX_REMINDERS}
              className="flex items-center gap-2 rounded-card border border-brand-primary/40 px-3 py-2 text-sm font-semibold text-brand-primary hover:bg-brand-primary/10 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("reminders.add")}
            </button>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-text-strong">{t("noResponse.title")}</legend>
            <label className="flex items-center gap-3 text-sm text-text-body">
              <input
                type="checkbox"
                checked={form.followupEnabled}
                onChange={(event) => update({ followupEnabled: event.target.checked })}
                className="h-4 w-4 accent-brand-primary"
              />
              {t("noResponse.followupToggle")}
            </label>
            <div className="flex flex-wrap gap-4">
              {form.followupEnabled && (
                <DurationInput
                  id="confirmation-followup"
                  label={t("noResponse.followup")}
                  duration={form.followup}
                  onChange={(followup) => update({ followup })}
                  t={t}
                />
              )}
              <DurationInput
                id="confirmation-deadline"
                label={t("noResponse.deadline")}
                duration={form.deadline}
                onChange={(deadline) => update({ deadline })}
                t={t}
              />
            </div>
            <div className="space-y-2" role="radiogroup" aria-label={t("noResponse.action")}>
              <p className="text-xs text-text-body">{t("noResponse.action")}</p>
              {(["notify", "release_slot"] as const).map((action) => (
                <label key={action} className="flex items-start gap-3 text-sm text-text-body">
                  <input
                    type="radio"
                    name="no-response-action"
                    value={action}
                    checked={form.action === action}
                    onChange={() => update({ action })}
                    className="mt-1 h-4 w-4 accent-brand-primary"
                  />
                  <span>
                    <span className="font-semibold text-text-strong">{t(`noResponse.actions.${action}.label`)}</span>
                    <span className="block text-xs text-text-weak">{t(`noResponse.actions.${action}.hint`)}</span>
                  </span>
                </label>
              ))}
            </div>
            {form.action === "release_slot" && (
              <div className="space-y-3 rounded-card border border-border-subtle p-4">
                <TemplateSelect
                  id="release-template"
                  label={t("releaseNotice.template")}
                  value={form.releaseTemplate}
                  templates={templates}
                  onChange={(name) =>
                    update({
                      releaseTemplate: name,
                      releaseVariables: name ? defaultVariables(variableCount(name)) : [],
                    })
                  }
                  t={t}
                />
                <TemplateVariablesInput
                  idPrefix="release"
                  count={form.releaseTemplate ? variableCount(form.releaseTemplate) : 0}
                  variables={form.releaseVariables}
                  onChange={(releaseVariables) => update({ releaseVariables })}
                  t={t}
                />
                <p className="text-xs text-text-weak">{t("releaseNotice.hint")}</p>
                {!form.releaseTemplate && (
                  <p className="flex items-start gap-2 text-xs text-text-body" role="note">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {t("releaseNotice.missing")}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-text-strong">{t("quiet.title")}</legend>
            <div className="flex flex-wrap gap-4">
              <div className="space-y-1">
                <label htmlFor="quiet-start" className="text-xs text-text-body">
                  {t("quiet.start")}
                </label>
                <input
                  id="quiet-start"
                  type="time"
                  value={form.quietStart}
                  onChange={(event) => update({ quietStart: event.target.value })}
                  className={INPUT}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="quiet-end" className="text-xs text-text-body">
                  {t("quiet.end")}
                </label>
                <input
                  id="quiet-end"
                  type="time"
                  value={form.quietEnd}
                  onChange={(event) => update({ quietEnd: event.target.value })}
                  className={INPUT}
                />
              </div>
            </div>
            <p className="text-xs text-text-weak">{t("quiet.hint", { timezone: form.timezone })}</p>
          </fieldset>

          <div className="space-y-1">
            <label htmlFor="pre-appointment-instructions" className="text-sm font-semibold text-text-strong">
              {t("instructions.title")}
            </label>
            <textarea
              id="pre-appointment-instructions"
              rows={3}
              maxLength={MAX_INSTRUCTIONS}
              value={form.instructions}
              placeholder={t("instructions.placeholder")}
              onChange={(event) => update({ instructions: event.target.value })}
              className={`${INPUT} w-full`}
            />
            <p className="text-xs text-text-weak">
              {t("instructions.counter", { count: form.instructions.length, max: MAX_INSTRUCTIONS })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-card bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              {t("save")}
            </button>
            {message && (
              <p
                role={message.kind === "error" ? "alert" : "status"}
                className={`text-sm ${message.kind === "error" ? "text-red-300" : "text-green-400"}`}
              >
                {message.text}
              </p>
            )}
          </div>
        </form>
      )}

      {form && (
        <div className="space-y-3 border-t border-border-subtle pt-6">
          <h3 className="text-sm font-semibold text-text-strong">{t("list.title")}</h3>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="confirmations-from" className="text-xs text-text-body">
                {t("list.from")}
              </label>
              <input
                id="confirmations-from"
                type="date"
                value={filter.from ?? ""}
                onChange={(event) => setFilter({ ...filter, from: event.target.value || undefined })}
                className={INPUT}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="confirmations-to" className="text-xs text-text-body">
                {t("list.to")}
              </label>
              <input
                id="confirmations-to"
                type="date"
                value={filter.to ?? ""}
                onChange={(event) => setFilter({ ...filter, to: event.target.value || undefined })}
                className={INPUT}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="confirmations-status" className="text-xs text-text-body">
                {t("list.status")}
              </label>
              <select
                id="confirmations-status"
                value={filter.status ?? ""}
                onChange={(event) =>
                  setFilter({ ...filter, status: (event.target.value || undefined) as ConfirmationStatus | undefined })
                }
                className={INPUT}
              >
                <option value="">{t("list.allStatuses")}</option>
                {CONFIRMATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`statuses.${status}`)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setListReload((value) => value + 1)}
              aria-label={t("list.refresh")}
              className="rounded-card p-2 text-text-body hover:bg-surface-subtle"
            >
              <RefreshCw className={`h-4 w-4 ${listLoading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>

          {listError && (
            <p className="text-sm text-red-300" role="alert">
              {listError}
            </p>
          )}
          {items && items.length === 0 && !listError && <p className="text-sm text-text-body">{t("list.empty")}</p>}
          {items && items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-text-weak">
                  <tr>
                    <th className="py-2 pr-3 font-medium">{t("list.columns.startsAt")}</th>
                    <th className="py-2 pr-3 font-medium">{t("list.columns.patient")}</th>
                    <th className="py-2 pr-3 font-medium">{t("list.columns.professional")}</th>
                    <th className="py-2 pr-3 font-medium">{t("list.columns.source")}</th>
                    <th className="py-2 pr-3 font-medium">{t("list.columns.status")}</th>
                    <th className="py-2 font-medium">{t("list.columns.lastMessage")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.appointment_id} className="border-t border-border-subtle text-text-body">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(item.starts_at)}</td>
                      <td className="py-2 pr-3">
                        <span className="block text-text-strong">{item.patient_name ?? "—"}</span>
                        <span className="text-xs text-text-weak">{item.patient_phone ?? ""}</span>
                      </td>
                      <td className="py-2 pr-3">{item.professional ?? "—"}</td>
                      <td className="py-2 pr-3">{t(`sources.${item.source}`)}</td>
                      <td className="py-2 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[item.status]}`}>
                          {t(`statuses.${item.status}`)}
                        </span>
                      </td>
                      <td className="py-2 whitespace-nowrap">{formatDateTime(item.last_message_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
