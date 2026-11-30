import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ApiError, request } from "@/api/http";
import { DEMO_ACCOUNT } from "@/constants/auth";
import type { UserAccount } from "@/types";

type ProfileFields = Pick<UserAccount, "username" | "name" | "cedula">;

interface AccountContextValue {
  account: UserAccount | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  startDemo: () => void;
  updateProfile: (input: ProfileFields) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  changePhoto: (photo: Blob | null) => Promise<void>;
}

export const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children, initialAccount }: { children: ReactNode; initialAccount?: UserAccount | null }) {
  const [account, setAccount] = useState<UserAccount | null>(initialAccount ?? null);
  const [loading, setLoading] = useState(initialAccount === undefined);

  useEffect(() => {
    const expire = () => setAccount(null);
    window.addEventListener("clinic-session-expired", expire);
    return () => window.removeEventListener("clinic-session-expired", expire);
  }, []);

  useEffect(() => {
    if (initialAccount !== undefined) return;
    let active = true;
    request<UserAccount>("/api/auth/session", { credentials: "include", timeoutMs: 4_000 })
      .then((user) => { if (active) setAccount(user); })
      .catch(() => { if (active) setAccount(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [initialAccount]);

  const login = async (username: string, password: string) => {
    const user = await request<UserAccount>("/api/auth/login", {
      method: "POST", credentials: "include", body: { username, password },
    });
    setAccount(user);
  };

  const logout = async () => {
    if (account?.id !== DEMO_ACCOUNT.id) {
      await request<void>("/api/auth/session", { method: "DELETE", credentials: "include" });
    }
    setAccount(null);
  };

  const updateProfile = async (input: ProfileFields) => {
    try {
      const updated = await request<UserAccount>("/api/auth/profile", {
        method: "PUT", credentials: "include", body: input,
      });
      setAccount((current) => current?.id === updated.id ? updated : current);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setAccount(null);
      throw error;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      await request<void>("/api/auth/password", {
        method: "PUT", credentials: "include", body: { currentPassword, newPassword },
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setAccount(null);
      throw error;
    }
  };

  const changePhoto = async (photo: Blob | null) => {
    const body = photo ? new FormData() : undefined;
    if (photo) body?.append("photo", photo, "avatar.jpg");
    try {
      const updated = await request<UserAccount>("/api/auth/photo", {
        method: photo ? "PUT" : "DELETE", credentials: "include", body,
      });
      setAccount((current) => current?.id === updated.id ? updated : current);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setAccount(null);
      throw error;
    }
  };

  return (
    <AccountContext.Provider value={{
      account, loading, login, logout, startDemo: () => setAccount(DEMO_ACCOUNT), updateProfile, changePassword, changePhoto,
    }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount debe usarse dentro de <AccountProvider>.");
  return context;
}
