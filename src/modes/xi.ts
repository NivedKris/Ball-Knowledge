/**
 * Team-building modes (Chaos XI, Blind Draft, Keep or Ditch, Worst XI, Tallest XI).
 * Pure and seeded; ratings come from engine/team.
 */
import { pool } from "@/data/db";
import type { Position, SamplePlayer } from "@/data/players.sample";
import { createRng } from "@/engine/prng";
import { FORMATIONS, teamRating, type Placed, type Slot } from "@/engine/team";

export const FORMATION_NAMES = Object.keys(FORMATIONS);

/** Players people will recognise: famous on Wikipedia, or a top current EA rating. */
export const rated = () => pool().filter((p) => p.rating > 0 && (p.fame >= 0.45 || (p.ratingSource === "ea" && p.rating >= 82)));

export function formationFor(seed: string, mode: string): { name: string; slots: Slot[] } {
  const name = createRng(`${seed}:${mode}:formation`).pick(FORMATION_NAMES);
  return { name, slots: FORMATIONS[name] };
}

/** A random player not already used, for slot `i`, reroll `k` (Chaos XI). */
export function chaosPick(seed: string, i: number, k: number, used: ReadonlySet<string>): SamplePlayer {
  const rng = createRng(`${seed}:chaos:${i}:${k}`);
  return rng.pick(rated().filter((p) => !used.has(p.id)));
}

/** The 11 players of a blind draft, in arrival order. A keeper is guaranteed. */
export function draftQueue(seed: string, mode: string): SamplePlayer[] {
  const rng = createRng(`${seed}:${mode}:queue`);
  const keepers = rated().filter((p) => p.pos === "GK");
  const gk = rng.pick(keepers);
  const rest = rng.sample(rated().filter((p) => p.id !== gk.id), 10);
  const queue = [...rest];
  queue.splice(rng.int(0, 10), 0, gk);
  return queue;
}

const fits = (p: SamplePlayer, pos: Position) => p.pos === pos || p.alt.includes(pos);

/** Two candidates per slot, both able to play it (Keep or Ditch). Nobody appears twice. */
export function keepPairs(seed: string, slots: Slot[]): [SamplePlayer, SamplePlayer][] {
  const rng = createRng(`${seed}:keep:pairs`);
  const used = new Set<string>();
  return slots.map((slot) => {
    let pool = rated().filter((p) => !used.has(p.id) && fits(p, slot.pos));
    if (pool.length < 2) pool = rated().filter((p) => !used.has(p.id));
    const [a, b] = rng.sample(pool, 2);
    used.add(a.id);
    used.add(b.id);
    return [a, b];
  });
}

/** Eleven random pairs, anyone (Tallest XI). */
export function anyPairs(seed: string, mode: string, n = 11): [SamplePlayer, SamplePlayer][] {
  const rng = createRng(`${seed}:${mode}:pairs`);
  const picks = rng.sample(rated(), n * 2);
  return Array.from({ length: n }, (_, i) => [picks[i * 2], picks[i * 2 + 1]]);
}

export function rate(team: (SamplePlayer | null)[], slots: Slot[]): number {
  const placed: Placed[] = team.flatMap((p, i) => (p ? [{ player: p, slot: slots[i].pos }] : []));
  return teamRating(placed);
}

export function ratingHeadline(r: number): string {
  if (r >= 91) return "GALACTICOS";
  if (r >= 87) return "CHAMPIONS";
  if (r >= 83) return "TOP FOUR";
  if (r >= 78) return "MID TABLE";
  if (r >= 70) return "RELEGATION";
  return "PUB LEAGUE";
}
