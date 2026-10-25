"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  connectWhatsAppQr,
  getWhatsAppQrCode,
  getWhatsAppQrStatus,
  logoutWhatsAppQr,
  type PortalResult,
  type WhatsAppQrState,
  type WhatsAppQrStatus,
} from "@/services/clientPortal";

export const QR_POLL_INTERVAL_MS = 5000;

export type ClientWhatsAppQrState = {
  loading: boolean;
  status: WhatsAppQrStatus | null;
  qrCode: string | null;
  busy: "connecting" | "disconnecting" | null;
  error: boolean;
};

/**
 * Conexão do WhatsApp via QR no portal (EDI-131). Enquanto o estado for
 * `connecting`, busca o QR a cada 5s — com a correção do Baileys o QR é
 * re-renderizado pelo servidor, então a imagem na tela precisa acompanhar.
 */
export function useClientWhatsAppQr(onSessionExpired: () => void) {
  const [state, setState] = useState<ClientWhatsAppQrState>({
    loading: true,
    status: null,
    qrCode: null,
    busy: null,
    error: false,
  });
  const mounted = useRef(true);

  const handleAuthFailure = useCallback(
    (result: PortalResult<unknown>): boolean => {
      if (!result.ok && (result.status === 401 || result.status === 403)) {
        onSessionExpired();
        return true;
      }
      return false;
    },
    [onSessionExpired],
  );

  const loadStatus = useCallback(async () => {
    const result = await getWhatsAppQrStatus();
    if (!mounted.current || handleAuthFailure(result)) return;
    setState((current) => ({
      ...current,
      loading: false,
      error: !result.ok,
      status: result.ok ? result.data : current.status,
      qrCode: result.ok && result.data.state === "open" ? null : current.qrCode,
    }));
  }, [handleAuthFailure]);

  useEffect(() => {
    mounted.current = true;
    void loadStatus();
    return () => {
      mounted.current = false;
    };
  }, [loadStatus]);

  const applyQr = useCallback(
    (qrState: WhatsAppQrState, qrCode: string | null) => {
      if (qrState === "open") {
        void loadStatus();
        return;
      }
      setState((current) => ({
        ...current,
        error: false,
        qrCode: qrState === "connecting" ? (qrCode ?? current.qrCode) : null,
        status: current.status ? { ...current.status, state: qrState } : current.status,
      }));
    },
    [loadStatus],
  );

  const connect = useCallback(async () => {
    setState((current) => ({ ...current, busy: "connecting", error: false }));
    const result = await connectWhatsAppQr();
    if (!mounted.current || handleAuthFailure(result)) return;
    if (!result.ok) {
      setState((current) => ({ ...current, busy: null, error: true }));
      return;
    }
    setState((current) => ({
      ...current,
      busy: null,
      qrCode: result.data.qrcode_base64,
      status: {
        instance_name: result.data.instance_name,
        state: result.data.state,
        phone_number: null,
        profile_name: null,
      },
    }));
    if (result.data.state === "open") void loadStatus();
  }, [handleAuthFailure, loadStatus]);

  const disconnect = useCallback(async () => {
    setState((current) => ({ ...current, busy: "disconnecting", error: false }));
    const result = await logoutWhatsAppQr();
    if (!mounted.current || handleAuthFailure(result)) return;
    setState((current) => ({ ...current, busy: null, error: !result.ok, qrCode: null }));
    await loadStatus();
  }, [handleAuthFailure, loadStatus]);

  const waitingScan = state.status?.state === "connecting";

  useEffect(() => {
    if (!waitingScan) return;
    const timer = window.setInterval(async () => {
      const result = await getWhatsAppQrCode();
      if (!mounted.current || handleAuthFailure(result) || !result.ok) return;
      applyQr(result.data.state, result.data.qrcode_base64);
    }, QR_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [waitingScan, applyQr, handleAuthFailure]);

  return { ...state, connect, disconnect, reload: loadStatus };
}
