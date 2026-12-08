import { perDB, pool } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import type { SlotsConfig } from "@/engine/slots";
import type { Difficulty } from "./catalogue";

/**
 * Goals challenges, in the trend's format: every spin is an outfield player,
 * their career goals go into a slot (CAREER = ×1, DOUBLE = ×2 …).
 * Hit rates are for a sensible strategy (tests/goals.test.ts keeps them honest).
 */
export type GoalsVariant = { cfg: SlotsConfig<SamplePlayer>; difficulty: Difficulty; hitRate: string };

/** Outfield players with a verified career total. */
const scorers = perDB(() => pool().filter((p) => p.pos !== "GK" && p.goalsKnown));

const WORDS: Record<number, string> = { 1: "CAREER", 2: "DOUBLE", 3: "TRIPLE", 4: "QUAD" };
const label = (m: number) => WORDS[m] ?? `×${m}`;

function variant(id: string, target: number, slots: number[], weight: (p: SamplePlayer) => number, difficulty: Difficulty, hitRate: string): GoalsVariant {
  const cfg = perDB<SlotsConfig<SamplePlayer>>(() => ({ id, target, slots, repeats: true, label, pool: scorers(), key: (p) => p.id, stat: (p) => p.goals, weight }));
  return {
    difficulty,
    hitRate,
    get cfg() {
      return cfg();
    },
  };
}

export const GOALS_VARIANTS: Record<string, GoalsVariant> = {
  "goals-5k": variant("goals-5k", 5000, [1, 1, 1, 1, 2, 2, 2, 3, 3, 4], () => 1, "easy", "about 4 in 5"),
  "goals-10k": variant("goals-10k", 10000, [1, 1, 1, 2, 2, 2, 3, 3, 4, 5], (p) => Math.sqrt(p.goals), "medium", "about 2 in 5"),
  "goals-50k": variant("goals-50k", 50000, [1, 1, 1, 2, 3, 4, 5, 10, 20, 50], () => 1, "hard", "about 1 in 4"),
};
