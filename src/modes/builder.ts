import { pool } from "@/data/db";
import type { Attrs, SamplePlayer } from "@/data/players.sample";
import { createRng } from "@/engine/prng";

/** Beat the GOAT and Blind Rank. Pure and seeded. */
export const ATTRS: { key: keyof Attrs; label: string }[] = [
  { key: "pac", label: "PAC" },
  { key: "sho", label: "SHO" },
  { key: "pas", label: "PAS" },
  { key: "dri", label: "DRI" },
  { key: "def", label: "DEF" },
  { key: "phy", label: "PHY" },
];

export const attrTotal = (a: Attrs) => a.pac + a.sho + a.pas + a.dri + a.def + a.phy;

/** The GOAT to beat and the six players you take one stat from each. */
export function goatSetup(seed: string): { goat: SamplePlayer; donors: SamplePlayer[] } {
  const rng = createRng(`${seed}:goat`);
  const outfield = pool().filter((p) => p.pos !== "GK" && p.rating > 0 && (p.fame >= 0.45 || p.rating >= 82));
  const goat = rng.pick(outfield.filter((p) => p.rating >= 92));
  const donors = rng.sample(outfield.filter((p) => p.id !== goat.id), 6);
  return { goat, donors };
}

/** Ten players to rank, all reasonably famous, with distinct ratings where possible. */
export function rankSetup(seed: string): SamplePlayer[] {
  const rng = createRng(`${seed}:rank`);
  return rng.sample(pool().filter((p) => p.fame >= 0.55 && p.rating > 0), 10);
}

/** The consensus order: BK rating, then fame to break ties. */
export function trueRanks(players: SamplePlayer[]): Map<string, number> {
  const sorted = [...players].sort((a, b) => b.rating - a.rating || b.fame - a.fame);
  return new Map(sorted.map((p, i) => [p.id, i + 1]));
}

/** 10 points per player, minus 3 per place you're off. Perfect = 100. */
export function rankPoints(yours: number, truth: number): number {
  return Math.max(0, 10 - 3 * Math.abs(yours - truth));
}
