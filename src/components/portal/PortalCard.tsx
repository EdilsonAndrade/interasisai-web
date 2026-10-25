import type { ComponentPropsWithRef, ReactNode } from "react";
import { AlertCircle } from "lucide-react";

/** Moldura e campos compartilhados pelas telas de autenticação do portal (EDI-131). */
export function PortalAuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-5 rounded-card border border-brand-primary/20 bg-surface-base/60 p-6 backdrop-blur-xl sm:p-8">
        <header className="space-y-1 text-center">
          <h1 className="text-xl font-bold text-text-strong">{title}</h1>
          <p className="text-xs text-text-body">{subtitle}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

// React 19: `ref` é prop comum, então o `register()` do react-hook-form chega até o <input>.
type PortalFieldProps = ComponentPropsWithRef<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export function PortalField({ id, label, error, hint, ...inputProps }: PortalFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-text-body">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...inputProps}
        className="w-full rounded-card border border-border-subtle bg-surface-subtle px-4 py-2.5 text-text-strong focus:border-brand-primary focus:outline-none disabled:opacity-50"
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-300">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-text-weak">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function PortalFormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex gap-2 text-sm text-red-300">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

export const portalPrimaryButtonClass =
  "flex w-full items-center justify-center gap-2 rounded-card bg-brand-primary px-4 py-2.5 text-sm font-semibold text-text-inverse transition-transform hover:scale-[1.02] disabled:opacity-60";
