"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Prediction } from "@/modes/live";

/** Your score predictions, by fixture id. Local only, like everything else. */
export type StoredPrediction = Prediction & { date: string; home_name: string; away_name: string };

type Store = {
  picks: Record<string, StoredPrediction>;
  set: (fixture: number, p: StoredPrediction) => void;
};

export const usePredictions = create<Store>()(
  persist(
    (set) => ({
      picks: {},
      set: (fixture, p) => set((s) => ({ picks: { ...s.picks, [fixture]: p } })),
    }),
    { name: "bk-predictions", version: 1, storage: createJSONStorage(() => localStorage), partialize: ({ picks }) => ({ picks }) },
  ),
);
