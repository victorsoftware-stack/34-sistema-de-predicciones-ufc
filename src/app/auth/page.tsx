"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, LogIn, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function AuthPage() {
  const { t, locale, refreshAuth } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { identifier, password }
          : { email, username, displayName, password, preferredLocale: locale };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      await refreshAuth();
      router.push("/");
    } catch {
      setError("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="surface-card rounded-3xl p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex rounded-xl bg-[var(--bg-elevated)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-black uppercase tracking-wider transition ${
              mode === "login"
                ? "bg-red-600 text-white"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {t.nav.login}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-black uppercase tracking-wider transition ${
              mode === "register"
                ? "bg-red-600 text-white"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {t.nav.register}
          </button>
        </div>

        <h1 className="text-2xl font-black text-[var(--text-primary)]">
          {mode === "login" ? t.auth.loginTitle : t.auth.registerTitle}
        </h1>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "login" ? (
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                {t.auth.identifier}
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                data-testid="auth-identifier"
                placeholder="victor@octagonpick.app"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-red-500"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {t.auth.email}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {t.auth.username}
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {t.auth.displayName}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-red-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
              {t.auth.password}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="auth-password"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-red-500"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="auth-submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-black uppercase tracking-wider text-white shadow-lg shadow-red-600/25 transition hover:bg-red-700 disabled:opacity-50"
          >
            {mode === "login" ? (
              <>
                <LogIn className="h-4 w-4" />
                {t.auth.submitLogin}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                {t.auth.submitRegister}
              </>
            )}
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-700 dark:text-amber-300">
          {t.auth.demoHint}
        </div>
      </div>
    </div>
  );
}
