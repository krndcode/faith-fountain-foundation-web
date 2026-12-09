"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authClient } from "@/lib/auth/client";

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
}

interface SessionResponse {
  user: AdminUser | null;
  isAdmin: boolean;
}

interface AdminAuthContextType {
  user: AdminUser | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthReady: boolean;
  authError: string | null;
  login: (email: string, pass: string) => Promise<void>;
  signUp: (email: string, pass: string, name: string) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  isDemoSession: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType>({
  user: null,
  loading: true,
  isAdmin: false,
  isAuthReady: false,
  authError: null,
  login: async () => {},
  signUp: async () => {},
  verifyEmail: async () => {},
  resendVerification: async () => {},
  refresh: async () => {},
  logout: async () => {},
  isDemoSession: false,
});

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }

  return fallback;
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/session", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Could not verify the administrator session.");
      }

      const data = (await response.json()) as SessionResponse;

      setUser(data.user);
      setIsAdmin(Boolean(data.isAdmin && data.user));
      setAuthError(
        data.user && !data.isAdmin
          ? "Your account is signed in, but it does not have administrator access."
          : null
      );
    } catch {
      setUser(null);
      setIsAdmin(false);
      setAuthError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, pass: string) => {
      setAuthError(null);

      const { error } = await authClient.signIn.email({
        email: email.trim(),
        password: pass,
      });

      if (error) {
        throw new Error(
          errorMessage(error, "Invalid email or password. Please try again.")
        );
      }

      await refresh();
    },
    [refresh]
  );

  const signUp = useCallback(
    async (email: string, pass: string, name: string) => {
      setAuthError(null);

      const { error } = await authClient.signUp.email({
        email: email.trim(),
        password: pass,
        name: name.trim() || email.trim(),
      });

      if (error) {
        throw new Error(
          errorMessage(
            error,
            "Could not create the account. It may already exist — try signing in instead."
          )
        );
      }
    },
    []
  );

  const verifyEmail = useCallback(
    async (email: string, otp: string) => {
      setAuthError(null);

      const { error } = await authClient.emailOtp.verifyEmail({
        email: email.trim(),
        otp: otp.trim(),
      });

      if (error) {
        throw new Error(
          errorMessage(error, "That verification code is invalid or expired.")
        );
      }

      await refresh();
    },
    [refresh]
  );

  const resendVerification = useCallback(async (email: string) => {
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: "email-verification",
    });

    if (error) {
      throw new Error(
        errorMessage(error, "Could not resend the verification code.")
      );
    }
  }, []);

  const logout = useCallback(async () => {
    await authClient.signOut().catch(() => undefined);
    setUser(null);
    setIsAdmin(false);
    setAuthError(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isAuthReady: true,
        authError,
        login,
        signUp,
        verifyEmail,
        resendVerification,
        refresh,
        logout,
        // Kept in the context surface for the dashboard chrome; there is no
        // offline demo mode any more — every session is a real Neon Auth one.
        isDemoSession: false,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export const useAdminAuth = () => useContext(AdminAuthContext);
