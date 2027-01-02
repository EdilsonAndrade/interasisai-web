"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WhatsAppBilling, WhatsAppBillingResult, WhatsAppPaymentStatus } from "@/services/whatsappBilling";

type BillingState = {
  checking: boolean;
  /** Última resposta boa: uma falha passageira não apaga o aviso de recusa já mostrado. */
  billing: WhatsAppBilling | null;
  /** Status HTTP da última falha (0 = sem rede), ou null. */
  errorStatus: number | null;
};

/**
 * Situação do cartão da Meta (EDI-161). Consulta de novo quando a janela volta
 * ao foco, porque o cadastro acontece em outra aba. `load` precisa ser estável.
 */
export function useWhatsAppBilling(load: () => Promise<WhatsAppBillingResult>) {
  const [state, setState] = useState<BillingState>({ checking: true, billing: null, errorStatus: null });
  const lastRequest = useRef(0);

  const check = useCallback(async () => {
    const requestId = ++lastRequest.current;
    const result = await load();
    if (requestId !== lastRequest.current) return;
    setState((current) =>
      result.ok
        ? { checking: false, billing: result.data, errorStatus: null }
        : { checking: false, billing: current.billing, errorStatus: result.status },
    );
  }, [load]);

  useEffect(() => {
    const onFocus = () => void check();
    void check();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      // Respostas que ainda não chegaram deixam de valer.
      lastRequest.current += 1;
    };
  }, [check]);

  const recheck = useCallback(() => {
    setState((current) => ({ ...current, checking: true }));
    void check();
  }, [check]);

  const paymentStatus: WhatsAppPaymentStatus =
    state.errorStatus === null && state.billing ? state.billing.payment_status : "unknown";

  return {
    ...state,
    /** Ainda sem nenhuma resposta, boa ou ruim. */
    loading: state.checking && state.billing === null && state.errorStatus === null,
    paymentStatus,
    lastFailureAt: state.billing?.last_payment_failure_at ?? null,
    recheck,
  };
}
