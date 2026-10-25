"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/clientPortalSchemas";
import { resetClientPassword } from "@/services/clientPortal";
import { PortalAuthCard, PortalField, PortalFormError, portalPrimaryButtonClass } from "./PortalCard";

export function PortalResetPasswordForm({ token }: { token: string | null }) {
  const t = useTranslations("portal");
  const locale = useLocale();
  const [done, setDone] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(token ? null : "reset.invalidLink");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  const submit = async (data: ResetPasswordInput) => {
    if (!token) return;
    setErrorKey(null);
    const result = await resetClientPassword(token, data.new_password);
    if (result.ok) {
      setDone(true);
      return;
    }
    if (result.status === 400) setErrorKey("reset.invalidLink");
    else if (result.status === 422) setErrorKey("validation.passwordWeak");
    else setErrorKey(result.status === 0 || result.status >= 500 ? "errors.unavailable" : "errors.generic");
  };

  const loginLink = (
    <p className="text-center text-xs">
      <Link href={`/${locale}/portal`} className="text-brand-primary hover:underline">
        {t("reset.goToLogin")}
      </Link>
    </p>
  );

  if (done) {
    return (
      <PortalAuthCard title={t("reset.heading")} subtitle={t("reset.subtitle")}>
        <p role="status" className="flex gap-2 text-sm text-text-body">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
          {t("reset.success")}
        </p>
        {loginLink}
      </PortalAuthCard>
    );
  }

  return (
    <PortalAuthCard title={t("reset.heading")} subtitle={t("reset.subtitle")}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
        <PortalField
          id="portal-reset-new"
          type="password"
          autoComplete="new-password"
          label={t("reset.new")}
          hint={t("changePassword.hint")}
          disabled={isSubmitting || !token}
          error={errors.new_password?.message ? t(errors.new_password.message) : undefined}
          {...register("new_password")}
        />
        <PortalField
          id="portal-reset-confirm"
          type="password"
          autoComplete="new-password"
          label={t("reset.confirm")}
          disabled={isSubmitting || !token}
          error={errors.confirm_password?.message ? t(errors.confirm_password.message) : undefined}
          {...register("confirm_password")}
        />
        <PortalFormError message={errorKey ? t(errorKey) : null} />
        <button type="submit" disabled={isSubmitting || !token} className={portalPrimaryButtonClass}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? t("reset.submitting") : t("reset.submit")}
        </button>
      </form>
      {loginLink}
    </PortalAuthCard>
  );
}
