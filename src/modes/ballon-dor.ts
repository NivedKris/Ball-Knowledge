import { perDB, pool } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import type { SlotsConfig } from "@/engine/slots";

/**
 * Ballon d'Or challenges, in the format of the viral videos: 10 spins, 10 slots
 * with repeated multipliers, and the same winner can come up more than once.
 * Every spin is a Ballon d'Or winner, drawn with one "ticket" per award (Messi
 * is 8× as likely as a one-time winner); with equal odds the targets are hit
 * only 1–2% of the time.
 *
 * Hit rates are for a simple sensible strategy, kept honest by
 * tests/ballon-dor.test.ts.
 */
export type Difficulty = "easy" | "medium" | "hard" | "insane";

export type BallonDorVariant = {
  cfg: SlotsConfig<SamplePlayer>;
  difficulty: Difficulty;
  /** Rough share of runs a sensible player hits the target, for the intro screen. */
  hitRate: string;
};

const winners = perDB(() => pool().filter((p) => p.bdo > 0));

function variant(id: string, target: number, slots: number[], difficulty: Difficulty, hitRate: string): BallonDorVariant {
  const cfg = perDB<SlotsConfig<SamplePlayer>>(() => ({
    id,
    target,
    slots,
    repeats: true,
    pool: winners(),
    key: (p) => p.id,
    stat: (p) => p.bdo,
    weight: (p) => p.bdo,
  }));
  return {
    difficulty,
    hitRate,
    get cfg() {
      return cfg();
    },
  };
}

/** Add a variant here and in the catalogue; nothing else needs to change. */
export const BALLON_DOR_VARIANTS: Record<string, BallonDorVariant> = {
  "bdor-50": variant("bdor-50", 50, [1, 1, 1, 1, 1, 1, 2, 2, 2, 3], "easy", "about 2 in 5"),
  "bdor-100": variant("bdor-100", 100, [1, 1, 1, 2, 2, 2, 3, 4, 5, 5], "medium", "about 1 in 3"),
  "bdor-500": variant("bdor-500", 500, [5, 5, 5, 10, 10, 10, 10, 20, 20, 30], "hard", "about 1 in 4"),
  "bdor-1000": variant("bdor-1000", 1000, [5, 5, 5, 10, 10, 10, 20, 20, 30, 50], "insane", "about 1 in 100"),
};
