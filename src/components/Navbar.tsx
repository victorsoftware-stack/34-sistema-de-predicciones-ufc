"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  Trophy,
  Users,
  BarChart3,
  Shield,
  Sun,
  Moon,
  Globe,
  Menu,
  X,
  LogOut,
  LogIn,
} from "lucide-react";
import { useApp } from "./AppProvider";

export function Navbar() {
  const { t, locale, setLocale, theme, toggleTheme, user, logout } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: t.nav.events, icon: Flame },
    { href: "/rankings", label: t.nav.rankings, icon: Trophy },
    { href: "/leagues", label: t.nav.leagues, icon: Users },
    { href: "/profile", label: t.nav.profile, icon: BarChart3 },
    ...(user?.role === "ADMIN"
      ? [{ href: "/admin", label: t.nav.admin, icon: Shield }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="clip-octagon flex h-9 w-9 items-center justify-center bg-gradient-to-br from-red-600 to-red-800 text-white shadow-md shadow-red-600/25 transition-transform group-hover:scale-105">
            <span className="text-xs font-black tracking-tighter">UFC</span>
          </div>
          <div className="leading-tight">
            <span className="block text-base font-black tracking-wider text-[var(--text-primary)]">
              {t.brandName}
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-widest text-red-600 dark:text-red-500 sm:block">
              {t.brandTagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-red-600 text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            data-testid="locale-toggle"
            className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] transition hover:border-red-500"
            title="Switch Language (ES / EN)"
          >
            <Globe className="h-3.5 w-3.5 text-red-600 dark:text-red-500" />
            {locale.toUpperCase()}
          </button>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="theme-toggle"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-amber-500"
            aria-label="Toggle Light/Dark Mode"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          {/* Auth Controls */}
          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)]"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>{user.displayName}</span>
                {user.role === "ADMIN" && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-400">
                    ADMIN
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-red-500 hover:text-red-500"
                title={t.nav.logout}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="hidden items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-red-700 sm:flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              {t.nav.login}
            </Link>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-red-600 text-white"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 border-t border-[var(--border-subtle)] pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-500 hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  {t.nav.logout} ({user.username})
                </button>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  {t.nav.login} / {t.nav.register}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
