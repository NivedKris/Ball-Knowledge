/**
 * World's Best XI: every round spins a club, country, trophy or teammate.
 * Name the best player who fits and place him. Pure and seeded.
 */
import type { Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { FORMATIONS, teamRating, type Placed } from "@/engine/team";
import { gridClubs, gridMates, gridNations, type Crit } from "./grid";

export const BEST_XI_SLOTS = FORMATIONS["4-3-3"];
export const BEST_XI_RESPINS = 2;

/** The criterion for round `round`, respin `k`. Mostly clubs, some countries, a few trophies and teammates. */
export type XiSpin = "club" | "nation" | "era" | "letter";
const ERAS = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
/** Letters with enough famous surnames to be fair. */
export const XI_LETTERS = "ABCDGHKLMNPRSTVZ".split("");

export function bestXiCrit(seed: string, round: number, k: number, only?: XiSpin): Crit {
  const rng = createRng(`${seed}:bestxi:${round}:${k}${only ? `:${only}` : ""}`);
  if (only === "club") return { kind: "club", id: rng.pick(gridClubs().slice(0, 30)) };
  if (only === "nation") return { kind: "nation", code: rng.pick(gridNations().slice(0, 16)) };
  if (only === "era") return { kind: "era", decade: rng.pick(ERAS) };
  if (only === "letter") return { kind: "letter", letter: rng.pick(XI_LETTERS) };
  const r = rng.next();
  if (r < 0.55) return { kind: "club", id: rng.pick(gridClubs()) };
  if (r < 0.8) return { kind: "nation", code: rng.pick(gridNations()) };
  if (r < 0.9) return { kind: "award", award: rng.pick(["bdo", "ucl", "wc"] as const) };
  return { kind: "mate", id: rng.pick(gridMates()) };
}

/** Rating used for scoring: the dataset's, or a fame-based guess for players without one. */
export const ratingOf = (p: Player): number => (p.rating > 0 ? p.rating : Math.round(50 + p.fame * 25));

export function bestXiRating(team: readonly (Player | null)[]): number {
  const placed: Placed[] = team.flatMap((p, i) => (p ? [{ player: { ...p, rating: ratingOf(p) }, slot: BEST_XI_SLOTS[i].pos }] : []));
  return teamRating(placed);
}

/** Retired: no open-ended club spell, and not a current EA-rated player. */
export const isRetired = (p: Player) => p.ratingSource !== "ea" && p.career.length > 0 && p.career.every((s) => s.to !== null);

export const ballonDors = (team: readonly (Player | null)[]) => team.reduce((s, p) => s + (p?.bdo ?? 0), 0);
