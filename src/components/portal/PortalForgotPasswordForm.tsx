"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/clientPortalSchemas";
import { requestClientPasswordReset } from "@/services/clientPortal";
import { PortalAuthCard, PortalField, PortalFormError, portalPrimaryButtonClass } from "./PortalCard";

export function PortalForgotPasswordForm() {
  const t = useTranslations("portal");
  const locale = useLocale();
  const [sent, setSent] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const submit = async (data: ForgotPasswordInput) => {
    setErrorKey(null);
    const result = await requestClientPasswordReset(data.email);
    if (result.ok) {
      setSent(true);
      return;
    }
    setErrorKey(result.status === 0 || result.status >= 500 ? "errors.unavailable" : "errors.generic");
  };

  return (
    <PortalAuthCard title={t("forgot.heading")} subtitle={t("forgot.subtitle")}>
      {sent ? (
        <p role="status" className="flex gap-2 text-sm text-text-body">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
          {t("forgot.sent")}
        </p>
      ) : (
        <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
          <PortalField
            id="portal-forgot-email"
            type="email"
            autoComplete="email"
            label={t("forgot.email")}
            disabled={isSubmitting}
            error={errors.email?.message ? t(errors.email.message) : undefined}
            {...register("email")}
          />
          <PortalFormError message={errorKey ? t(errorKey) : null} />
          <button type="submit" disabled={isSubmitting} className={portalPrimaryButtonClass}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting ? t("forgot.submitting") : t("forgot.submit")}
          </button>
        </form>
      )}
      <p className="text-center text-xs">
        <Link href={`/${locale}/portal`} className="text-brand-primary hover:underline">
          {t("forgot.backToLogin")}
        </Link>
      </p>
    </PortalAuthCard>
  );
}
