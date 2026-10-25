"use client";

import { useCallback, useEffect, useState } from "react";
import {
  changeClientPassword,
  getClientMe,
  loginClient,
  logoutClient,
  type ClientUser,
} from "@/services/clientPortal";

export type PortalSessionState =
  | { status: "loading" }
  | { status: "anonymous"; expired?: boolean }
  | { status: "authenticated"; user: ClientUser };

/** Chave de erro do namespace `portal` para cada status do login. */
export function loginErrorKey(status: number): string {
  if (status === 401) return "errors.invalidCredentials";
  if (status === 423) return "errors.locked";
  if (status === 403) return "errors.inactive";
  if (status === 0 || status === 503) return "errors.unavailable";
  return "errors.generic";
}

export function useClientPortalSession() {
  const [session, setSession] = useState<PortalSessionState>({ status: "loading" });

  const refresh = useCallback(async () => {
    const result = await getClientMe();
    setSession(result.ok ? { status: "authenticated", user: result.data } : { status: "anonymous" });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getClientMe().then((result) => {
      if (cancelled) return;
      setSession(result.ok ? { status: "authenticated", user: result.data } : { status: "anonymous" });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Devolve a chave de erro do i18n, ou null em caso de sucesso. */
  const login = useCallback(async (email: string, password: string): Promise<string | null> => {
    const result = await loginClient(email, password);
    if (!result.ok) return loginErrorKey(result.status);
    setSession({ status: "authenticated", user: result.data.user });
    return null;
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<string | null> => {
      const result = await changeClientPassword(currentPassword, newPassword);
      if (result.ok) {
        setSession({ status: "authenticated", user: result.data.user });
        return null;
      }
      if (result.status === 400) return "changePassword.wrongCurrent";
      if (result.status === 422) return "validation.passwordWeak";
      if (result.status === 401) {
        setSession({ status: "anonymous", expired: true });
        return "errors.sessionExpired";
      }
      return result.status === 0 || result.status === 503 ? "errors.unavailable" : "errors.generic";
    },
    [],
  );

  const logout = useCallback(async () => {
    await logoutClient();
    setSession({ status: "anonymous" });
  }, []);

  const expire = useCallback(() => {
    setSession({ status: "anonymous", expired: true });
  }, []);

  return { session, login, changePassword, logout, expire, refresh };
}
