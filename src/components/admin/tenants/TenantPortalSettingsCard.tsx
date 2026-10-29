"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getPortalSettings, updatePortalSettings, type PortalSettings } from "@/services/portalSettings";

/** Liga/desliga a conexão por QR Code (Evolution) no portal do cliente do tenant. */
export function TenantPortalSettingsCard({ tenantId }: { tenantId: string }) {
  const [settings, setSettings] = useState<PortalSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getPortalSettings(tenantId).then((result) => {
      if (cancelled) return;
      if (result.ok) setSettings(result.data);
      else setError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const toggleQr = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    const result = await updatePortalSettings(tenantId, { whatsapp_qr_enabled: enabled });
    setSaving(false);
    if (result.ok) setSettings(result.data);
    else setError(result.message);
  };

  return (
    <section
      aria-labelledby={`tenant-portal-settings-heading-${tenantId}`}
      className="space-y-3 rounded-card border border-border-subtle bg-surface-base/60 p-4"
    >
      <h3 id={`tenant-portal-settings-heading-${tenantId}`} className="text-xs font-semibold uppercase text-text-muted">
        Portal do cliente: conexões do WhatsApp
      </h3>

      {settings === null && !error ? (
        <Loader2 className="h-5 w-5 animate-spin text-brand-primary" aria-label="Carregando" />
      ) : (
        settings && (
          <label className="flex cursor-pointer gap-3 text-sm text-text-body">
            <input
              type="checkbox"
              checked={settings.whatsapp_qr_enabled}
              disabled={saving}
              onChange={(event) => void toggleQr(event.target.checked)}
              className="mt-1 accent-brand-primary"
            />
            <span>
              <span className="block font-semibold text-text-strong">Liberar conexão por QR Code (Evolution API)</span>
              <span className="block text-text-weak">
                Desligado: o cliente vê só o WhatsApp Oficial (Meta) no portal. Números já conectados pelo admin
                continuam funcionando.
              </span>
            </span>
          </label>
        )
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-500">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </p>
      )}
    </section>
  );
}
