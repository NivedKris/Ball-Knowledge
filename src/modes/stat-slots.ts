import { perDB, pool } from "@/data/db";
import { trophiesOf, type SamplePlayer } from "@/data/players.sample";
import type { SlotsConfig } from "@/engine/slots";
import type { Difficulty } from "./catalogue";

/**
 * More spin-and-slot challenges on stats we already have: trophies, Champions
 * League titles, caps. Same trend format: 10 spins, slots ×1 ×1 ×1 ×2 ×2 ×2 ×3 ×4 ×5 ×5,
 * players can repeat, the number shows only after you slot him.
 * Hit rates are for a sensible strategy (tests/stat-slots.test.ts).
 */
export type StatSlotVariant = {
  cfg: SlotsConfig<SamplePlayer>;
  difficulty: Difficulty;
  hitRate: string;
  unit: [string, string];
  /** A stat this big gets the big-hit reveal. */
  bigStat: number;
};

const SLOTS = [1, 1, 1, 2, 2, 2, 3, 4, 5, 5];

function make(
  id: string,
  target: number,
  getPool: () => SamplePlayer[],
  stat: (p: SamplePlayer) => number,
  unit: [string, string],
  bigStat: number,
  difficulty: Difficulty,
  hitRate: string,
): [string, StatSlotVariant] {
  const cfg = perDB<SlotsConfig<SamplePlayer>>(() => ({ id, target, slots: SLOTS, repeats: true, pool: getPool(), key: (p) => p.id, stat, weight: () => 1 }));
  return [
    id,
    {
      difficulty,
      hitRate,
      unit,
      bigStat,
      get cfg() {
        return cfg();
      },
    },
  ];
}

/** Trophy counts are only trusted for hand-checked players. */
const checked = perDB(() => pool().filter((p) => p.trophiesKnown));
const uclWinners = perDB(() => checked().filter((p) => p.ucl > 0));
const capped = perDB(() => pool().filter((p) => p.caps > 0 && (p.trophiesKnown || p.fame >= 0.45)));
const T: [string, string] = ["TROPHY", "TROPHIES"];
const U: [string, string] = ["UCL", "UCLS"];
const C: [string, string] = ["CAP", "CAPS"];

export const STAT_SLOT_VARIANTS: Record<string, StatSlotVariant> = Object.fromEntries([
  make("trophies-200", 200, checked, trophiesOf, T, 12, "easy", "about 4 in 5"),
  make("trophies-250", 250, checked, trophiesOf, T, 12, "medium", "about 2 in 5"),
  make("trophies-300", 300, checked, trophiesOf, T, 12, "hard", "about 1 in 15"),
  make("ucl-50", 50, uclWinners, (p) => p.ucl, U, 3, "easy", "about 4 in 5"),
  make("ucl-70", 70, uclWinners, (p) => p.ucl, U, 3, "medium", "about 2 in 5"),
  make("ucl-85", 85, uclWinners, (p) => p.ucl, U, 3, "hard", "about 1 in 8"),
  make("caps-2500", 2500, capped, (p) => p.caps, C, 120, "easy", "about 9 in 10"),
  make("caps-3000", 3000, capped, (p) => p.caps, C, 120, "medium", "about 2 in 5"),
  make("caps-3300", 3300, capped, (p) => p.caps, C, 120, "hard", "about 1 in 7"),
]);
