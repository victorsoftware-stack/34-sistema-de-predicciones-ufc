"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Crown,
  Check,
  Flame,
  Lock,
  ShieldAlert,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useApp } from "./AppProvider";

export interface FighterDto {
  id: string;
  slug: string;
  fullName: string;
  nickname: string | null;
  countryCode: string;
  isChampion: boolean;
  ranking: number | null;
  wins: number;
  losses: number;
  draws: number;
  noContests: number;
  heightCm: number;
  reachCm: number;
  stance: "Orthodox" | "Southpaw" | "Switch";
  recentForm: string;
  avatarColor: string;
}

export interface BoutDto {
  id: string;
  eventId: string;
  segment: "MAIN_EVENT" | "CO_MAIN" | "MAIN_CARD" | "PRELIMS" | "EARLY_PRELIMS";
  boutOrder: number;
  scheduledRounds: number;
  isTitleFight: boolean;
  isInterimTitle: boolean;
  status: "SCHEDULED" | "CANCELLED" | "NO_CONTEST" | "DRAW" | "COMPLETED";
  winnerFighterId: string | null;
  resultMethod: "KO_TKO" | "SUBMISSION" | "DECISION" | "DQ" | null;
  resultRound: number | null;
  resultTime: string | null;
  resultNotes: string | null;
  weightClass: {
    nameEs: string;
    nameEn: string;
    limitLbs: number;
  } | null;
  redFighter: FighterDto | null;
  blueFighter: FighterDto | null;
  consensus: {
    totalVotes: number;
    redPct: number;
    bluePct: number;
  };
  myPick: {
    id: string;
    predictedWinnerId: string;
    predictedMethod: "KO_TKO" | "SUBMISSION" | "DECISION";
    predictedRound: number | null;
    isLockOfNight: boolean;
    pointsAwarded: number;
    correctWinner: boolean;
    correctMethod: boolean;
    correctRound: boolean;
    isExactPick: boolean;
  } | null;
}

function formatRecord(f: FighterDto): string {
  const base = `${f.wins}-${f.losses}-${f.draws}`;
  return f.noContests > 0 ? `${base} (${f.noContests} NC)` : base;
}

function formatHeight(cm: number): string {
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inches = totalIn % 12;
  return `${cm}cm (${ft}'${inches}")`;
}

