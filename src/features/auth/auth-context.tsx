"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { MemberProfile, User } from "@/types";

type CurrentUser = User & { memberProfile?: MemberProfile | null };

interface AuthContextType {
  user: User | null;
  profile: MemberProfile | null;
  isLoading: boolean;
  /** Set when the account couldn't be loaded, as opposed to being signed out */
  error: string | null;
  login: (email: string, password: string) => Promise<User>;
  signup: (input: { name: string; email: string; password: string; role: "MEMBER" | "RECRUITER" }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (data: Partial<MemberProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Tells other open tabs that this browser has signed out. */
const SIGN_OUT_CHANNEL = "nudges-sign-out";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      setCurrent(await api<CurrentUser>("/api/users/me"));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setCurrent(null);
        setError(null);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void refreshUser();
  }, [refreshUser]);

  const signedIn = current !== null;
  useEffect(() => {
    if (!signedIn) return;
    const channel = new BroadcastChannel(SIGN_OUT_CHANNEL);
    channel.onmessage = () => window.location.replace("/login");
    // The Back button can bring back a stored copy of a private page, so load it again
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", onShow);
    return () => {
      channel.close();
      window.removeEventListener("pageshow", onShow);
    };
  }, [signedIn]);

  const authenticate = useCallback(
    async (path: string, body: object) => {
      const { user } = await api<{ user: User }>(path, { method: "POST", body });
      await refreshUser();
      return user;
    },
    [refreshUser]
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user: current,
      profile: current?.memberProfile ?? null,
      isLoading,
      error,
      login: (email, password) => authenticate("/api/auth/login", { email, password }),
      signup: (input) => authenticate("/api/auth/signup", input),
      logout: async () => {
        await api("/api/auth/logout", { method: "POST" });
        const channel = new BroadcastChannel(SIGN_OUT_CHANNEL);
        channel.postMessage(null);
        channel.close();
      },
      refreshUser,
      updateProfile: async (data) => {
        await api("/api/users/me/profile", { method: "PUT", body: data });
        await refreshUser();
      },
    }),
    [current, isLoading, error, authenticate, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
