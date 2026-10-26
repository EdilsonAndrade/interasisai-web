"use client";

import { Hand, Loader2, RefreshCw, Save, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  getClientConversationSettings,
  updateClientConversationSettings,
  type ClientConversationSettings,
  type ClientConversationSettingsUpdate,
} from "@/services/clientPortal";

const EDITABLE_RANGES = {
  human_takeover_pause_minutes: [1, 1440],
  human_takeover_grace_minutes: [1, 60],
} as const;

type EditableField = keyof typeof EDITABLE_RANGES;
const EDITABLE_FIELDS = Object.keys(EDITABLE_RANGES) as EditableField[];

/** Atendimento humano (EDI-134): tempos da pausa da IA quando o cliente responde pelo celular. */
export function PortalHumanHandoffPanel({ onSessionExpired }: { onSessionExpired: () => void }) {
  const t = useTranslations("portal.handoff");
  const [settings, setSettings] = useState<ClientConversationSettings | null>(null);
  const [edited, setEdited] = useState<ClientConversationSettingsUpdate | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const result = await getClientConversationSettings();
    if (!result.ok && (result.status === 401 || result.status === 403)) {
      onSessionExpired();
      return;
    }
    if (result.ok) setSettings(result.data);
    setLoadFailed(!result.ok);
    setLoading(false);
  }, [onSessionExpired]);

  useEffect(() => {
    let cancelled = false;
    void getClientConversationSettings().then((result) => {
      if (cancelled) return;
      if (!result.ok && (result.status === 401 || result.status === 403)) {
        onSessionExpired();
        return;
      }
      if (result.ok) setSettings(result.data);
      setLoadFailed(!result.ok);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [onSessionExpired]);

  const values: ClientConversationSettingsUpdate | null =
    edited ??
    (settings && {
      human_takeover_pause_minutes: settings.human_takeover_pause_minutes,
      human_takeover_grace_minutes: settings.human_takeover_grace_minutes,
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values) return;
    const invalid = EDITABLE_FIELDS.find((field) => {
      const [min, max] = EDITABLE_RANGES[field];
      return !Number.isInteger(values[field]) || values[field] < min || values[field] > max;
    });
    if (invalid) {
      const [min, max] = EDITABLE_RANGES[invalid];
      setMessage({ kind: "error", text: t("errors.range", { field: t(`fields.${invalid}.label`), min, max }) });
      return;
    }
    setSaving(true);
    setMessage(null);
    const result = await updateClientConversationSettings(values);
    setSaving(false);
    if (!result.ok) {
      if (result.status === 401) {
        onSessionExpired();
        return;
      }
      setMessage({ kind: "error", text: result.detail ?? t("errors.save") });
      return;
    }
    setSettings(result.data);
    setEdited(null);
    setMessage({ kind: "ok", text: t("saved") });
  };

  return (
    <section
      aria-labelledby="portal-handoff-heading"
      className="space-y-6 rounded-card border border-border-subtle bg-surface-base/60 p-5 backdrop-blur-xl sm:p-7"
    >
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Hand className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          <h2 id="portal-handoff-heading" className="text-lg font-bold text-text-strong">
            {t("title")}
          </h2>
        </div>
        {values && (
          <p className="text-sm text-text-weak">
            {t("explanation", {
              pause: values.human_takeover_pause_minutes,
              grace: values.human_takeover_grace_minutes,
            })}
          </p>
        )}
      </header>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      )}

      {loadFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-300">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("errors.load")}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 text-brand-primary hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {settings && values && (
        <>
          <form className="space-y-4" onSubmit={submit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              {EDITABLE_FIELDS.map((field) => {
                const [min, max] = EDITABLE_RANGES[field];
                const id = `handoff-${field}`;
                return (
                  <div key={field} className="space-y-1">
                    <label htmlFor={id} className="text-sm text-text-body">
                      {t(`fields.${field}.label`)}
                    </label>
                    <input
                      id={id}
                      type="number"
                      inputMode="numeric"
                      min={min}
                      max={max}
                      step={1}
                      value={Number.isNaN(values[field]) ? "" : values[field]}
                      onChange={(event) => setEdited({ ...values, [field]: event.target.valueAsNumber })}
                      aria-describedby={`${id}-hint`}
                      className="w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-text-strong focus:border-brand-primary focus:outline-none"
                    />
                    <p id={`${id}-hint`} className="text-xs text-text-weak">
                      {t(`fields.${field}.hint`, { min, max })}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60"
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

          <div className="space-y-2 rounded-card border border-border-subtle p-4 text-sm">
            <h3 className="font-semibold text-text-strong">{t("readOnly.title")}</h3>
            <p className="text-text-body">
              {t("readOnly.antiLoop", {
                count: settings.auto_reply_max_count,
                window: settings.auto_reply_window_minutes,
                hours: settings.auto_reply_pause_hours,
              })}
            </p>
            <p className="text-text-body">
              {settings.save_external_messages ? t("readOnly.externalOn") : t("readOnly.externalOff")}
            </p>
            <p className="text-text-body">{t("readOnly.optOut")}</p>
            <p className="text-xs text-text-weak">{t("readOnly.adminOnly")}</p>
          </div>
        </>
      )}
    </section>
  );
}