function formatReach(cm: number): string {
  const inches = Math.round(cm / 2.54);
  return `${cm}cm (${inches}")`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

interface BoutCardProps {
  bout: BoutDto;
  isEventLocked: boolean;
  onPickSaved: () => void;
}

export function BoutCard({
  bout,
  isEventLocked,
  onPickSaved,
}: BoutCardProps) {
  const { t, locale, user } = useApp();
  const [winnerId, setWinnerId] = useState<string>(
    bout.myPick?.predictedWinnerId ?? ""
  );
  const [method, setMethod] = useState<"KO_TKO" | "SUBMISSION" | "DECISION">(
    bout.myPick?.predictedMethod ?? "KO_TKO"
  );
  const [round, setRound] = useState<number | null>(
    bout.myPick?.predictedRound ?? 1
  );
  const [isLock, setIsLock] = useState<boolean>(
    bout.myPick?.isLockOfNight ?? false
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setWinnerId(bout.myPick?.predictedWinnerId ?? "");
    setMethod(bout.myPick?.predictedMethod ?? "KO_TKO");
    setRound(
      bout.myPick?.predictedMethod === "DECISION"
        ? null
        : (bout.myPick?.predictedRound ?? 1)
    );
    setIsLock(bout.myPick?.isLockOfNight ?? false);
  }, [bout.myPick]);

  if (!bout.redFighter || !bout.blueFighter) return null;
  const red = bout.redFighter;
  const blue = bout.blueFighter;

  const canPick =
    Boolean(user) && !isEventLocked && bout.status === "SCHEDULED";

  const weightLabel = bout.weightClass
    ? locale === "es"
      ? `${bout.weightClass.nameEs} (${bout.weightClass.limitLbs} lbs)`
      : `${bout.weightClass.nameEn} (${bout.weightClass.limitLbs} lbs)`
    : "";

  const roundsArray = Array.from(
    { length: bout.scheduledRounds },
    (_, i) => i + 1
  );

  async function handleSave() {
    if (!winnerId) return;
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boutId: bout.id,
          predictedWinnerId: winnerId,
          predictedMethod: method,
          predictedRound: method === "DECISION" ? null : (round ?? 1),
          isLockOfNight: isLock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error saving pick");
      } else {
        setSaveMessage(t.bout.saved);
        onPickSaved();
        setTimeout(() => setSaveMessage(null), 2500);
      }
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const isMainOrTitle = bout.segment === "MAIN_EVENT" || bout.isTitleFight;

  return (
    <article
      data-testid={`bout-card-${bout.boutOrder}`}
      className={`surface-card overflow-hidden rounded-2xl transition-shadow hover:shadow-lg ${
        bout.isTitleFight
          ? "ring-1 ring-amber-500/50"
          : bout.segment === "MAIN_EVENT"
            ? "ring-1 ring-red-600/40"
            : ""
      }`}
    >
      {/* Top Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs font-bold ${
          bout.isTitleFight
            ? "bg-gradient-to-r from-amber-500/15 via-transparent to-amber-500/15"
            : "bg-[var(--bg-elevated)]/60"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
            {t.segments[bout.segment]}
          </span>
          {bout.isTitleFight && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Crown className="h-3 w-3" />
              {bout.isInterimTitle ? t.bout.interimTitle : t.bout.titleFight}
            </span>
          )}
          <span className="text-[var(--text-secondary)]">{weightLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          {bout.segment === "MAIN_EVENT" && (
            <span className="rounded bg-red-600/15 px-2 py-0.5 text-[10px] font-black text-red-600 dark:text-red-400">
              x2 PTS
            </span>
          )}
          {bout.isTitleFight && bout.segment !== "MAIN_EVENT" && (
            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-400">
              x1.5 PTS
            </span>
          )}
          <span className="text-[var(--text-secondary)]">
            {bout.scheduledRounds} {t.bout.rounds}
          </span>
          {bout.status !== "SCHEDULED" && (
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                bout.status === "COMPLETED"
                  ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                  : "bg-slate-500/20 text-slate-500"
              }`}
            >
              {t.statuses[bout.status]}
            </span>
          )}
        </div>
      </div>

      {/* Tale of the Tape Matchup */}
      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-11 md:items-center">
          {/* RED CORNER */}
          <button
            type="button"
            disabled={!canPick}
            onClick={() => canPick && setWinnerId(red.id)}
            data-testid={`pick-red-${bout.boutOrder}`}
            className={`md:col-span-5 flex flex-col rounded-xl border p-3.5 text-left transition ${
              winnerId === red.id
                ? "border-red-600 bg-red-600/10 ring-2 ring-red-600/40"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 hover:border-red-500/50"
            } ${!canPick ? "cursor-default" : "cursor-pointer"}`}
          >
            <div className="flex items-center gap-3">
              <div
                className="clip-octagon flex h-12 w-12 shrink-0 items-center justify-center text-sm font-black text-white shadow"
                style={{ backgroundColor: red.avatarColor }}
              >
                {getInitials(red.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-red-400">
                    {t.bout.redCorner} • {red.countryCode}
                  </span>
                  {red.isChampion && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-400">
                      <Crown className="h-2.5 w-2.5" /> C
                    </span>
                  )}
                  {!red.isChampion && red.ranking !== null && (
                    <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                      #{red.ranking}
                    </span>
                  )}
                </div>
                <h3 className="truncate text-base font-black text-[var(--text-primary)]">
                  {red.fullName}
                </h3>
                {red.nickname && (
                  <p className="truncate text-xs italic text-[var(--text-secondary)]">
                    &ldquo;{red.nickname}&rdquo;
                  </p>
                )}
              </div>
              {bout.winnerFighterId === red.id && (
                <Trophy className="h-5 w-5 shrink-0 text-amber-500" />
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <div>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatRecord(red)}
                </span>{" "}
                ({t.bout.record})
              </div>
              <div>{red.stance}</div>
              <div>
                {t.bout.height}: {formatHeight(red.heightCm)}
              </div>
              <div>
                {t.bout.reach}: {formatReach(red.reachCm)}
              </div>
            </div>

            <div className="mt-2 flex items-center gap-1">
              <span className="mr-1 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                {t.bout.form}:
              </span>
              {red.recentForm.split("").map((ch, i) => (
                <span
                  key={i}
                  className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-black text-white ${
                    ch === "W"
                      ? "bg-emerald-600"
                      : ch === "L"
                        ? "bg-red-600"
                        : "bg-slate-500"
                  }`}
                >
                  {ch}
                </span>
              ))}
            </div>
          </button>

          {/* VS CENTER */}
          <div className="md:col-span-1 flex flex-col items-center justify-center gap-1">
            {isMainOrTitle && (
              <img
                src="/images/championship-belt.jpg"
                alt="Championship Belt"
                className="h-9 w-9 rounded-full border border-amber-500/50 object-cover shadow"
              />
            )}
            <span className="text-sm font-black tracking-widest text-[var(--text-secondary)]">
              VS
            </span>
          </div>

          {/* BLUE CORNER */}
          <button
            type="button"
            disabled={!canPick}
            onClick={() => canPick && setWinnerId(blue.id)}
            data-testid={`pick-blue-${bout.boutOrder}`}
            className={`md:col-span-5 flex flex-col rounded-xl border p-3.5 text-left transition ${
              winnerId === blue.id
                ? "border-blue-600 bg-blue-600/10 ring-2 ring-blue-600/40"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 hover:border-blue-500/50"
            } ${!canPick ? "cursor-default" : "cursor-pointer"}`}
          >
            <div className="flex items-center gap-3">
              <div
                className="clip-octagon flex h-12 w-12 shrink-0 items-center justify-center text-sm font-black text-white shadow"
                style={{ backgroundColor: blue.avatarColor }}
              >
                {getInitials(blue.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {t.bout.blueCorner} • {blue.countryCode}
                  </span>
                  {blue.isChampion && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-400">
                      <Crown className="h-2.5 w-2.5" /> C
                    </span>
                  )}
                  {!blue.isChampion && blue.ranking !== null && (
                    <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                      #{blue.ranking}
                    </span>
                  )}
                </div>
                <h3 className="truncate text-base font-black text-[var(--text-primary)]">
                  {blue.fullName}
                </h3>
                {blue.nickname && (
                  <p className="truncate text-xs italic text-[var(--text-secondary)]">
                    &ldquo;{blue.nickname}&rdquo;
                  </p>
                )}
              </div>
              {bout.winnerFighterId === blue.id && (
                <Trophy className="h-5 w-5 shrink-0 text-amber-500" />
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <div>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatRecord(blue)}
                </span>{" "}
                ({t.bout.record})
              </div>
              <div>{blue.stance}</div>
              <div>
                {t.bout.height}: {formatHeight(blue.heightCm)}
              </div>
              <div>
                {t.bout.reach}: {formatReach(blue.reachCm)}
              </div>
            </div>

            <div className="mt-2 flex items-center gap-1">
              <span className="mr-1 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                {t.bout.form}:
              </span>
              {blue.recentForm.split("").map((ch, i) => (
                <span
                  key={i}
                  className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-black text-white ${
                    ch === "W"
                      ? "bg-emerald-600"
                      : ch === "L"
                        ? "bg-red-600"
                        : "bg-slate-500"
                  }`}
                >
                  {ch}
                </span>
              ))}
            </div>
          </button>
        </div>

        {/* Community Consensus Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
            <span>
              {red.fullName} ({bout.consensus.redPct}%)
            </span>
            <span className="uppercase tracking-wider text-[10px]">
              {t.bout.consensus} ({bout.consensus.totalVotes})
            </span>
            <span>
              ({bout.consensus.bluePct}%) {blue.fullName}
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="bg-red-600 transition-all"
              style={{ width: `${bout.consensus.redPct}%` }}
            />
            <div
              className="bg-blue-600 transition-all"
              style={{ width: `${bout.consensus.bluePct}%` }}
            />
          </div>
        </div>

        {/* Official Result Banner (when COMPLETED / CANCELLED / NC / DRAW) */}
        {bout.status !== "SCHEDULED" && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {t.bout.officialResult}:{" "}
                </span>
                {bout.status === "COMPLETED" && bout.winnerFighterId ? (
                  <span className="font-bold text-[var(--text-primary)]">
                    {bout.winnerFighterId === red.id
                      ? red.fullName
                      : blue.fullName}{" "}
                    • {bout.resultMethod ? t.methods[bout.resultMethod] : ""}
                    {bout.resultRound ? ` • R${bout.resultRound}` : ""}
                    {bout.resultTime ? ` (${bout.resultTime})` : ""}
                  </span>
                ) : (
                  <span className="font-bold text-[var(--text-primary)]">
                    {t.statuses[bout.status]}
                  </span>
                )}
                {bout.resultNotes && (
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {bout.resultNotes}
                  </p>
                )}
              </div>

              {bout.myPick && (
                <div className="flex items-center gap-2">
                  {bout.myPick.isExactPick && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-black text-black">
                      <Sparkles className="h-3 w-3" />
                      {t.bout.exactHit}
                    </span>
                  )}
                  <span className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 font-black text-emerald-600 dark:text-emerald-400">
                    +{bout.myPick.pointsAwarded} PTS
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Interactive Pick Controls */}
        {canPick ? (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Method */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {t.bout.pickMethod}
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(["KO_TKO", "SUBMISSION", "DECISION"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMethod(m);
                        if (m === "DECISION") setRound(null);
                        else if (!round) setRound(1);
                      }}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                        method === m
                          ? "bg-red-600 text-white"
                          : "bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-red-500"
                      }`}
                    >
                      {t.methods[m]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Round */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {t.bout.pickRound}
                </label>
                {method === "DECISION" ? (
                  <div className="flex h-8 items-center rounded-lg border border-dashed border-[var(--border-subtle)] px-3 text-xs text-[var(--text-secondary)]">
                    {t.methods.DECISION} (N/A)
                  </div>
                ) : (
                  <div className="flex gap-1">
                    {roundsArray.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRound(r)}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-black transition ${
                          round === r
                            ? "bg-amber-500 text-black"
                            : "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        }`}
                      >
                        R{r}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Lock of the Night + Save */}
              <div className="flex flex-col justify-end gap-2 sm:flex-row sm:items-end">
                <button
                  type="button"
                  onClick={() => setIsLock((v) => !v)}
                  className={`flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    isLock
                      ? "border-amber-500 bg-amber-500/20 text-amber-600 dark:text-amber-400"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {isLock ? t.bout.lockActive : t.bout.lockOfNight}
                </button>
                <button
                  type="button"
                  disabled={!winnerId || saving}
                  onClick={handleSave}
                  data-testid={`save-pick-${bout.boutOrder}`}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-white shadow transition hover:bg-red-700 disabled:opacity-40"
                >
                  {saveMessage ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      {saveMessage}
                    </>
                  ) : saving ? (
                    t.bout.saving
                  ) : (
                    t.bout.savePick
                  )}
                </button>
              </div>
            </div>
            {error && (
              <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-red-500">
                <ShieldAlert className="h-3.5 w-3.5" /> {error}
              </p>
            )}
          </div>
        ) : !user && !isEventLocked && bout.status === "SCHEDULED" ? (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-secondary)]">
            <span>{t.bout.loginToPick}</span>
            <Link
              href="/auth"
              className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white hover:bg-red-700"
            >
              {t.nav.login}
            </Link>
          </div>
        ) : isEventLocked && bout.myPick ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Lock className="h-3.5 w-3.5 text-amber-500" />
            <span className="font-bold text-[var(--text-primary)]">
              {t.bout.yourPick}:
            </span>
            <span>
              {bout.myPick.predictedWinnerId === red.id
                ? red.fullName
                : blue.fullName}{" "}
              • {t.methods[bout.myPick.predictedMethod]}
              {bout.myPick.predictedRound
                ? ` • R${bout.myPick.predictedRound}`
                : ""}
            </span>
            {bout.myPick.isLockOfNight && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-400">
                LOCK x2
              </span>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}
