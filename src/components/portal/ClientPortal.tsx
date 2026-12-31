"use client";

import { BarChart3, CalendarCheck, CreditCard, Hand, Loader2, LogOut, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AppointmentConfirmationManager } from "@/components/appointment-confirmation/AppointmentConfirmationManager";
import { useClientPortalSession } from "@/hooks/useClientPortalSession";
import { portalConfirmationApi } from "@/services/appointmentConfirmation";
import { portalTemplatesApi } from "@/services/whatsappTemplates";
import { PortalChangePasswordForm } from "./PortalChangePasswordForm";
import { PortalHumanHandoffPanel } from "./PortalHumanHandoffPanel";
import { PortalLoginForm } from "./PortalLoginForm";
import { PortalOfficialWhatsAppPanel } from "./PortalOfficialWhatsAppPanel";
import { PortalResultsPanel } from "./PortalResultsPanel";
import { PortalSubscriptionPanel } from "./PortalSubscriptionPanel";
import { PortalWhatsAppQrPanel } from "./PortalWhatsAppQrPanel";

type PortalSection = "whatsapp" | "handoff" | "agenda" | "results" | "subscription";

const MENU: { id: PortalSection; icon: typeof MessageCircle; label: string }[] = [
  { id: "whatsapp", icon: MessageCircle, label: "whatsapp.menu" },
  { id: "handoff", icon: Hand, label: "handoff.menu" },
  { id: "agenda", icon: CalendarCheck, label: "appointmentConfirmation.menu" },
  { id: "results", icon: BarChart3, label: "results.menu" },
  { id: "subscription", icon: CreditCard, label: "subscription.menu" },
];

/** Volta do checkout do Asaas cai em `?aba=assinatura`. */
function initialSection(): PortalSection {
  if (typeof window === "undefined") return "whatsapp";
  return new URLSearchParams(window.location.search).get("aba") === "assinatura" ? "subscription" : "whatsapp";
}

/**
 * Portal do cliente (EDI-131/133/134): login → troca obrigatória de senha → menu
 * "Conectar WhatsApp" (QR e Oficial), "Atendimento humano", "Agenda" (EDI-141), "Resultados" (D5)
 * e "Assinatura".
 */
export function ClientPortal() {
  const t = useTranslations("portal");
  const { session, login, changePassword, logout, expire } = useClientPortalSession();
  const [section, setSection] = useState<PortalSection>(initialSection);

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
        <ul className="flex flex-wrap gap-2">
          {MENU.map(({ id, icon: Icon, label }) => (
            <li key={id}>
              <button
                type="button"
                aria-current={section === id ? "page" : undefined}
                onClick={() => setSection(id)}
                className={`inline-flex items-center gap-2 rounded-card px-4 py-2 text-sm font-semibold ${
                  section === id ? "bg-brand-primary/15 text-brand-primary" : "text-text-body hover:bg-surface-subtle"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t(label)}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {section === "whatsapp" && (
        <>
          {/* Oficial primeiro: o QR (não oficial) fica abaixo, como alternativa. */}
          <PortalOfficialWhatsAppPanel onSessionExpired={expire} showQrWarning={session.user.whatsapp_qr_enabled} />
          {session.user.whatsapp_qr_enabled && <PortalWhatsAppQrPanel onSessionExpired={expire} />}
        </>
      )}
      {section === "handoff" && <PortalHumanHandoffPanel onSessionExpired={expire} />}
      {section === "agenda" && (
        <AppointmentConfirmationManager
          api={portalConfirmationApi}
          templatesApi={portalTemplatesApi}
          onSessionExpired={expire}
        />
      )}
      {section === "results" && <PortalResultsPanel onSessionExpired={expire} />}
      {section === "subscription" && <PortalSubscriptionPanel onSessionExpired={expire} />}
    </section>
  );
}
