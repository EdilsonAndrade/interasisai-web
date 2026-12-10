"use client";

import { BarChart3, Loader2, RefreshCw, Save, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import {
  getClientResults,
  getClientResultsSettings,
  updateClientResultsSettings,
  type ClientResults,
} from "@/services/clientPortal";

type Period = { start?: string; end?: string };

const MAX_TICKET = 999999.99;

/** "2026-11-01" → data curta no idioma da página (sem deslocar o dia pelo fuso do navegador). */
function formatDay(value: string, locale: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

function formatFullDay(value: string, locale: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

function formatMoney(value: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(Number(value));
}

function StatGroup({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <div className="space-y-3 rounded-card border border-border-subtle p-4">
      <h3 className="text-sm font-semibold text-text-strong">{title}</h3>
      <dl className="grid grid-cols-2 gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="space-y-0.5">
            <dt className="text-xs text-text-weak">{label}</dt>
            <dd className="text-xl font-bold text-text-strong">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Painel de resultados (D5): o que a agenda inteligente recuperou no período. */
export function PortalResultsPanel({ onSessionExpired }: { onSessionExpired: () => void }) {
  const t = useTranslations("portal.results");
  const locale = useLocale();
  const [period, setPeriod] = useState<Period>({});
  const [draft, setDraft] = useState<Period>({});
  const [results, setResults] = useState<ClientResults | null>(null);
  // Cada pedido tem uma chave (período + recarga); está carregando enquanto a última resposta é de outra chave.
  const [reload, setReload] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  // Código do erro (ou o detalhe do backend), traduzido no render.
  const [error, setError] = useState<{ key: "load" | "period" } | { detail: string } | null>(null);
  const [ticket, setTicket] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const requestKey = `${period.start ?? ""}|${period.end ?? ""}|${reload}`;
  const loading = loadedKey !== requestKey;
  const refresh = () => setReload((value) => value + 1);

  useEffect(() => {
    let cancelled = false;
    void getClientResults(period).then((result) => {
      if (cancelled) return;
      if (!result.ok && (result.status === 401 || result.status === 403)) {
        onSessionExpired();
        return;
      }
      setLoadedKey(requestKey);
      if (!result.ok) {
        setError(result.status === 422 && result.detail ? { detail: result.detail } : { key: "load" });
        return;
      }
      setError(null);
      setResults(result.data);
      setDraft({ start: result.data.periodo.start, end: result.data.periodo.end });
    });
    return () => {
      cancelled = true;
    };
  }, [onSessionExpired, period, requestKey]);

  useEffect(() => {
    let cancelled = false;
    void getClientResultsSettings().then((result) => {
      if (!cancelled && result.ok) setTicket(result.data.average_ticket ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyPeriod = (event: FormEvent) => {
    event.preventDefault();
    if (draft.start && draft.end && draft.end < draft.start) {
      setError({ key: "period" });
      return;
    }
    setPeriod({ ...draft });
  };

  const saveTicket = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = ticket.trim().replace(",", ".");
    const value = trimmed === "" ? null : Number(trimmed);
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > MAX_TICKET)) {
      setMessage({ kind: "error", text: t("ticket.invalid") });
      return;
    }
    setSaving(true);
    setMessage(null);
    const result = await updateClientResultsSettings(value);
    setSaving(false);
    if (!result.ok) {
      if (result.status === 401) {
        onSessionExpired();
        return;
      }
      setMessage({ kind: "error", text: result.detail ?? t("errors.save") });
      return;
    }
    setTicket(result.data.average_ticket ?? "");
    setMessage({ kind: "ok", text: result.data.average_ticket ? t("ticket.saved") : t("ticket.cleared") });
    refresh();
  };

  const maxWeek = Math.max(1, ...(results?.semanal ?? []).flatMap((w) => [w.recuperados, w.confirmados]));

  return (
    <section
      aria-labelledby="portal-results-heading"
      className="space-y-6 rounded-card border border-border-subtle bg-surface-base/60 p-5 backdrop-blur-xl sm:p-7"
    >
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          <h2 id="portal-results-heading" className="text-lg font-bold text-text-strong">
            {t("title")}
          </h2>
        </div>
        <p className="text-sm text-text-weak">{t("subtitle")}</p>
      </header>

      <form className="flex flex-wrap items-end gap-3" onSubmit={applyPeriod} noValidate>
        <div className="space-y-1">
          <label htmlFor="results-start" className="text-xs text-text-body">
            {t("period.start")}
          </label>
          <input
            id="results-start"
            type="date"
            value={draft.start ?? ""}
            onChange={(event) => setDraft({ ...draft, start: event.target.value || undefined })}
            className="rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-sm text-text-strong focus:border-brand-primary focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="results-end" className="text-xs text-text-body">
            {t("period.end")}
          </label>
          <input
            id="results-end"
            type="date"
            value={draft.end ?? ""}
            onChange={(event) => setDraft({ ...draft, end: event.target.value || undefined })}
            className="rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-sm text-text-strong focus:border-brand-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-card border border-brand-primary/40 px-4 py-2 text-sm font-semibold text-brand-primary hover:bg-brand-primary/10"
        >
          {t("period.apply")}
        </button>
        <button
          type="button"
          onClick={() => setPeriod({})}
          className="px-2 py-2 text-sm text-text-body hover:underline"
        >
          {t("period.currentMonth")}
        </button>
      </form>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-300">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{"detail" in error ? error.detail : t(`errors.${error.key}`)}</span>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1 text-brand-primary hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {results && (
        <>
          <div className="space-y-1 text-xs text-text-weak">
            <p>
              {t("period.showing", {
                start: formatFullDay(results.periodo.start, locale),
                end: formatFullDay(results.periodo.end, locale),
              })}
            </p>
            <p>
              {results.dados_desde
                ? t("dataSince", { date: formatFullDay(results.dados_desde, locale) })
                : t("noDataYet")}
            </p>
          </div>

          <div className="space-y-2 rounded-card border border-brand-primary/30 bg-brand-primary/10 p-5">
            <p className="text-sm font-semibold text-brand-primary">{t("recovered.title")}</p>
            <p className="text-4xl font-bold text-text-strong">{results.horarios_recuperados.total}</p>
            <p className="text-xs text-text-body">
              {t("recovered.breakdown", {
                fills: results.horarios_recuperados.preenchimentos,
                leads: results.horarios_recuperados.recuperacao_leads,
                returns: results.horarios_recuperados.retorno,
              })}
            </p>
            {results.horarios_recuperados.valor ? (
              <p className="text-sm text-text-strong">
                {t("recovered.value", { value: formatMoney(results.horarios_recuperados.valor, locale) })}
              </p>
            ) : (
              <p className="text-xs text-text-weak">{t("recovered.noTicket")}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <StatGroup
              title={t("groups.confirmation")}
              rows={[
                [t("metrics.requestsSent"), results.confirmacao.pedidos_enviados],
                [t("metrics.confirmed"), results.confirmacao.confirmados],
                [t("metrics.cancelledEarly"), results.confirmacao.cancelados_antecipado],
                [t("metrics.notConfirmed"), results.confirmacao.nao_confirmou],
              ]}
            />
            <StatGroup
              title={t("groups.waitlist")}
              rows={[
                [t("metrics.slotsOpened"), results.fila_espera.vagas_abertas],
                [t("metrics.filledWaitlist"), results.fila_espera.preenchidas_fila],
                [t("metrics.filledEarlier"), results.fila_espera.preenchidas_adiantar],
              ]}
            />
            <StatGroup
              title={t("groups.leads")}
              rows={[
                [t("metrics.leadsContacted"), results.recuperacao_leads.leads_contatados],
                [t("metrics.leadsReplied"), results.recuperacao_leads.responderam],
                [t("metrics.leadsBooked"), results.recuperacao_leads.agendaram],
              ]}
            />
            <StatGroup
              title={t("groups.returns")}
              rows={[
                [t("metrics.remindersSent"), results.retorno.lembretes_enviados],
                [t("metrics.returnsBooked"), results.retorno.agendaram],
              ]}
            />
          </div>

          <figure className="space-y-3 rounded-card border border-border-subtle p-4">
            <figcaption className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-text-strong">{t("weekly.title")}</span>
              <span className="flex items-center gap-4 text-xs text-text-body">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand-primary" aria-hidden="true" />
                  {t("weekly.recovered")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-text-weak/50" aria-hidden="true" />
                  {t("weekly.confirmed")}
                </span>
              </span>
            </figcaption>
            <ul className="flex h-40 items-end gap-3 overflow-x-auto" aria-label={t("weekly.title")}>
              {results.semanal.map((week) => (
                <li
                  key={week.semana_inicio}
                  className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-1"
                  aria-label={t("weekly.bar", {
                    week: formatDay(week.semana_inicio, locale),
                    recovered: week.recuperados,
                    confirmed: week.confirmados,
                  })}
                >
                  <div className="flex h-full w-full items-end justify-center gap-1" aria-hidden="true">
                    <div
                      className="w-3 rounded-t bg-brand-primary"
                      style={{ height: `${(week.recuperados / maxWeek) * 100}%` }}
                      title={String(week.recuperados)}
                    />
                    <div
                      className="w-3 rounded-t bg-text-weak/50"
                      style={{ height: `${(week.confirmados / maxWeek) * 100}%` }}
                      title={String(week.confirmados)}
                    />
                  </div>
                  <span className="text-[10px] text-text-weak" aria-hidden="true">
                    {formatDay(week.semana_inicio, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </>
      )}

      <form className="space-y-2 rounded-card border border-border-subtle p-4" onSubmit={saveTicket} noValidate>
        <label htmlFor="results-ticket" className="text-sm font-semibold text-text-strong">
          {t("ticket.label")}
        </label>
        <p id="results-ticket-hint" className="text-xs text-text-weak">
          {t("ticket.hint")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="results-ticket"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            value={ticket}
            onChange={(event) => setTicket(event.target.value)}
            aria-describedby="results-ticket-hint"
            className="w-40 rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-text-strong focus:border-brand-primary focus:outline-none"
          />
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
            {t("ticket.save")}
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
    </section>
  );
}
