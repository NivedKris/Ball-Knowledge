import { pool as allPool, type Player } from "@/data/db";
import { trophiesOf } from "@/data/players.sample";
import { createRng } from "@/engine/prng";

/** Higher or Lower: two players, one stat, tap the one with more. Pure and seeded. */
export type HLStat = { id: string; question: string; unit: string; value: (p: Player) => number; pool: (p: Player) => boolean };

export const HL_STATS: HLStat[] = [
  { id: "goals", question: "MORE CAREER GOALS?", unit: "GOALS", value: (p) => p.goals, pool: (p) => p.pos !== "GK" && p.goalsKnown },
  { id: "caps", question: "MORE INTERNATIONAL CAPS?", unit: "CAPS", value: (p) => p.caps, pool: (p) => p.caps > 0 && p.fame >= 0.35 },
  { id: "trophies", question: "MORE BIG TROPHIES?", unit: "TROPHIES", value: trophiesOf, pool: (p) => p.trophiesKnown },
  { id: "height", question: "TALLER?", unit: "CM", value: (p) => p.height, pool: (p) => p.height > 150 && p.fame >= 0.35 },
  { id: "bdo", question: "MORE BALLON D'ORS?", unit: "BALLON D'ORS", value: (p) => p.bdo, pool: (p) => p.bdo > 0 },
  { id: "ucl", question: "MORE CHAMPIONS LEAGUES?", unit: "UCLS", value: (p) => p.ucl, pool: (p) => p.ucl > 0 && p.trophiesKnown },
];

export type HLRound = { stat: HLStat; a: Player; b: Player };

/** Round n of a run. Later rounds pick closer values, so it gets harder. */
export function hlRound(seed: string, n: number): HLRound {
  const rng = createRng(`${seed}:hl:${n}`);
  for (let attempt = 0; attempt < 50; attempt++) {
    const stat = rng.pick(HL_STATS);
    const pool = allPool().filter(stat.pool);
    const [a, b] = rng.sample(pool, 2);
    const va = stat.value(a);
    const vb = stat.value(b);
    if (va === vb) continue;
    // Closeness: ratio of smaller to bigger. Early rounds want clear gaps.
    const ratio = Math.min(va, vb) / Math.max(va, vb);
    const maxRatio = Math.min(0.97, 0.55 + n * 0.03);
    if (stat.id !== "height" && ratio > maxRatio) continue;
    return { stat, a, b };
  }
  // Fallback: anything with different values.
  const stat = HL_STATS[0];
  const pool = allPool().filter(stat.pool);
  let [a, b] = rng.sample(pool, 2);
  while (stat.value(a) === stat.value(b)) [a, b] = rng.sample(pool, 2);
  return { stat, a, b };
}

export function hlWinner(r: HLRound): "a" | "b" {
  return r.stat.value(r.a) > r.stat.value(r.b) ? "a" : "b";
}
