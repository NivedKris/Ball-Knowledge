/**
 * 1v1 modes on one phone: 5-a-side Duel and Higher or Lower Duel. Pure and seeded.
 */
import type { SamplePlayer } from "@/data/players.sample";
import { createRng } from "@/engine/prng";
import { FIVE_A_SIDE, teamRating, type Placed, type Slot } from "@/engine/team";
import { rated } from "./xi";

export const DUEL_SLOTS: Slot[] = FIVE_A_SIDE;
/** Spins in a 5-a-side duel: five each, alternating, player 1 first. */
export const DUEL_SPINS = DUEL_SLOTS.length * 2;
export const DUEL_REROLLS = 1;

/** Whose turn spin `n` is: 0 = player 1, 1 = player 2. */
export const duelTurn = (n: number): 0 | 1 => (n % 2) as 0 | 1;

/** Spin `n` (reroll `k`). Nobody comes up twice in a duel. */
export function duelSpin(seed: string, n: number, k: number, used: ReadonlySet<string>): SamplePlayer {
  const rng = createRng(`${seed}:duel:${n}:${k}`);
  return rng.pick(rated().filter((p) => !used.has(p.id)));
}

export type DuelTeam = (SamplePlayer | null)[];

export function duelRating(team: DuelTeam): number {
  const placed: Placed[] = team.flatMap((p, i) => (p ? [{ player: p, slot: DUEL_SLOTS[i].pos }] : []));
  return teamRating(placed);
}

/** 0 or 1 for the winner, null for a draw. */
export function duelWinner(a: DuelTeam, b: DuelTeam): 0 | 1 | null {
  const ra = duelRating(a);
  const rb = duelRating(b);
  return ra === rb ? null : ra > rb ? 0 : 1;
}

// ── Higher or Lower Duel: a shootout. Rounds alternate; after each pair,
// if one player got theirs right and the other didn't, it's over.

export const HL_DUEL_MAX_ROUNDS = 30;

export type ShootoutState = { over: boolean; winner: 0 | 1 | null; scores: [number, number] };

/** `results[i]` is round i, taken by player i % 2. */
export function shootout(results: readonly boolean[]): ShootoutState {
  const scores: [number, number] = [0, 0];
  results.forEach((ok, i) => ok && scores[i % 2]++);
  for (let i = 0; i + 1 < results.length; i += 2) {
    if (results[i] !== results[i + 1]) return { over: true, winner: results[i] ? 0 : 1, scores };
  }
  if (results.length >= HL_DUEL_MAX_ROUNDS && results.length % 2 === 0) return { over: true, winner: null, scores };
  return { over: false, winner: null, scores };
}
