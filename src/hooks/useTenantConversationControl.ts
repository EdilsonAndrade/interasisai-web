"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getConversationSettings,
  listPausedContacts,
  reactivatePausedContact,
  updateConversationSettings,
  type ConversationSettings,
  type PausedContact,
} from "@/services/conversationControl";

/** Configurações de conversa + contatos pausados do tenant (EDI-134). Montado com `key={tenantId}`. */
export function useTenantConversationControl(tenantId: string) {
  const [settings, setSettings] = useState<ConversationSettings | null>(null);
  const [pausedContacts, setPausedContacts] = useState<PausedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPausedContacts = useCallback(async () => {
    const result = await listPausedContacts(tenantId);
    if (result.ok) setPausedContacts(result.data);
    else setError(result.message);
  }, [tenantId]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getConversationSettings(tenantId), listPausedContacts(tenantId)]).then(
      ([settingsResult, contactsResult]) => {
        if (cancelled) return;
        if (settingsResult.ok) setSettings(settingsResult.data);
        if (contactsResult.ok) setPausedContacts(contactsResult.data);
        const failure = !settingsResult.ok ? settingsResult : !contactsResult.ok ? contactsResult : null;
        setError(failure ? failure.message : null);
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  /** Devolve a mensagem de erro, ou null em caso de sucesso. */
  const save = useCallback(
    async (changes: Partial<ConversationSettings>): Promise<string | null> => {
      const result = await updateConversationSettings(tenantId, changes);
      if (!result.ok) return result.message;
      setSettings(result.data);
      return null;
    },
    [tenantId],
  );

  const reactivate = useCallback(
    async (phone: string): Promise<string | null> => {
      const result = await reactivatePausedContact(tenantId, phone);
      await loadPausedContacts();
      return result.ok ? null : result.message;
    },
    [tenantId, loadPausedContacts],
  );

  return { settings, pausedContacts, loading, error, save, reactivate, reloadPausedContacts: loadPausedContacts };
}
