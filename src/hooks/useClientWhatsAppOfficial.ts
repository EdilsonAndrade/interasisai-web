"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadFacebookSdk, runEmbeddedSignup, type FacebookSdk } from "@/lib/metaEmbeddedSignup";
import {
  connectWhatsAppOfficial,
  disconnectWhatsAppOfficial,
  getWhatsAppOfficialConfig,
  getWhatsAppOfficialStatus,
  sendWhatsAppOfficialTestMessage,
  type PortalResult,
  type WhatsAppOfficialConfig,
  type WhatsAppOfficialStatus,
  type WhatsAppOnboardingType,
} from "@/services/clientPortal";

/** `key` é traduzida em `portal.official.errors.*`; `detail` é a mensagem da Meta/backend, quando houver. */
export type OfficialError = { key: string; detail?: string | null };

export type ClientWhatsAppOfficialState = {
  loading: boolean;
  status: WhatsAppOfficialStatus | null;
  sdkReady: boolean;
  busy: "connecting" | "finishing" | "testing" | "disconnecting" | null;
  error: OfficialError | null;
  testSent: boolean;
};

/**
 * WhatsApp Oficial no portal (EDI-133). Config e SDK do Facebook são carregados
 * antes do clique: o FB.login precisa rodar direto no clique para o popup abrir.
 */
export function useClientWhatsAppOfficial(onSessionExpired: () => void) {
  const [state, setState] = useState<ClientWhatsAppOfficialState>({
    loading: true,
    status: null,
    sdkReady: false,
    busy: null,
    error: null,
    testSent: false,
  });
  const mounted = useRef(true);
  const sdk = useRef<{ instance: FacebookSdk; config: WhatsAppOfficialConfig } | null>(null);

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
    const result = await getWhatsAppOfficialStatus();
    if (!mounted.current || handleAuthFailure(result)) return;
    setState((current) => ({
      ...current,
      loading: false,
      status: result.ok ? result.data : current.status,
      error: result.ok ? current.error : { key: result.status === 503 ? "unavailable" : "generic" },
    }));
  }, [handleAuthFailure]);

  useEffect(() => {
    mounted.current = true;
    void loadStatus();
    return () => {
      mounted.current = false;
    };
  }, [loadStatus]);

  const connected = state.status?.status === "connected";
  const needsSdk = state.status !== null && !connected;

  useEffect(() => {
    if (!needsSdk || sdk.current) return;
    getWhatsAppOfficialConfig()
      .then(async (result) => {
        if (!mounted.current || handleAuthFailure(result)) return;
        if (!result.ok) {
          setState((current) => ({ ...current, error: { key: "unavailable" } }));
          return;
        }
        const instance = await loadFacebookSdk(result.data.app_id, result.data.graph_api_version);
        sdk.current = { instance, config: result.data };
        if (mounted.current) setState((current) => ({ ...current, sdkReady: true }));
      })
      .catch(() => {
        if (mounted.current) setState((current) => ({ ...current, error: { key: "sdkFailed" } }));
      });
  }, [needsSdk, handleAuthFailure]);

  const connect = useCallback(
    async (onboardingType: WhatsAppOnboardingType) => {
      if (!sdk.current) return;
      // Sem await antes do runEmbeddedSignup: o popup precisa abrir no mesmo clique.
      const signup = runEmbeddedSignup(sdk.current.instance, sdk.current.config.config_id, onboardingType);
      setState((current) => ({ ...current, busy: "connecting", error: null, testSent: false }));

      const result = await signup;
      if (!mounted.current) return;
      if (!result.ok) {
        setState((current) => ({ ...current, busy: null, error: { key: result.reason, detail: result.detail } }));
        return;
      }

      setState((current) => ({ ...current, busy: "finishing" }));
      const response = await connectWhatsAppOfficial({
        code: result.code,
        waba_id: result.wabaId,
        phone_number_id: result.phoneNumberId,
        onboarding_type: onboardingType,
      });
      if (!mounted.current || handleAuthFailure(response)) return;
      if (!response.ok) {
        setState((current) => ({
          ...current,
          busy: null,
          error: { key: response.status === 409 ? "conflict" : "connectFailed", detail: response.detail },
        }));
        await loadStatus();
        return;
      }
      setState((current) => ({ ...current, busy: null }));
      await loadStatus();
    },
    [handleAuthFailure, loadStatus],
  );

  const sendTest = useCallback(
    async (to: string) => {
      setState((current) => ({ ...current, busy: "testing", error: null, testSent: false }));
      const result = await sendWhatsAppOfficialTestMessage(to);
      if (!mounted.current || handleAuthFailure(result)) return;
      setState((current) => ({
        ...current,
        busy: null,
        testSent: result.ok,
        error: result.ok ? null : { key: "testFailed", detail: result.detail },
      }));
    },
    [handleAuthFailure],
  );

  const disconnect = useCallback(async () => {
    setState((current) => ({ ...current, busy: "disconnecting", error: null, testSent: false }));
    const result = await disconnectWhatsAppOfficial();
    if (!mounted.current || handleAuthFailure(result)) return;
    setState((current) => ({ ...current, busy: null, error: result.ok ? null : { key: "generic" } }));
    await loadStatus();
  }, [handleAuthFailure, loadStatus]);

  return { ...state, connected, connect, sendTest, disconnect, reload: loadStatus };
}
