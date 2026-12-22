"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { dictionary, type Dictionary, type Locale } from "@/lib/i18n";

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: "ADMIN" | "MODERATOR" | "PLAYER";
  preferredLocale: Locale;
  preferredTheme: "dark" | "light" | "system";
}

export interface UserStats {
  totalPoints: number;
  correctWinners: number;
  correctMethods: number;
  correctRounds: number;
  exactPicks: number;
  totalBoutsPicked: number;
  winnerAccuracy: number;
  methodAccuracy: number;
  roundAccuracy: number;
  eventsBreakdown: Array<{
    eventId: string;
    eventName: string;
    eventShortName: string;
    eventSlug: string;
    eventDate: string;
    totalPoints: number;
    correctWinners: number;
    correctMethods: number;
    correctRounds: number;
    exactPicks: number;
    totalBoutsPicked: number;
  }>;
}

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: Dictionary;
  theme: "dark" | "light";
  toggleTheme: () => void;
  user: AuthUser | null;
  stats: UserStats | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");
  const [theme, setThemeState] = useState<"dark" | "light">("dark");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const applyThemeClass = useCallback((nextTheme: "dark" | "light") => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
    }
  }, []);

  useEffect(() => {
    const savedLocale = localStorage.getItem("octagonpick_locale") as Locale | null;
    if (savedLocale === "es" || savedLocale === "en") {
      setLocaleState(savedLocale);
    }

    const savedTheme = localStorage.getItem("octagonpick_theme") as
      | "dark"
      | "light"
      | null;
    if (savedTheme === "dark" || savedTheme === "light") {
      setThemeState(savedTheme);
      applyThemeClass(savedTheme);
    } else {
      const prefersDark =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      const initial = prefersDark ? "dark" : "light";
      setThemeState(initial);
      applyThemeClass(initial);
    }
  }, [applyThemeClass]);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setStats(data.stats ?? null);
      }
    } catch (err) {
      console.error("Failed to fetch session:", err);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const setLocale = useCallback(
    (loc: Locale) => {
      setLocaleState(loc);
      localStorage.setItem("octagonpick_locale", loc);
      if (user) {
        fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLocale: loc }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("octagonpick_theme", next);
      applyThemeClass(next);
      if (user) {
        fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredTheme: next }),
        }).catch(() => {});
      }
      return next;
    });
  }, [applyThemeClass, user]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setStats(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t: dictionary[locale],
        theme,
        toggleTheme,
        user,
        stats,
        authLoading,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
