"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Target, Sparkles, Trophy, Award } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function ProfilePage() {
  const { t, user, stats } = useApp();

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-card rounded-3xl p-8">
          <BarChart3 className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 text-2xl font-black">{t.profile.title}</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t.bout.loginToPick}
          </p>
          <Link
            href="/auth"
            className="mt-5 inline-block rounded-xl bg-red-600 px-6 py-2.5 text-sm font-black text-white"
          >
            {t.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">{t.profile.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {user.displayName} (@{user.username}) • {user.role}
          </p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="surface-card rounded-2xl p-4">
          <Trophy className="h-5 w-5 text-red-500" />
          <p className="mt-2 text-2xl font-black text-red-600 dark:text-red-400">
            {stats?.totalPoints ?? 0}
          </p>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.profile.totalPoints}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <Target className="h-5 w-5 text-emerald-500" />
          <p className="mt-2 text-2xl font-black text-emerald-500">
            {stats?.winnerAccuracy ?? 0}%
          </p>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.profile.winnerAcc}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <Award className="h-5 w-5 text-blue-500" />
          <p className="mt-2 text-2xl font-black">
            {stats?.methodAccuracy ?? 0}%
          </p>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.profile.methodAcc}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <BarChart3 className="h-5 w-5 text-purple-500" />
          <p className="mt-2 text-2xl font-black">
            {stats?.roundAccuracy ?? 0}%
          </p>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.profile.roundAcc}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <p className="mt-2 text-2xl font-black text-amber-500">
            {stats?.exactPicks ?? 0}
          </p>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.profile.exactPicks}
          </p>
        </div>
      </div>

      {/* Per-event Breakdown */}
      <div className="mt-8 surface-card rounded-2xl p-5">
        <h2 className="text-lg font-black">{t.profile.recentEvents}</h2>
        <div className="mt-4 space-y-2.5">
          {stats?.eventsBreakdown && stats.eventsBreakdown.length > 0 ? (
            stats.eventsBreakdown.map((ev) => (
              <div
                key={ev.eventId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)]/60 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold">{ev.eventName}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ev.correctWinners}/{ev.totalBoutsPicked} W •{" "}
                    {ev.correctMethods} Methods • {ev.exactPicks} Exact
                  </p>
                </div>
                <span className="rounded-lg bg-red-600/15 px-3 py-1 font-black text-red-600 dark:text-red-400">
                  +{ev.totalPoints} PTS
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              0 events scored yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
