"use client";

import Link from "next/link";
import { useState } from "react";
import { utcDateKey } from "@/engine/seed";
import { MODES_BY_ID } from "@/modes/catalogue";
import { currentStreak, useProgress } from "@/lib/progress";
import { BoxTitle, Frame, Leader } from "./Box";
import { Sprite } from "./Pixel";

const WEEKS = 12;

export function StatsPanel() {
  const { dailies, history, best } = useProgress();
  const [today] = useState(() => utcDateKey(Date.now()));
  const streak = currentStreak(dailies, today);
  const daysPlayed = new Set(Object.values(dailies).map((r) => r.daily));
  const wins = history.filter((r) => r.result.win).length;

  // ASCII heatmap: last 12 weeks, columns = weeks, rows = Mon..Sun.
  const DAY = 86_400_000;
  const todayMs = Date.parse(today);
  const dow = (new Date(todayMs).getUTCDay() + 6) % 7; // Monday = 0
  const start = todayMs - (WEEKS - 1) * 7 * DAY - dow * DAY;
  const countFor = (key: string) => Object.values(dailies).filter((r) => r.daily === key).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "STREAK", value: streak, sprite: "flame" as const },
          { label: "PLAYED", value: history.length, sprite: "ball" as const },
          { label: "WINS", value: wins, sprite: "trophy" as const },
        ].map((s) => (
          <Frame key={s.label} as="div" className="flex flex-col items-center gap-1 py-3">
            <Sprite name={s.sprite} scale={1.5} />
            <span className="font-display text-[40px] leading-none tabular">{s.value}</span>
            <span className="text-[11px] tracking-[0.14em] text-ink-dim">{s.label}</span>
          </Frame>
        ))}
      </div>

      <section className="flex flex-col gap-2" aria-label="Daily calendar">
        <BoxTitle right={`${daysPlayed.size} DAYS`}>CALENDAR</BoxTitle>
        <Frame as="div" className="overflow-x-auto px-3 py-3">
          <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns: `repeat(${WEEKS}, 1fr)` }}>
            {Array.from({ length: WEEKS * 7 }, (_, i) => {
              const ms = start + i * DAY;
              const key = new Date(ms).toISOString().slice(0, 10);
              const future = ms > todayMs;
              const n = countFor(key);
              return (
                <span
                  key={key}
                  title={`${key}: ${n} played`}
                  className={`aspect-square min-w-4 font-display text-[14px] leading-none ${
                    future ? "opacity-0" : n >= 2 ? "bg-pitch" : n === 1 ? "bg-pitch/50" : "bg-line/60"
                  } ${key === today ? "outline outline-1 outline-ink" : ""}`}
                />
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-ink-dim">
            less <span className="size-3 bg-line/60" /> <span className="size-3 bg-pitch/50" /> <span className="size-3 bg-pitch" /> more
          </div>
        </Frame>
      </section>

      <section className="flex flex-col gap-2" aria-label="Best scores">
        <BoxTitle>BEST SCORES</BoxTitle>
        <Frame as="div" className="flex flex-col gap-1 px-3 py-3 text-sm">
          {Object.keys(best).length === 0 ? (
            <p className="text-ink-dim">
              Nothing yet.{" "}
              <Link href="/modes" className="text-pitch underline underline-offset-4">
                Play something
              </Link>
              .
            </p>
          ) : (
            Object.entries(best).map(([id, score]) => (
              <Leader
                key={id}
                label={<span className="font-bold uppercase">{MODES_BY_ID[id]?.title ?? id}</span>}
                value={<span className="font-display text-[22px] leading-none text-gold tabular">{score}</span>}
              />
            ))
          )}
        </Frame>
      </section>
    </div>
  );
}
