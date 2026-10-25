"use client";

import { AlertCircle, Copy, KeyRound, Loader2, Trash2, UserPlus, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTenantUsers } from "@/hooks/useTenantUsers";
import { tenantUserCreateSchema } from "@/lib/clientPortalSchemas";

function formatDateTime(value: string | null): string {
  if (!value) return "Nunca";
  return new Date(value).toLocaleString("pt-BR");
}

/** Acesso ao portal do cliente (EDI-131): usuários do tenant gerenciados pelo admin. */
export function TenantUsersCard({ tenantId }: { tenantId: string }) {
  const { users, loading, error, revealed, dismissRevealed, create, setActive, resetPassword, remove } =
    useTenantUsers(tenantId);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = tenantUserCreateSchema.safeParse({ name, email });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Dados inválidos.");
      return;
    }
    setCreating(true);
    setFormError(null);
    const message = await create(parsed.data.name, parsed.data.email);
    setCreating(false);
    if (message) {
      setFormError(message);
      return;
    }
    setName("");
    setEmail("");
    setCopied(false);
  };

  const runRowAction = async (userId: string, action: () => Promise<string | null>) => {
    setBusyId(userId);
    setRowError(null);
    const message = await action();
    setBusyId(null);
    setConfirmDeleteId(null);
    if (message) setRowError(message);
  };

  const copyRevealed = async () => {
    if (!revealed) return;
    try {
      await navigator.clipboard.writeText(revealed.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-labelledby={`tenant-users-heading-${tenantId}`}
      className="space-y-4 rounded-card border border-border-subtle bg-surface-base/60 p-4"
    >
      <div>
        <h3 id={`tenant-users-heading-${tenantId}`} className="text-xs font-semibold uppercase text-text-muted">
          Acesso ao portal do cliente
        </h3>
        <p className="mt-1 text-sm text-text-weak">
          O cliente entra em <strong>/portal</strong> com o e-mail e a senha temporária abaixo e troca a senha no
          primeiro acesso.
        </p>
      </div>

      {revealed && (
        <div role="status" className="space-y-2 rounded-card border border-brand-primary/40 bg-brand-primary/10 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-text-strong">
              Senha temporária de <strong className="break-all">{revealed.email}</strong> — copie agora, ela não será
              exibida de novo.
            </p>
            <button type="button" onClick={dismissRevealed} aria-label="Fechar aviso de senha temporária">
              <X className="h-4 w-4 text-text-body" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <code className="rounded-md bg-surface-subtle px-3 py-1.5 font-mono text-base text-text-strong">
              {revealed.password}
            </code>
            <button
              type="button"
              onClick={() => void copyRevealed()}
              className="inline-flex items-center gap-1.5 text-brand-primary hover:underline"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              {copied ? "Copiada!" : "Copiar"}
            </button>
          </div>
        </div>
      )}

      <form onSubmit={submitCreate} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start" noValidate>
        <div>
          <label htmlFor={`tenant-user-name-${tenantId}`} className="sr-only">
            Nome
          </label>
          <input
            id={`tenant-user-name-${tenantId}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome"
            disabled={creating}
            className="w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-sm text-text-strong focus:border-brand-primary focus:outline-none disabled:opacity-50"
          />
        </div>
        <div>
          <label htmlFor={`tenant-user-email-${tenantId}`} className="sr-only">
            E-mail
          </label>
          <input
            id={`tenant-user-email-${tenantId}`}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="E-mail do cliente"
            disabled={creating}
            className="w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-sm text-text-strong focus:border-brand-primary focus:outline-none disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="flex items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          Criar acesso
        </button>
      </form>
      {formError && (
        <p role="alert" className="flex gap-2 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {formError}
        </p>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-text-body" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Carregando usuários...
        </p>
      ) : error ? (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      ) : users.length === 0 ? (
        <p className="text-sm text-text-weak">Nenhum acesso criado para este tenant.</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {users.map((user) => {
            const busy = busyId === user.id;
            return (
              <li key={user.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-text-strong">
                    {user.name}{" "}
                    {!user.is_active && <span className="text-xs font-normal text-red-300">(inativo)</span>}
                    {user.is_active && user.must_change_password && (
                      <span className="text-xs font-normal text-amber-300">(aguardando 1º acesso)</span>
                    )}
                  </p>
                  <p className="break-all text-text-body">{user.email}</p>
                  <p className="text-xs text-text-weak">Último acesso: {formatDateTime(user.last_login_at)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-text-body">
                    <input
                      type="checkbox"
                      checked={user.is_active}
                      disabled={busy}
                      onChange={(event) => void runRowAction(user.id, () => setActive(user.id, event.target.checked))}
                    />
                    Ativo
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runRowAction(user.id, () => resetPassword(user.id))}
                    className="inline-flex items-center gap-1.5 rounded-card border border-border-subtle px-3 py-1.5 text-xs text-text-body disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Nova senha
                  </button>
                  {confirmDeleteId === user.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runRowAction(user.id, () => remove(user.id))}
                        className="rounded-card bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Confirmar exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-card border border-border-subtle px-3 py-1.5 text-xs text-text-body"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(user.id)}
                      aria-label={`Excluir acesso de ${user.email}`}
                      className="inline-flex items-center rounded-card border border-border-subtle p-1.5 text-red-300 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {busy && <Loader2 className="h-4 w-4 animate-spin text-text-body" aria-hidden="true" />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {rowError && (
        <p role="alert" className="text-sm text-red-300">
          {rowError}
        </p>
      )}
    </section>
  );
}
