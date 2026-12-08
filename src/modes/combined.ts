/**
 * Combined XI: two rival clubs, one XI. For each position, the best players
 * who played for either club. Pure and seeded.
 */
import { clubInfo, fullPool, perDB, pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { FORMATIONS, positionPenalty, type Slot } from "@/engine/team";
import { gridClubs } from "./grid";
import { ratingOf } from "./best-xi";

export const COMBINED_SLOTS: Slot[] = FORMATIONS["4-3-3"];
export const COMBINED_CHOICES = 8;

/** Two big clubs from the same country (rivals, mostly). Respin `k` gives a new pair. */
export function combinedPair(seed: string, k: number): [string, string] {
  const rng = createRng(`${seed}:combined:${k}`);
  const clubs = gridClubs().slice(0, 24);
  for (let attempt = 0; attempt < 100; attempt++) {
    const a = rng.pick(clubs);
    const same = clubs.filter((c) => c !== a && clubInfo(c)?.country && clubInfo(c)?.country === clubInfo(a)?.country);
    if (same.length) return [a, rng.pick(same)];
  }
  const [a, b] = rng.sample(clubs, 2);
  return [a, b];
}

/** Players who could feature: famous first, then well-known club heroes. */
const candidatesPool = perDB(() => {
  const famous = new Set(pool().map((p) => p.id));
  return fullPool().filter((p) => famous.has(p.id) || p.fame >= 0.45);
});

export const playedFor = (p: Player, club: string) => p.club === club || p.career.some((s) => s.club === club);

/** The best options for a slot: played for either club, can play there, not already picked. */
export function slotChoices(a: string, b: string, slot: Slot, used: ReadonlySet<string>): Player[] {
  return candidatesPool()
    .filter((p) => !used.has(p.id) && (playedFor(p, a) || playedFor(p, b)) && positionPenalty(p.pos, p.alt, slot.pos) >= -1)
    .sort((x, y) => ratingOf(y) - ratingOf(x) || y.fame - x.fame)
    .slice(0, COMBINED_CHOICES);
}
