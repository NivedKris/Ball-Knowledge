"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RunResult } from "@/modes/types";

/** Local-only progress: finished runs, bests and streaks. Nothing leaves the device. */

export type RunRecord = {
  modeId: string;
  seed: string;
  /** UTC date key when this was a daily run, else null. */
  daily: string | null;
  finishedAt: number;
  result: RunResult;
};

type ProgressStore = {
  dailies: Record<string, RunRecord>; // `${date}:${modeId}`
  history: RunRecord[]; // newest first, capped
  best: Record<string, number>;
  finishRun: (run: RunRecord) => void;
  reset: () => void;
};

export const dailyKey = (date: string, modeId: string) => `${date}:${modeId}`;

const HISTORY_CAP = 200;

export const useProgress = create<ProgressStore>()(
  persist(
    (set) => ({
      dailies: {},
      history: [],
      best: {},
      finishRun: (run) =>
        set((s) => {
          const key = run.daily ? dailyKey(run.daily, run.modeId) : null;
          const dailies = key && !s.dailies[key] ? { ...s.dailies, [key]: run } : s.dailies;
          const prev = s.best[run.modeId];
          const best = prev === undefined || run.result.score > prev ? { ...s.best, [run.modeId]: run.result.score } : s.best;
          return { dailies, best, history: [run, ...s.history].slice(0, HISTORY_CAP) };
        }),
      reset: () => set({ dailies: {}, history: [], best: {} }),
    }),
    {
      name: "bk-progress",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // v1 stored replay actions for one mode; start fresh rather than guess.
      migrate: () => ({ dailies: {}, history: [], best: {} }),
      partialize: ({ dailies, history, best }) => ({ dailies, history, best }),
    },
  ),
);

/** Consecutive UTC days with at least one daily finished, ending today (or yesterday, if today isn't played yet). */
export function currentStreak(dailies: Record<string, RunRecord>, today: string): number {
  const days = new Set(Object.values(dailies).map((r) => r.daily));
  const DAY = 86_400_000;
  let cursor = Date.parse(today);
  if (!days.has(today)) cursor -= DAY;
  let streak = 0;
  while (days.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}
