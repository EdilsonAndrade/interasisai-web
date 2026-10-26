"use client";

import { AlertCircle, Loader2, PlayCircle, RefreshCw, Save } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTenantConversationControl } from "@/hooks/useTenantConversationControl";
import {
  CONVERSATION_SETTING_RANGES,
  type ConversationSettings,
  type PausedContactReason,
} from "@/services/conversationControl";

type NumericField = keyof typeof CONVERSATION_SETTING_RANGES;

const NUMERIC_FIELDS: { field: NumericField; label: string; hint: string }[] = [
  {
    field: "human_takeover_pause_minutes",
    label: "Pausa quando humano responde (min)",
    hint: "Renovada a cada nova mensagem enviada pelo celular.",
  },
  {
    field: "human_takeover_grace_minutes",
    label: "IA reassume após (min sem resposta humana)",
    hint: "Se o contato escrever durante a pausa e ninguém responder nesse tempo, a IA volta.",
  },
  { field: "auto_reply_max_count", label: "Anti-loop: máximo de respostas (N)", hint: "Respostas da IA ao mesmo contato." },
  { field: "auto_reply_window_minutes", label: "Anti-loop: janela (min)", hint: "Período em que as N respostas são contadas." },
  { field: "auto_reply_pause_hours", label: "Anti-loop: pausa (horas)", hint: "Tempo que a IA fica sem responder o contato." },
];

const REASON_LABELS: Record<PausedContactReason, string> = {
  human_takeover: "Atendimento humano",
  anti_loop: "Anti-loop (possível robô)",
  opt_out: "Pediu para sair (LGPD)",
};

function formatDateTime(value: string | null): string {
  if (!value) return "Indefinido";
  return new Date(value).toLocaleString("pt-BR");
}

/** Pausa humana, anti-loop, opt-out e histórico externo do tenant (EDI-134). */
export function TenantConversationControlCard({ tenantId }: { tenantId: string }) {
  const { settings, pausedContacts, loading, error, save, reactivate, reloadPausedContacts } =
    useTenantConversationControl(tenantId);
  const [edited, setEdited] = useState<ConversationSettings | null>(null);
  const draft = edited ?? settings;
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busyPhone, setBusyPhone] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const invalid = NUMERIC_FIELDS.find(({ field }) => {
      const [min, max] = CONVERSATION_SETTING_RANGES[field];
      return !Number.isInteger(draft[field]) || draft[field] < min || draft[field] > max;
    });
    if (invalid) {
      const [min, max] = CONVERSATION_SETTING_RANGES[invalid.field];
      setFormMessage({ kind: "error", text: `${invalid.label}: use um valor entre ${min} e ${max}.` });
      return;
    }
    setSaving(true);
    const message = await save(draft);
    setSaving(false);
    if (!message) setEdited(null);
    setFormMessage(message ? { kind: "error", text: message } : { kind: "ok", text: "Configurações salvas." });
  };

  const runReactivate = async (phone: string) => {
    setBusyPhone(phone);
    setRowError(null);
    const message = await reactivate(phone);
    setBusyPhone(null);
    if (message) setRowError(message);
  };

  return (
    <section
      aria-labelledby={`tenant-conversation-heading-${tenantId}`}
      className="space-y-4 rounded-card border border-border-subtle bg-surface-base/60 p-4"
    >
      <div>
        <h3
          id={`tenant-conversation-heading-${tenantId}`}
          className="text-xs font-semibold uppercase text-text-muted"
        >
          Atendimento humano e anti-loop
        </h3>
        <p className="mt-1 text-sm text-text-weak">
          A IA pausa quando alguém responde o contato pelo celular, para de responder robôs em loop e respeita
          pedidos para sair.
        </p>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Carregando...
        </p>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {draft && (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            {NUMERIC_FIELDS.map(({ field, label, hint }) => {
              const [min, max] = CONVERSATION_SETTING_RANGES[field];
              const id = `conv-${tenantId}-${field}`;
              return (
                <div key={field} className="space-y-1">
                  <label htmlFor={id} className="text-sm text-text-body">
                    {label}
                  </label>
                  <input
                    id={id}
                    type="number"
                    min={min}
                    max={max}
                    step={1}
                    value={Number.isNaN(draft[field]) ? "" : draft[field]}
                    onChange={(event) => setEdited({ ...draft, [field]: event.target.valueAsNumber })}
                    aria-describedby={`${id}-hint`}
                    className="w-full rounded-card border border-border-subtle bg-surface-subtle px-3 py-2 text-text-strong focus:border-brand-primary focus:outline-none"
                  />
                  <p id={`${id}-hint`} className="text-xs text-text-weak">
                    {hint} ({min}–{max})
                  </p>
                </div>
              );
            })}
          </div>

          <label className="flex cursor-pointer gap-3 text-sm text-text-body">
            <input
              type="checkbox"
              checked={draft.save_external_messages}
              onChange={(event) => setEdited({ ...draft, save_external_messages: event.target.checked })}
              className="mt-1 accent-brand-primary"
            />
            <span>
              <span className="block font-semibold text-text-strong">Salvar mensagens externas no histórico</span>
              <span className="block text-text-weak">
                Disparos de outras ferramentas no mesmo número (ex.: Redrive) viram contexto para a IA responder o
                lead.
              </span>
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-card bg-brand-primary px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Salvar
            </button>
            {formMessage && (
              <p
                role={formMessage.kind === "error" ? "alert" : "status"}
                className={`text-sm ${formMessage.kind === "error" ? "text-red-400" : "text-green-400"}`}
              >
                {formMessage.text}
              </p>
            )}
          </div>
        </form>
      )}

      {!loading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-text-strong">Contatos pausados</h4>
            <button
              type="button"
              onClick={() => void reloadPausedContacts()}
              className="flex items-center gap-1 text-xs text-brand-primary hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Atualizar
            </button>
          </div>
          {rowError && (
            <p role="alert" className="text-sm text-red-400">
              {rowError}
            </p>
          )}
          {pausedContacts.length === 0 ? (
            <p className="text-sm text-text-weak">Nenhum contato pausado.</p>
          ) : (
            <ul className="divide-y divide-border-subtle rounded-card border border-border-subtle">
              {pausedContacts.map((contact) => (
                <li key={contact.phone} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <div>
                    <p className="font-semibold text-text-strong">{contact.phone}</p>
                    <p className="text-text-weak">
                      {REASON_LABELS[contact.reason]} · até {formatDateTime(contact.paused_until)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyPhone !== null}
                    onClick={() => void runReactivate(contact.phone)}
                    className="flex items-center gap-1 rounded-card border border-border-subtle px-3 py-1.5 text-xs text-text-body disabled:opacity-60"
                  >
                    {busyPhone === contact.phone ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Reativar IA
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
