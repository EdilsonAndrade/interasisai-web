"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/clientPortalSchemas";
import { PortalAuthCard, PortalField, PortalFormError, portalPrimaryButtonClass } from "./PortalCard";

type PortalChangePasswordFormProps = {
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<string | null>;
};

export function PortalChangePasswordForm({ onChangePassword }: PortalChangePasswordFormProps) {
  const t = useTranslations("portal");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  const submit = async (data: ChangePasswordInput) => {
    setErrorKey(null);
    setErrorKey(await onChangePassword(data.current_password, data.new_password));
  };

  const fieldError = (message?: string) => (message ? t(message) : undefined);

  return (
    <PortalAuthCard title={t("changePassword.heading")} subtitle={t("changePassword.subtitle")}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
        <PortalField
          id="portal-current-password"
          type="password"
          autoComplete="current-password"
          label={t("changePassword.current")}
          disabled={isSubmitting}
          error={fieldError(errors.current_password?.message)}
          {...register("current_password")}
        />
        <PortalField
          id="portal-new-password"
          type="password"
          autoComplete="new-password"
          label={t("changePassword.new")}
          hint={t("changePassword.hint")}
          disabled={isSubmitting}
          error={fieldError(errors.new_password?.message)}
          {...register("new_password")}
        />
        <PortalField
          id="portal-confirm-password"
          type="password"
          autoComplete="new-password"
          label={t("changePassword.confirm")}
          disabled={isSubmitting}
          error={fieldError(errors.confirm_password?.message)}
          {...register("confirm_password")}
        />

        <PortalFormError message={errorKey ? t(errorKey) : null} />

        <button type="submit" disabled={isSubmitting} className={portalPrimaryButtonClass}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? t("changePassword.submitting") : t("changePassword.submit")}
        </button>
      </form>
    </PortalAuthCard>
  );
}
