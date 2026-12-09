"use client";

import { Info, Loader2, MessageSquareText, Plus, RefreshCw, Trash2, TriangleAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  normalizeTemplateName,
  templateVariables,
  type TemplateCategory,
  type TemplateInput,
  type TemplateList,
  type TemplatesApi,
  type TemplatesResult,
  type TemplateSuggestion,
  type WhatsAppTemplate,
} from "@/services/whatsappTemplates";

const LANGUAGES = ["pt_BR", "en_US", "es"] as const;
const CATEGORIES: TemplateCategory[] = ["UTILITY", "MARKETING"];
const KNOWN_STATUSES = ["APPROVED", "PENDING", "REJECTED", "PAUSED", "DISABLED"] as const;
const MAX_BUTTONS = 3;
const MAX_BUTTON_TEXT = 25;

const STATUS_STYLES: Record<string, string> = {
  APPROVED: "bg-green-500/15 text-green-400",
  PENDING: "bg-yellow-500/15 text-yellow-300",
  REJECTED: "bg-red-500/15 text-red-300",
};

type FormState = {
  suggestion: string;
  name: string;
  language: string;
  category: TemplateCategory;
  body: string;
  examples: Record<number, string>;
  buttons: string[];
};

const EMPTY_FORM: FormState = {
  suggestion: "",
  name: "",
  language: "pt_BR",
  category: "UTILITY",
  body: "",
  examples: {},
  buttons: [],
};

function formFromSuggestion(suggestion: TemplateSuggestion): FormState {
  return {
    suggestion: suggestion.key,
    name: suggestion.name,
    language: suggestion.language,
    category: suggestion.category,
    body: suggestion.body,
    examples: Object.fromEntries(suggestion.examples.map((example, index) => [index + 1, example])),
    buttons: suggestion.buttons.map((button) => button.text),
  };
}

/**
 * Templates do WhatsApp Oficial (EDI-140): lista com status de aprovação da Meta,
 * criação a partir de um modelo sugerido e exclusão. Usado no portal e no admin.
 */
