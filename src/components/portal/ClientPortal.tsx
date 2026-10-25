"use client";

import { Loader2, LogOut, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useClientPortalSession } from "@/hooks/useClientPortalSession";
import { PortalChangePasswordForm } from "./PortalChangePasswordForm";
import { PortalLoginForm } from "./PortalLoginForm";
import { PortalOfficialWhatsAppPanel } from "./PortalOfficialWhatsAppPanel";
import { PortalWhatsAppQrPanel } from "./PortalWhatsAppQrPanel";

/** Portal do cliente (EDI-131/EDI-133): login → troca obrigatória de senha → menu "Conectar WhatsApp" (QR e Oficial). */
export function ClientPortal() {
  const t = useTranslations("portal");
  const { session, login, changePassword, logout, expire } = useClientPortalSession();

  if (session.status === "loading") {
    return (
      <section className="flex min-h-[70vh] items-center justify-center" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-hidden="true" />
      </section>
    );
  }

  if (session.status === "anonymous") {
    // `key` remonta o formulário quando a sessão expira, para exibir o aviso.
    return <PortalLoginForm key={String(session.expired)} onLogin={login} sessionExpired={session.expired} />;
  }

  if (session.user.must_change_password) {
    return <PortalChangePasswordForm onChangePassword={changePassword} />;
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-brand-primary">
            {session.user.tenant_name ?? session.user.tenant_id}
          </p>
          <h1 className="text-2xl font-bold text-text-strong">
            {t("shell.greeting", { name: session.user.name })}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="flex items-center gap-2 rounded-card border border-border-subtle px-4 py-2 text-sm text-text-body"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t("shell.logout")}
        </button>
      </header>

      <nav aria-label={t("shell.menu")}>
        <ul className="flex gap-2">
          <li>
            <span
              aria-current="page"
              className="inline-flex items-center gap-2 rounded-card bg-brand-primary/15 px-4 py-2 text-sm font-semibold text-brand-primary"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t("whatsapp.menu")}
            </span>
          </li>
        </ul>
      </nav>

      <PortalWhatsAppQrPanel onSessionExpired={expire} />
      <PortalOfficialWhatsAppPanel onSessionExpired={expire} />
    </section>
  );
}
