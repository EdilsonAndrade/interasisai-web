"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createTenantUser,
  deleteTenantUser,
  listTenantUsers,
  resetTenantUserPassword,
  updateTenantUser,
  type TenantUser,
} from "@/services/tenantUsers";

/** Senha temporária recém-gerada — exibida uma única vez para o admin repassar. */
export type RevealedPassword = { email: string; password: string };

/** Montado com `key={tenantId}` — trocar de tenant remonta e zera a senha revelada. */
export function useTenantUsers(tenantId: string) {
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<RevealedPassword | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listTenantUsers(tenantId);
    if (result.ok) {
      setUsers(result.data);
      setError(null);
    } else {
      setError(result.message);
    }
    setLoading(false);
  }, [tenantId]);

  useEffect(() => {
    let cancelled = false;
    void listTenantUsers(tenantId).then((result) => {
      if (cancelled) return;
      if (result.ok) setUsers(result.data);
      else setError(result.message);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  /** Devolve a mensagem de erro, ou null em caso de sucesso. */
  const create = useCallback(
    async (name: string, email: string): Promise<string | null> => {
      const result = await createTenantUser(tenantId, name, email);
      if (!result.ok) return result.message;
      const { temporary_password: password, ...user } = result.data;
      setUsers((current) => [...current, user]);
      setRevealed({ email: user.email, password });
      return null;
    },
    [tenantId],
  );

  const setActive = useCallback(
    async (userId: string, isActive: boolean): Promise<string | null> => {
      const result = await updateTenantUser(tenantId, userId, { is_active: isActive });
      if (!result.ok) return result.message;
      setUsers((current) => current.map((user) => (user.id === userId ? result.data : user)));
      return null;
    },
    [tenantId],
  );

  const resetPassword = useCallback(
    async (userId: string): Promise<string | null> => {
      const result = await resetTenantUserPassword(tenantId, userId);
      if (!result.ok) return result.message;
      const user = users.find((item) => item.id === userId);
      setUsers((current) =>
        current.map((item) => (item.id === userId ? { ...item, must_change_password: true } : item)),
      );
      setRevealed({ email: user?.email ?? "", password: result.data.temporary_password });
      return null;
    },
    [tenantId, users],
  );

  const remove = useCallback(
    async (userId: string): Promise<string | null> => {
      const result = await deleteTenantUser(tenantId, userId);
      if (!result.ok) return result.message;
      setUsers((current) => current.filter((user) => user.id !== userId));
      return null;
    },
    [tenantId],
  );

  return {
    users,
    loading,
    error,
    revealed,
    dismissRevealed: () => setRevealed(null),
    create,
    setActive,
    resetPassword,
    remove,
    reload: load,
  };
}
