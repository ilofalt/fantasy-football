"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type AuthResponse, type AuthUser, fetchMe, logIn, logOut, resetPassword, signUp } from "@/lib/auth/client";
import { pingUsage } from "@/lib/usage/client";

interface AuthContextValue {
  /** The logged-in manager, or null. */
  user: AuthUser | null;
  /** False until the first "who am I" check finishes. */
  ready: boolean;
  /** Each returns an error message, or null on success. */
  login: (email: string, password: string) => Promise<string | null>;
  signup: (email: string, password: string, manager: string) => Promise<string | null>;
  logout: () => Promise<void>;
  /** Sets a new password from a reset link and logs in. Returns an error message, or null. */
  reset: (token: string, password: string) => Promise<string | null>;
  /** The log in / sign up dialog lives in the header; any page can open it. */
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  ready: true,
  loginOpen: false,
  openLogin: () => {},
  closeLogin: () => {},
  login: async () => "Login isn't available right now.",
  signup: async () => "Login isn't available right now.",
  logout: async () => {},
  reset: async () => "Login isn't available right now.",
});

export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMe().then((res) => {
      if (cancelled) return;
      setUser(res.user ?? null);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Usage for the commissioner: one "visit" per page load, then a "minute" each minute the page is in view.
  // It waits for the login check so the visit counts as the right manager.
  const visitSent = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const path = window.location.pathname;
    const site = path.startsWith("/beta") ? "beta" : path.startsWith("/ss") ? "ss" : "main";
    const ping = (body: { visit?: boolean; minute?: boolean }) => pingUsage(site, body);
    if (!visitSent.current) {
      visitSent.current = true;
      ping({ visit: true });
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") ping({ minute: true });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, user?.manager]);

  const finish = useCallback((res: AuthResponse) => {
    if (res.error !== undefined) return res.error;
    setUser(res.user);
    return null;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      loginOpen,
      openLogin: () => setLoginOpen(true),
      closeLogin: () => setLoginOpen(false),
      login: async (email, password) => finish(await logIn(email, password)),
      signup: async (email, password, manager) => finish(await signUp(email, password, manager)),
      reset: async (token, password) => finish(await resetPassword(token, password)),
      logout: async () => {
        await logOut();
        setUser(null);
      },
    }),
    [user, ready, loginOpen, finish],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
