"use client";

import React, { useEffect, useState } from "react";
import { Trophy, Crown } from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface RankingItem {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  totalPoints: number;
  exactPicks: number;
  correctWinners: number;
  correctMethods: number;
  correctRounds: number;
  totalBoutsPicked: number;
  accuracyPct: number;
}

export default function RankingsPage() {
  const { t, user } = useApp();
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rankings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setRankings(data.rankings ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Trophy className="h-7 w-7 text-amber-500" />
            <h1 className="text-3xl font-black text-[var(--text-primary)]">
              {t.rankings.title}
            </h1>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t.rankings.subtitle}
          </p>
        </div>
        <img
          src="/images/championship-belt.jpg"
          alt="UFC Championship Belt"
          className="h-14 w-14 rounded-2xl border border-amber-500/40 object-cover shadow"
        />
      </div>

      <div className="mt-6 surface-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">{t.rankings.rank}</th>
                <th className="px-4 py-3">{t.rankings.player}</th>
                <th className="px-4 py-3 text-right">{t.rankings.points}</th>
                <th className="px-4 py-3 text-right">{t.rankings.exact}</th>
                <th className="px-4 py-3 text-right">{t.rankings.winners}</th>
                <th className="px-4 py-3 text-right">{t.rankings.methods}</th>
                <th className="px-4 py-3 text-right">{t.rankings.rounds}</th>
                <th className="px-4 py-3 text-right">{t.rankings.accuracy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-xs text-[var(--text-secondary)]"
                  >
                    Loading rankings...
                  </td>
                </tr>
              ) : (
                rankings.map((row) => {
                  const isMe = user?.id === row.userId;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isMe
                          ? "bg-red-600/10"
                          : "hover:bg-[var(--bg-elevated)]/40"
                      }
                    >
                      <td className="px-4 py-3.5 font-black">
                        {row.rank === 1 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs text-black">
                            <Crown className="h-3.5 w-3.5" /> 1
                          </span>
                        ) : (
                          <span className="text-[var(--text-secondary)]">
                            #{row.rank}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[var(--text-primary)]">
                          {row.displayName}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          @{row.username}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right text-base font-black text-red-600 dark:text-red-400">
                        {row.totalPoints}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-amber-600 dark:text-amber-400">
                        {row.exactPicks}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {row.correctWinners}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {row.correctMethods}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {row.correctRounds}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {row.accuracyPct}%
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-2.5 text-[11px] text-[var(--text-secondary)]">
          {t.rankings.tiebreaker}
        </div>
      </div>
    </div>
  );
}