export function WhatsAppTemplatesManager({
  api,
  onSessionExpired,
}: {
  api: TemplatesApi;
  onSessionExpired?: () => void;
}) {
  const t = useTranslations("portal.templates");
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [synced, setSynced] = useState(true);
  const [suggestions, setSuggestions] = useState<TemplateSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ key: string; detail: string | null } | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const failure = useCallback(
    (result: Extract<TemplatesResult<unknown>, { ok: false }>) => {
      if (result.status === 401) onSessionExpired?.();
      const key = result.status === 404 ? "notConnected" : result.status === 0 || result.status >= 502 ? "unavailable" : "generic";
      return { key, detail: result.detail };
    },
    [onSessionExpired],
  );

  const applyLoaded = useCallback(
    ([list, suggestionList]: [TemplatesResult<TemplateList>, TemplatesResult<TemplateSuggestion[]>]) => {
      if (list.ok) {
        setTemplates(list.data.templates);
        setSynced(list.data.synced);
        setError(null);
      } else {
        setError(failure(list));
      }
      if (suggestionList.ok) setSuggestions(suggestionList.data);
      setLoading(false);
    },
    [failure],
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.all([api.list(), api.suggestions()]).then((results) => {
      if (!cancelled) applyLoaded(results);
    });
    return () => {
      cancelled = true;
    };
  }, [api, applyLoaded]);

  function reload() {
    setLoading(true);
    setError(null);
    void Promise.all([api.list(), api.suggestions()]).then(applyLoaded);
  }

  const variables = useMemo(() => templateVariables(form?.body ?? ""), [form?.body]);

  function update(changes: Partial<FormState>) {
    setForm((current) => (current ? { ...current, ...changes } : current));
  }

  function chooseSuggestion(key: string) {
    const suggestion = suggestions.find((item) => item.key === key);
    setForm(suggestion ? formFromSuggestion(suggestion) : { ...EMPTY_FORM });
    setFormError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    const input: TemplateInput = {
      name: form.name,
      language: form.language,
      category: form.category,
      body: form.body.trim(),
      examples: variables.map((number) => (form.examples[number] ?? "").trim()),
      buttons: form.buttons.map((text) => ({ type: "QUICK_REPLY" as const, text: text.trim() })),
    };
    if (input.examples.some((example) => !example)) {
      setFormError(t("form.missingExamples"));
      return;
    }
    setSaving(true);
    setFormError(null);
    const result = await api.create(input);
    setSaving(false);
    if (!result.ok) {
      if (result.status === 401) onSessionExpired?.();
      setFormError(result.detail ?? t("errors.generic"));
      return;
    }
    setTemplates((current) => [result.data, ...current.filter((item) => item.name !== result.data.name || item.language !== result.data.language)]);
    setForm(null);
  }

  async function remove(name: string) {
    setDeleting(name);
    const result = await api.remove(name);
    setDeleting(null);
    setConfirmingDelete(null);
    if (!result.ok) {
      setError(failure(result));
      return;
    }
    setTemplates((current) => current.filter((item) => item.name !== name));
  }

  const statusLabel = (status: string) =>
    (KNOWN_STATUSES as readonly string[]).includes(status) ? t(`status.${status}`) : status;

  return (
    <section aria-labelledby="whatsapp-templates-heading" className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-5 w-5 text-brand-primary" aria-hidden="true" />
            <h3 id="whatsapp-templates-heading" className="text-base font-bold text-text-strong">
              {t("title")}
            </h3>
          </div>
          <p className="text-sm text-text-weak">{t("subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-control border border-border-subtle px-3 py-1.5 text-sm text-text-body hover:border-brand-primary disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("refresh")}
          </button>
          {!form && (
            <button
              type="button"
              onClick={() => {
                setForm({ ...EMPTY_FORM });
                setFormError(null);
              }}
              className="inline-flex items-center gap-1 rounded-control bg-brand-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("new")}
            </button>
          )}
        </div>
      </header>

      <p className="flex gap-2 text-xs text-text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {t("cost")}
      </p>

      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-red-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {t(`errors.${error.key}`)}
            {error.detail && <span className="block text-xs text-red-200/80">{error.detail}</span>}
          </span>
        </p>
      )}

      {form && (
        <form
          onSubmit={submit}
          aria-label={t("form.title")}
          className="space-y-4 rounded-card border border-border-subtle bg-surface-base/60 p-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-text-strong">{t("form.title")}</h4>
            <button type="button" onClick={() => setForm(null)} aria-label={t("form.cancel")} className="text-text-muted">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {suggestions.length > 0 && (
            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-body">{t("form.suggestion")}</span>
              <select
                value={form.suggestion}
                onChange={(event) => chooseSuggestion(event.target.value)}
                className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
              >
                <option value="">{t("form.blank")}</option>
                {suggestions.map((suggestion) => (
                  <option key={suggestion.key} value={suggestion.key}>
                    {suggestion.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-sm sm:col-span-1">
              <span className="font-semibold text-text-body">{t("form.name")}</span>
              <input
                required
                value={form.name}
                onChange={(event) => update({ name: normalizeTemplateName(event.target.value) })}
                className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
              />
              <span className="block text-xs text-text-muted">{t("form.nameHint")}</span>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-body">{t("form.language")}</span>
              <select
                value={form.language}
                onChange={(event) => update({ language: event.target.value })}
                className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
              >
                {LANGUAGES.map((language) => (
                  <option key={language} value={language}>
                    {t(`languages.${language}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-body">{t("form.category")}</span>
              <select
                value={form.category}
                onChange={(event) => update({ category: event.target.value as TemplateCategory })}
                className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`categories.${category}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold text-text-body">{t("form.body")}</span>
            <textarea
              required
              rows={4}
              maxLength={1024}
              value={form.body}
              onChange={(event) => update({ body: event.target.value })}
              className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
            />
            <span className="block text-xs text-text-muted">{t("form.bodyHint")}</span>
          </label>

          {variables.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-text-body">{t("form.examples")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {variables.map((number) => (
                  <label key={number} className="block space-y-1 text-sm">
                    <span className="text-xs text-text-muted">{`{{${number}}}`}</span>
                    <input
                      aria-label={`${t("form.example")} {{${number}}}`}
                      value={form.examples[number] ?? ""}
                      onChange={(event) => update({ examples: { ...form.examples, [number]: event.target.value } })}
                      className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-text-strong"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-text-body">{t("form.buttons")}</legend>
            {form.buttons.map((text, index) => (
              <div key={index} className="flex gap-2">
                <input
                  aria-label={`${t("form.buttonText")} ${index + 1}`}
                  value={text}
                  maxLength={MAX_BUTTON_TEXT}
                  onChange={(event) =>
                    update({ buttons: form.buttons.map((item, i) => (i === index ? event.target.value : item)) })
                  }
                  className="w-full rounded-control border border-border-subtle bg-surface-page px-3 py-2 text-sm text-text-strong"
                />
                <button
                  type="button"
                  onClick={() => update({ buttons: form.buttons.filter((_, i) => i !== index) })}
                  aria-label={`${t("form.removeButton")} ${index + 1}`}
                  className="rounded-control border border-border-subtle px-2 text-text-muted hover:text-red-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            {form.buttons.length < MAX_BUTTONS && (
              <button
                type="button"
                onClick={() => update({ buttons: [...form.buttons, ""] })}
                className="inline-flex items-center gap-1 text-sm text-brand-primary"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("form.addButton")}
              </button>
            )}
          </fieldset>

          {formError && (
            <p role="alert" className="text-sm text-red-300">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-control bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? t("form.submitting") : t("form.submit")}
            </button>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-control border border-border-subtle px-4 py-2 text-sm text-text-body"
            >
              {t("form.cancel")}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      ) : (
        <>
          {!synced && <p className="text-xs text-yellow-300">{t("notSynced")}</p>}
          {templates.length === 0 && !error && <p className="text-sm text-text-weak">{t("empty")}</p>}
          <ul className="space-y-3">
            {templates.map((template) => (
              <li
                key={`${template.name}-${template.language}`}
                data-template={template.name}
                className="space-y-2 rounded-card border border-border-subtle bg-surface-base/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-text-strong">
                    {template.name}
                    <span className="ml-2 text-xs font-normal text-text-muted">
                      {template.language} · {template.category}
                    </span>
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      STATUS_STYLES[template.status] ?? "bg-surface-page text-text-muted"
                    }`}
                  >
                    {statusLabel(template.status)}
                  </span>
                </div>
                <p className="whitespace-pre-line text-sm text-text-body">{template.body}</p>
                {template.buttons.length > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label={t("form.buttons")}>
                    {template.buttons.map((button) => (
                      <li
                        key={button.text}
                        className="rounded-control border border-brand-primary/30 px-2 py-0.5 text-xs text-brand-primary"
                      >
                        {button.text}
                      </li>
                    ))}
                  </ul>
                )}
                {template.rejected_reason && (
                  <p className="text-xs text-red-300">
                    {t("rejectedReason")}: {template.rejected_reason}
                  </p>
                )}
                {confirmingDelete === template.name ? (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-text-body">{t("confirmDelete")}</span>
                    <button
                      type="button"
                      onClick={() => void remove(template.name)}
                      disabled={deleting === template.name}
                      className="rounded-control bg-red-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {deleting === template.name ? t("deleting") : t("delete")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(null)}
                      className="rounded-control border border-border-subtle px-3 py-1 text-xs text-text-body"
                    >
                      {t("form.cancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(template.name)}
                    aria-label={`${t("delete")} ${template.name}`}
                    className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("delete")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
