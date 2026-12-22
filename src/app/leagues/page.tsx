"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Users, Copy, Check, Plus, KeyRound, Trophy } from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface LeagueSummary {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  myRole: string;
  memberCount: number;
}

interface LeagueDetail {
  league: { id: string; name: string; description: string; inviteCode: string };
  leaderboard: Array<{
    rank: number;
    userId: string;
    username: string;
    displayName: string;
    totalPoints: number;
    exactPicks: number;
    correctWinners: number;
  }>;
}

export default function LeaguesPage() {
  const { t, user } = useApp();
  const [leagues, setLeagues] = useState<LeagueSummary[]>([]);
  const [selectedLeague, setSelectedLeague] = useState<LeagueDetail | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadLeagues = useCallback(async () => {
    const res = await fetch("/api/leagues", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setLeagues(data.leagues ?? []);
    }
  }, []);

  useEffect(() => {
    if (user) loadLeagues();
  }, [user, loadLeagues]);

  async function openLeague(id: string) {
    const res = await fetch(`/api/leagues/${id}`, { cache: "no-store" });
    if (res.ok) {
      setSelectedLeague(await res.json());
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const data = await res.json();
    if (res.ok) {
      setName("");
      setDescription("");
      await loadLeagues();
      if (data.league?.id) openLeague(data.league.id);
    } else {
      setMessage(data.error || "Error");
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/leagues/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode }),
    });
    const data = await res.json();
    if (res.ok) {
      setInviteCode("");
      await loadLeagues();
      if (data.league?.id) openLeague(data.league.id);
    } else {
      setMessage(data.error || "Invalid invite code");
    }
  }

  function copyCode(id: string, code: string) {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-card rounded-3xl p-8">
          <Users className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 text-2xl font-black">{t.leagues.title}</h1>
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2.5">
        <Users className="h-7 w-7 text-red-600 dark:text-red-500" />
        <div>
          <h1 className="text-3xl font-black">{t.leagues.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {t.leagues.subtitle}
          </p>
        </div>
      </div>

      {message && (
        <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-500">
          {message}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Create League */}
        <form
          onSubmit={handleCreate}
          className="surface-card space-y-3 rounded-2xl p-5"
        >
          <h2 className="flex items-center gap-2 text-base font-black">
            <Plus className="h-4 w-4 text-red-500" /> {t.leagues.createTitle}
          </h2>
          <input
            type="text"
            required
            minLength={3}
            placeholder={t.leagues.leagueName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm outline-none focus:border-red-500"
          />
          <input
            type="text"
            placeholder={t.leagues.description}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm outline-none focus:border-red-500"
          />
          <button
            type="submit"
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-red-700"
          >
            {t.leagues.createBtn}
          </button>
        </form>

        {/* Join League */}
        <form
          onSubmit={handleJoin}
          className="surface-card flex flex-col justify-between space-y-3 rounded-2xl p-5"
        >
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-base font-black">
              <KeyRound className="h-4 w-4 text-amber-500" />{" "}
              {t.leagues.joinTitle}
            </h2>
            <input
              type="text"
              required
              placeholder="XXXX-XXXX-XXXX"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 font-mono text-sm uppercase tracking-widest outline-none focus:border-amber-500"
            />
          </div>
          <button
            type="submit"
            className="self-start rounded-xl bg-amber-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-black hover:bg-amber-400"
          >
            {t.leagues.joinBtn}
          </button>
        </form>
      </div>

      {/* My Leagues + Selected Leaderboard */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {leagues.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-center text-sm text-[var(--text-secondary)]">
              {t.leagues.noLeagues}
            </div>
          ) : (
            leagues.map((l) => (
              <div
                key={l.id}
                onClick={() => openLeague(l.id)}
                className={`surface-card cursor-pointer rounded-2xl p-4 transition hover:border-red-500 ${
                  selectedLeague?.league.id === l.id
                    ? "border-red-600 ring-2 ring-red-600/30"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black">{l.name}</h3>
                  <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold">
                    {l.memberCount} {t.leagues.members}
                  </span>
                </div>
                {l.description && (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {l.description}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between">
                  <code className="rounded bg-[var(--bg-elevated)] px-2 py-1 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                    {l.inviteCode}
                  </code>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyCode(l.id, l.inviteCode);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold hover:border-red-500"
                  >
                    {copiedId === l.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        {t.leagues.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        {t.leagues.copyCode}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedLeague ? (
            <div className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-black">
                  {selectedLeague.league.name}
                </h2>
              </div>
              <div className="mt-4 space-y-2">
                {selectedLeague.leaderboard.map((row) => (
                  <div
                    key={row.userId}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)]/60 px-4 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-black text-amber-500">
                        #{row.rank}
                      </span>
                      <div>
                        <p className="font-bold">{row.displayName}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          @{row.username} • {row.correctWinners}W •{" "}
                          {row.exactPicks} {t.rankings.exact}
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
          ) : (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              {t.leagues.subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
