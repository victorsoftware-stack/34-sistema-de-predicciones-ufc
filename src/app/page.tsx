"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  EyeOff,
  MapPin,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { CountdownBadge } from "@/components/CountdownBadge";
import { BoutCard, type BoutDto } from "@/components/BoutCard";

interface EventSummary {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  eventType: "PPV" | "FIGHT_NIGHT";
  venue: string;
  city: string;
  country: string;
  bannerImage: string;
  eventDate: string;
  locksAt: string;
  status: "UPCOMING" | "LOCKED" | "LIVE" | "COMPLETED";
  isLocked: boolean;
  totalBouts: number;
  userPickedCount: number;
  unpickedCount: number;
  userScore: {
    totalPoints: number;
    exactPicks: number;
    correctWinners: number;
  } | null;
}

interface EventDetailResponse {
  event: EventSummary;
  bouts: BoutDto[];
  picksHidden: boolean;
  eventLeaderboard: Array<{
    rank: number;
    userId: string;
    username: string;
    displayName: string;
    totalPoints: number;
    exactPicks: number;
    correctWinners: number;
  }>;
}

export default function HomePage() {
  const { t, locale, user } = useApp();
  const [eventsList, setEventsList] = useState<EventSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadEvents = useCallback(async () => {
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const list: EventSummary[] = data.events ?? [];
        setEventsList(list);
        setSelectedSlug((prev) => {
          if (prev && list.some((e) => e.slug === prev)) return prev;
          const nextOpen = list.find((e) => !e.isLocked && e.status === "UPCOMING");
          return nextOpen?.slug ?? list[0]?.slug ?? null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (slug: string) => {
    const res = await fetch(`/api/events/${slug}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDetail(data);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents, user]);

  useEffect(() => {
    if (selectedSlug) {
      loadDetail(selectedSlug);
    }
  }, [selectedSlug, loadDetail, user]);

  const activeEvent = detail?.event;
  const activeSummary = eventsList.find((e) => e.slug === selectedSlug);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Hero Broadcast Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-slate-950 text-white shadow-2xl">
        <img
          src="/images/hero-octagon.jpg"
          alt="UFC Octagon Fight Night Arena"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/70 to-transparent" />
        <div className="relative z-10 max-w-2xl px-6 py-10 sm:px-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-600/20 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-red-400">
            {t.hero.badge}
          </span>
          <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {t.hero.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            {t.hero.subtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#fight-card"
              className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-black uppercase tracking-wider text-white shadow-lg shadow-red-600/30 transition hover:bg-red-700"
            >
              {t.hero.ctaPrimary}
            </a>
            <Link
              href="/rankings"
              className="rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
            >
              {t.hero.ctaSecondary}
            </Link>
          </div>
        </div>
      </section>

      {/* Event Selector Strip */}
      <section className="mt-8">
        <div className="flex gap-3 overflow-x-auto pb-2">
          {eventsList.map((ev) => {
            const isSelected = ev.slug === selectedSlug;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedSlug(ev.slug)}
                data-testid={`event-tab-${ev.slug}`}
                className={`surface-card min-w-[230px] shrink-0 rounded-2xl p-3.5 text-left transition ${
                  isSelected
                    ? "border-red-600 ring-2 ring-red-600/30"
                    : "opacity-80 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                      ev.eventType === "PPV"
                        ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                        : "bg-red-600/15 text-red-600 dark:text-red-400"
                    }`}
                  >
                    {ev.eventType === "PPV" ? "PPV" : "FIGHT NIGHT"}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      ev.status === "COMPLETED"
                        ? "text-emerald-500"
                        : "text-red-500"
                    }`}
                  >
                    {t.statuses[ev.status]}
                  </span>
                </div>
                <p className="mt-2 truncate text-sm font-black text-[var(--text-primary)]">
                  {ev.name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {new Date(ev.eventDate).toLocaleDateString(
                    locale === "es" ? "es-ES" : "en-US",
                    { month: "short", day: "numeric", year: "numeric" }
                  )}{" "}
                  • {ev.city}
                </p>
                {user && !ev.isLocked && ev.unpickedCount > 0 && (
                  <p className="mt-2 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    {ev.userPickedCount}/{ev.totalBouts} picks
                  </p>
                )}
                {ev.userScore && (
                  <p className="mt-2 text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                    +{ev.userScore.totalPoints} PTS ({ev.userScore.exactPicks}{" "}
                    exact)
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Fight Card Section */}
      {loading || !activeEvent ? (
        <div className="mt-8 surface-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
          Loading Fight Card...
        </div>
      ) : (
        <section id="fight-card" className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 8 cols: Event Header + Alerts + Bouts */}
          <div className="space-y-4 lg:col-span-8">
            <div className="surface-card rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[var(--text-primary)]">
                    {activeEvent.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-red-500" />
                      {new Date(activeEvent.eventDate).toLocaleString(
                        locale === "es" ? "es-ES" : "en-US",
                        {
                          dateStyle: "full",
                          timeStyle: "short",
                        }
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-amber-500" />
                      {activeEvent.venue}, {activeEvent.city}
                    </span>
                  </div>
                </div>
                <CountdownBadge
                  locksAt={activeEvent.locksAt}
                  status={activeEvent.status}
                  isLocked={activeEvent.isLocked}
                />
              </div>

              {/* Unpicked bouts alert & Anti-copy banner */}
              <div className="mt-4 space-y-2">
                {user &&
                  !activeEvent.isLocked &&
                  activeSummary &&
                  activeSummary.unpickedCount > 0 && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <div>
                        <p className="font-black text-amber-600 dark:text-amber-400">
                          {t.alerts.unpickedTitle} ({activeSummary.unpickedCount}
                          /{activeSummary.totalBouts})
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          {t.alerts.unpickedBody}
                        </p>
                      </div>
                    </div>
                  )}

                {user &&
                  !activeEvent.isLocked &&
                  activeSummary &&
                  activeSummary.unpickedCount === 0 && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {t.alerts.allPicked}
                    </div>
                  )}

                {detail?.picksHidden && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-red-500" />
                    {t.alerts.hiddenNotice}
                  </div>
                )}
              </div>
            </div>

            {/* Bouts List */}
            <div className="space-y-4">
              {detail?.bouts.map((bout) => (
                <BoutCard
                  key={bout.id}
                  bout={bout}
                  isEventLocked={activeEvent.isLocked}
                  onPickSaved={() => {
                    loadEvents();
                    if (selectedSlug) loadDetail(selectedSlug);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Right 4 cols: Event Leaderboard (if locked/completed) + Scoring Rules */}
          <aside className="space-y-4 lg:col-span-4">
            {activeEvent.isLocked && detail && detail.eventLeaderboard.length > 0 && (
              <div className="surface-card rounded-2xl p-5">
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <h3 className="text-base font-black text-[var(--text-primary)]">
                    {activeEvent.shortName} — {t.rankings.title}
                  </h3>
                </div>
                <div className="mt-4 space-y-2">
                  {detail.eventLeaderboard.map((row) => (
                    <div
                      key={row.userId}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full font-black ${
                            row.rank === 1
                              ? "bg-amber-500 text-black"
                              : row.rank === 2
                                ? "bg-slate-400 text-black"
                                : row.rank === 3
                                  ? "bg-amber-700 text-white"
                                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {row.rank}
                        </span>
                        <div>
                          <p className="font-bold text-[var(--text-primary)]">
                            {row.displayName}
                          </p>
                          <p className="text-[10px] text-[var(--text-secondary)]">
                            {row.correctWinners}W • {row.exactPicks}{" "}
                            {t.rankings.exact}
                          </p>
                        </div>
                      </div>
                      <span className="font-black text-red-600 dark:text-red-400">
                        {row.totalPoints} PTS
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Scoring Rules Card */}
            <div className="surface-card overflow-hidden rounded-2xl">
              <div className="relative h-28 w-full">
                <img
                  src="/images/mma-gloves.jpg"
                  alt="MMA Gloves on Octagon Mat"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" />
                <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                  <ShieldCheck className="h-4 w-4 text-amber-400" />
                  <h3 className="text-sm font-black uppercase tracking-wider">
                    {t.scoring.title}
                  </h3>
                </div>
              </div>
              <div className="space-y-2.5 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.winner}
                  </span>
                  <span className="font-black text-emerald-500">+5 pts</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.method}
                  </span>
                  <span className="font-black text-emerald-500">+3 pts</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.round}
                  </span>
                  <span className="font-black text-emerald-500">+2 pts</span>
                </div>
                <hr className="border-[var(--border-subtle)]" />
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.mainEvent}
                  </span>
                  <span className="font-black text-red-500">x2.0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.titleFight}
                  </span>
                  <span className="font-black text-amber-500">x1.5</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {t.scoring.lockWildcard}
                  </span>
                  <span className="font-black text-amber-500">x2.0</span>
                </div>
                <p className="pt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {t.scoring.contingencies}
                </p>
              </div>
            </div>
          </aside>
        </section>
      )}
    </div>
  );
}
