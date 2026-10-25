"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogIn } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { clientLoginSchema, type ClientLoginInput } from "@/lib/clientPortalSchemas";
import { PortalAuthCard, PortalField, PortalFormError, portalPrimaryButtonClass } from "./PortalCard";

type PortalLoginFormProps = {
  onLogin: (email: string, password: string) => Promise<string | null>;
  sessionExpired?: boolean;
};

export function PortalLoginForm({ onLogin, sessionExpired = false }: PortalLoginFormProps) {
  const t = useTranslations("portal");
  const locale = useLocale();
  const [errorKey, setErrorKey] = useState<string | null>(sessionExpired ? "errors.sessionExpired" : null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ClientLoginInput>({
    resolver: zodResolver(clientLoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const submit = async (data: ClientLoginInput) => {
    setErrorKey(null);
    setErrorKey(await onLogin(data.email, data.password));
  };

  return (
    <PortalAuthCard title={t("login.heading")} subtitle={t("login.subtitle")}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
        <PortalField
          id="portal-email"
          type="email"
          autoComplete="username"
          label={t("login.email")}
          disabled={isSubmitting}
          error={errors.email?.message ? t(errors.email.message) : undefined}
          {...register("email")}
        />
        <PortalField
          id="portal-password"
          type="password"
          autoComplete="current-password"
          label={t("login.password")}
          disabled={isSubmitting}
          error={errors.password?.message ? t(errors.password.message) : undefined}
          {...register("password")}
        />

        <PortalFormError message={errorKey ? t(errorKey) : null} />

        <button type="submit" disabled={isSubmitting} className={portalPrimaryButtonClass}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? t("login.submitting") : t("login.submit")}
        </button>

        <p className="text-center text-xs">
          <Link href={`/${locale}/portal/esqueci-senha`} className="text-brand-primary hover:underline">
            {t("login.forgot")}
          </Link>
        </p>
      </form>
    </PortalAuthCard>
  );
}
