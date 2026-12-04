"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { lsGet, lsDel, LS } from "@/lib/client/storage";

export interface ClientUser {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  emailVerified: boolean;
  xp: number;
  level: number;
  points: number;
  streak: { current: number; longest: number };
  bestWPM: number;
  bestAccuracy: number;
  totalTests: number;
  totalTime: number;
  achievements: { id: string; unlockedAt: string }[];
  badges: { name: string }[];
  weeklyGoal: { target: number; done: number };
  preferences: { theme: string; sound: boolean; handGuide: boolean; keyboardLayout: string; defaultLanguage: string; fontSize: number; category?: string | null; uiLanguage?: "en" | "hi" };
  subscription: { plan: "free" | "pro"; status: string; pro?: boolean };
  perks?: { pro: boolean; proUntil: string | null; adFree: boolean; aiBoost: boolean; premiumMocks: boolean } | null;
  dailyChallenge?: { lastDate?: string | null; streak: number; totalCompleted: number };
  createdAt: string;
}

interface AuthCtx {
  user: ClientUser | null;
  loading: boolean;
  setUser: (u: ClientUser | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, loading: true, setUser: () => {}, refreshUser: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const r = await api<{ user: ClientUser }>("/api/user/auth/me");
    setUser(r.ok ? (r.data.user ?? null) : null);
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  // After sign-in, move results the visitor made as a guest into the account (once).
  useEffect(() => {
    if (!user) return;
    const pending = lsGet<unknown[]>(LS.guestResults, []);
    if (!pending.length) return;
    api<{ user: ClientUser }>("/api/user/profile/progress", { body: { results: pending.slice(-50) } }).then((r) => {
      if (r.ok) {
        lsDel(LS.guestResults);
        lsDel(LS.guestStats);
        setUser(r.data.user);
      }
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(async () => {
    await api("/api/user/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, setUser, refreshUser, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
