"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield, RefreshCw, CheckCircle2, History } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { BoutDto } from "@/components/BoutCard";

interface AdminEvent {
  id: string;
  slug: string;
  name: string;
  status: string;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorUsername: string | null;
  createdAt: string;
}

export default function AdminPage() {
  const { t, user } = useApp();
  const [eventsList, setEventsList] = useState<AdminEvent[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [bouts, setBouts] = useState<BoutDto[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [evRes, logRes] = await Promise.all([
      fetch("/api/events", { cache: "no-store" }),
      fetch("/api/admin/events", { cache: "no-store" }),
    ]);
    if (evRes.ok) {
      const evData = await evRes.json();
      const list: AdminEvent[] = evData.events ?? [];
      setEventsList(list);
      if (!selectedSlug && list[0]) {
        setSelectedSlug(list[0].slug);
        setSelectedEventId(list[0].id);
      }
    }
    if (logRes.ok) {
      const logData = await logRes.json();
      setLogs(logData.auditLogs ?? []);
    }
  }, [selectedSlug]);

  const loadBouts = useCallback(async (slug: string) => {
    if (!slug) return;
    const res = await fetch(`/api/events/${slug}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSelectedEventId(data.event.id);
      setBouts(data.bouts ?? []);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      loadAll();
    }
  }, [user, loadAll]);

  useEffect(() => {
    if (selectedSlug && user?.role === "ADMIN") {
      loadBouts(selectedSlug);
    }
  }, [selectedSlug, user, loadBouts]);

  async function saveResult(
    boutId: string,
    payload: {
      status: string;
      winnerFighterId: string | null;
      resultMethod: string | null;
      resultRound: number | null;
    }
  ) {
    setToast(null);
    const res = await fetch(`/api/admin/bouts/${boutId}/result`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setToast("Result saved & event scores atomically recalculated!");
      await loadBouts(selectedSlug);
      await loadAll();
    } else {
      const err = await res.json();
      setToast(`Error: ${err.error}`);
    }
  }

  async function forceRecalculate() {
    if (!selectedEventId) return;
    const res = await fetch(
      `/api/admin/events/${selectedEventId}/recalculate`,
      { method: "POST" }
    );
    if (res.ok) {
      setToast("Idempotent recalculation completed!");
      await loadAll();
    }
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-card rounded-3xl p-8">
          <Shield className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 text-xl font-black">{t.admin.accessDenied}</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Shield className="h-7 w-7 text-amber-500" />
          <div>
            <h1 className="text-3xl font-black">{t.admin.title}</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {t.admin.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={forceRecalculate}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-black hover:bg-amber-400"
        >
          <RefreshCw className="h-4 w-4" />
          {t.admin.recalculateBtn}
        </button>
      </div>

      {toast && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {/* Event Selector */}
      <div className="mt-6 flex flex-wrap gap-2">
        {eventsList.map((ev) => (
          <button
            key={ev.id}
            type="button"
            onClick={() => setSelectedSlug(ev.slug)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              selectedSlug === ev.slug
                ? "bg-red-600 text-white"
                : "surface-card text-[var(--text-primary)]"
            }`}
          >
            {ev.name} ({ev.status})
          </button>
        ))}
      </div>

      {/* Bouts Result Manager */}
      <div className="mt-6 space-y-3">
        {bouts.map((b) => (
          <AdminBoutRow key={b.id} bout={b} onSave={saveResult} />
        ))}
      </div>

      {/* Audit Log */}
      <div className="mt-10 surface-card rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-base font-black">
          <History className="h-4 w-4 text-red-500" />
          {t.admin.auditLog}
        </h2>
        <div className="mt-3 space-y-2 text-xs">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)]/60 px-3 py-2"
            >
              <div>
                <span className="font-black text-red-500">{log.action}</span>{" "}
                <span className="text-[var(--text-secondary)]">
                  ({log.entityType}) by @{log.actorUsername ?? "system"}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdminBoutRow({
  bout,
  onSave,
}: {
  bout: BoutDto;
  onSave: (
    boutId: string,
    payload: {
      status: string;
      winnerFighterId: string | null;
      resultMethod: string | null;
      resultRound: number | null;
    }
  ) => Promise<void>;
}) {
  const { t } = useApp();
  const [status, setStatus] = useState<string>(bout.status);
  const [winnerId, setWinnerId] = useState<string>(
    bout.winnerFighterId ?? bout.redFighter?.id ?? ""
  );
  const [method, setMethod] = useState<string>(bout.resultMethod ?? "KO_TKO");
  const [round, setRound] = useState<number>(bout.resultRound ?? 1);

  if (!bout.redFighter || !bout.blueFighter) return null;

  return (
    <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <span className="text-[10px] font-black uppercase text-red-500">
          {t.segments[bout.segment]} • {bout.scheduledRounds}R
        </span>
        <p className="text-sm font-black">
          {bout.redFighter.fullName} vs. {bout.blueFighter.fullName}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-bold"
        >
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="NO_CONTEST">NO_CONTEST</option>
          <option value="DRAW">DRAW</option>
        </select>

        {status === "COMPLETED" && (
          <>
            <select
              value={winnerId}
              onChange={(e) => setWinnerId(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-bold"
            >
              <option value={bout.redFighter.id}>
                {bout.redFighter.fullName}
              </option>
              <option value={bout.blueFighter.id}>
                {bout.blueFighter.fullName}
              </option>
            </select>

            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-bold"
            >
              <option value="KO_TKO">KO / TKO</option>
              <option value="SUBMISSION">SUBMISSION</option>
              <option value="DECISION">DECISION</option>
              <option value="DQ">DQ</option>
            </select>

            {method !== "DECISION" && (
              <select
                value={round}
                onChange={(e) => setRound(Number(e.target.value))}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-bold"
              >
                {Array.from({ length: bout.scheduledRounds }, (_, i) => i + 1).map(
                  (r) => (
                    <option key={r} value={r}>
                      R{r}
                    </option>
                  )
                )}
              </select>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() =>
            onSave(bout.id, {
              status,
              winnerFighterId: status === "COMPLETED" ? winnerId : null,
              resultMethod: status === "COMPLETED" ? method : null,
              resultRound:
                status === "COMPLETED"
                  ? method === "DECISION"
                    ? bout.scheduledRounds
                    : round
                  : null,
            })
          }
          className="rounded-lg bg-red-600 px-3 py-1.5 font-black text-white hover:bg-red-700"
        >
          {t.admin.updateResult}
        </button>
      </div>
    </div>
  );
}
