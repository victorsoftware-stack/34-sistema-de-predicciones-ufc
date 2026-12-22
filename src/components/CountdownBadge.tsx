"use client";

import React, { useEffect, useState } from "react";
import { Clock, Lock, CheckCircle2, Radio } from "lucide-react";
import { useApp } from "./AppProvider";

interface CountdownBadgeProps {
  locksAt: string;
  status: "UPCOMING" | "LOCKED" | "LIVE" | "COMPLETED";
  isLocked: boolean;
}

export function CountdownBadge({
  locksAt,
  status,
  isLocked,
}: CountdownBadgeProps) {
  const { t } = useApp();
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, new Date(locksAt).getTime() - Date.now())
  );

  useEffect(() => {
    if (isLocked || status !== "UPCOMING") return;
    const interval = setInterval(() => {
      setRemainingMs(Math.max(0, new Date(locksAt).getTime() - Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, [locksAt, isLocked, status]);

  if (status === "COMPLETED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {t.countdown.completed}
      </span>
    );
  }

  if (status === "LIVE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-600 px-3 py-1 text-xs font-black tracking-wider text-white animate-pulse">
        <Radio className="h-3.5 w-3.5" />
        {t.countdown.live}
      </span>
    );
  }

  if (isLocked || remainingMs <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
        <Lock className="h-3.5 w-3.5" />
        {t.countdown.locked}
      </span>
    );
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-600/15 px-3 py-1 font-mono text-xs font-bold text-red-600 dark:text-red-400">
      <Clock className="h-3.5 w-3.5" />
      <span>{t.countdown.locksIn}:</span>
      <span className="font-black">
        {days}
        {t.countdown.days} {String(hours).padStart(2, "0")}
        {t.countdown.hours} {String(minutes).padStart(2, "0")}
        {t.countdown.minutes} {String(seconds).padStart(2, "0")}
        {t.countdown.seconds}
      </span>
    </span>
  );
}
