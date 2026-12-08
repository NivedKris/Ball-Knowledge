"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dailyNumber, msUntilNextDaily, utcDateKey } from "@/engine/seed";
import { MODES_BY_ID, dailyMode, displayTitle } from "@/modes/catalogue";
import { dailyKey, useProgress } from "@/lib/progress";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function hms(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** The one big thing on the home screen: today's challenge. */
export function TodayCard() {
  const now = useNow(1000);
  const today = utcDateKey(now);
  const modeId = dailyMode(today);
  const mode = MODES_BY_ID[modeId];
  const record = useProgress((s) => s.dailies[dailyKey(today, modeId)]);
  const title = mode.variantLabel ? mode.title : displayTitle(modeId);

  return (
    <Link
      href={`/play/${modeId}?daily=1`}
      onPointerDown={() => {
        sfx.unlock();
        sfx.tap();
        haptics.tap();
      }}
      className="group relative flex flex-col gap-5 border-2 border-gold bg-surface p-5 transition-transform active:translate-y-px lg:p-8"
    >
      <span className="flex items-center justify-between text-[11px] tracking-[0.14em]">
        <span className="text-gold">TODAY · #{String(dailyNumber(today)).padStart(3, "0")}</span>
        <span className="font-display text-[18px] text-ink-dim tabular">{hms(msUntilNextDaily(now))}</span>
      </span>
      <span className="flex flex-col gap-2">
        <span className="font-pixel text-[20px] leading-[1.45] uppercase lg:text-[30px]">{title}</span>
        <span className="text-sm text-ink-dim lg:text-base">{mode.tagline}</span>
      </span>
      {record ? (
        <span className="flex items-end justify-between">
          <span className="font-display text-[56px] leading-none tabular">
            <span className={record.result.win ? "text-gold" : "text-ink"}>{record.result.score}</span>
            <span className="text-[24px] text-ink-dim">{record.result.suffix}</span>
          </span>
          <span className="text-xs font-bold tracking-[0.14em] text-pitch">✓ PLAYED · SEE RESULT</span>
        </span>
      ) : (
        <span className="flex min-h-14 items-center justify-center bg-gold text-base font-bold tracking-[0.14em] text-on-accent group-hover:brightness-110">
          ▶ PLAY TODAY&apos;S
        </span>
      )}
    </Link>
  );
}

export function TodayCardSkeleton() {
  return <div className="min-h-[236px] border-2 border-gold/40 bg-surface lg:min-h-[280px]" />;
}
