import { z } from "zod";

// Validações do portal do cliente (EDI-131). As mensagens são chaves do
// namespace `portal` do i18n — os formulários traduzem com `t(message)`.

export const clientLoginSchema = z.object({
  email: z.string().trim().min(1, "validation.emailRequired").email("validation.emailInvalid"),
  password: z.string().min(1, "validation.passwordRequired").max(128),
});
export type ClientLoginInput = z.infer<typeof clientLoginSchema>;

const newPasswordField = z
  .string()
  .min(8, "validation.passwordWeak")
  .max(128, "validation.passwordWeak")
  .regex(/[A-Za-zÀ-ÿ]/, "validation.passwordWeak")
  .regex(/\d/, "validation.passwordWeak");

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "validation.passwordRequired"),
    new_password: newPasswordField,
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "validation.passwordMismatch",
    path: ["confirm_password"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, "validation.emailRequired").email("validation.emailInvalid"),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    new_password: newPasswordField,
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "validation.passwordMismatch",
    path: ["confirm_password"],
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const tenantUserCreateSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(150, "Nome muito longo."),
  email: z.string().trim().min(1, "Informe o e-mail.").email("E-mail inválido."),
});
export type TenantUserCreateInput = z.infer<typeof tenantUserCreateSchema>;
