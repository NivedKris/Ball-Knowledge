/**
 * Penalty Shootout, Pack Opening, Goals to 2000, Knockout Bracket, Tier List,
 * Start/Bench/Sell. Pure and seeded.
 */
import { fullPool, pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { gridClubs } from "./grid";
import { ratingOf } from "./best-xi";
import { playedFor } from "./combined";

// ── Penalty Shootout

export type Dir = "L" | "C" | "R";
export const DIRS: Dir[] = ["L", "C", "R"];
export const PEN_KICKS = 5;

/** Three takers to choose from for your kick `i` (famous outfield players, good finishers). */
export function takerOptions(seed: string, i: number, used: ReadonlySet<string>): Player[] {
  const rng = createRng(`${seed}:takers:${i}`);
  const shooters = pool().filter((p) => p.pos !== "GK" && !used.has(p.id) && p.attrs.sho >= 70);
  return rng.sample(shooters, 3);
}

export function keeperOptions(seed: string): Player[] {
  return createRng(`${seed}:keepers`).sample(pool().filter((p) => p.pos === "GK"), 3);
}

/** The opponent: a big club, its five best finishers and its best keeper (from everyone who played there). */
export function opponent(seed: string): { club: string; takers: Player[]; keeper: Player } {
  const rng = createRng(`${seed}:opp`);
  for (let attempt = 0; attempt < 50; attempt++) {
    const club = rng.pick(gridClubs().slice(0, 20));
    const squad = fullPool().filter((p) => playedFor(p, club) && p.fame >= 0.4);
    const takers = squad.filter((p) => p.pos !== "GK").sort((a, b) => b.attrs.sho - a.attrs.sho).slice(0, PEN_KICKS);
    const keeper = squad.filter((p) => p.pos === "GK").sort((a, b) => ratingOf(b) - ratingOf(a))[0];
    if (takers.length === PEN_KICKS && keeper) return { club, takers, keeper };
  }
  throw new Error("no opponent");
}

/**
 * One kick. The keeper's dive is drawn from the seed (shooters can't game it).
 * Same side as the shot: the keeper saves most of them; the better the keeper
 * and the worse the finisher, the more. Different side: goal, unless it's
 * skied (worse finishers miss more).
 */
export function kick(seed: string, n: number, shotDir: Dir, shooter: Player, keeper: Player, keeperDir?: Dir): { goal: boolean; dive: Dir; missed: boolean } {
  const rng = createRng(`${seed}:kick:${n}`);
  const dive = keeperDir ?? rng.pick(DIRS);
  const sho = shooter.attrs.sho || 70;
  const gk = ratingOf(keeper);
  const roll = rng.next();
  const missChance = Math.max(0.02, (92 - sho) / 250);
  if (roll < missChance) return { goal: false, dive, missed: true };
  if (dive !== shotDir) return { goal: true, dive, missed: false };
  const save = Math.min(0.85, Math.max(0.4, 0.55 + (gk - sho) / 60));
  return { goal: rng.next() > save, dive, missed: false };
}

/** Their shot direction for kick n (seeded). */
export const theirShot = (seed: string, n: number): Dir => createRng(`${seed}:their:${n}`).pick(DIRS);

/** Shootout state from kicks so far: [yours, theirs] alternating, you first. */
export function shootoutScore(kicks: boolean[]): { you: number; them: number; over: boolean; won: boolean | null } {
  const you = kicks.filter((k, i) => i % 2 === 0 && k).length;
  const them = kicks.filter((k, i) => i % 2 === 1 && k).length;
  const yourTaken = Math.ceil(kicks.length / 2);
  const theirTaken = Math.floor(kicks.length / 2);
  if (kicks.length <= PEN_KICKS * 2) {
    const yourLeft = PEN_KICKS - yourTaken;
    const theirLeft = PEN_KICKS - theirTaken;
    if (you > them + theirLeft) return { you, them, over: true, won: true };
    if (them > you + yourLeft) return { you, them, over: true, won: false };
    if (kicks.length < PEN_KICKS * 2) return { you, them, over: false, won: null };
  }
  // Sudden death: after each pair.
  if (kicks.length % 2 === 0 && you !== them) return { you, them, over: true, won: you > them };
  return { you, them, over: kicks.length >= 30, won: kicks.length >= 30 ? null : null };
}

// ── Pack Opening

export type Rarity = "bronze" | "silver" | "gold" | "rare" | "icon";
export const PACKS = 11;

export function rarityOf(rating: number, legend: boolean): Rarity {
  if (legend) return "icon";
  return rating >= 85 ? "rare" : rating >= 75 ? "gold" : rating >= 65 ? "silver" : "bronze";
}

/** Today's players (EA-rated) by band, plus legends for the icon slot. */
const packPools = () => {
  const ea = fullPool().filter((p) => p.ratingSource === "ea" && p.rating > 0);
  const legends = pool().filter((p) => p.ratingSource === "curated" && p.rating >= 88 && p.born < 1985);
  return {
    low: ea.filter((p) => p.rating < 75),
    gold: ea.filter((p) => p.rating >= 75 && p.rating < 82),
    high: ea.filter((p) => p.rating >= 82 && p.rating < 86),
    rare: ea.filter((p) => p.rating >= 86),
    legends,
  };
};

/** Pull n: mostly golds, sometimes a big one, rarely an icon. */
export function pull(seed: string, n: number, used: ReadonlySet<string>): { player: Player; rarity: Rarity } {
  const rng = createRng(`${seed}:pack:${n}`);
  const p = packPools();
  const r = rng.next();
  const band = r < 0.02 ? p.legends : r < 0.1 ? p.rare : r < 0.35 ? p.high : r < 0.85 ? p.gold : p.low;
  const options = band.filter((x) => !used.has(x.id));
  const player = rng.pick(options.length ? options : p.gold);
  return { player, rarity: rarityOf(player.rating, band === p.legends) };
}

// ── Goals to 2000

export const GOALS_TARGET = 2000;
export const GOALS_MAX_PICKS = 10;

/** Three verified goalscorers to choose from on pick n. */
export function goalOptions(seed: string, n: number, used: ReadonlySet<string>): Player[] {
  const rng = createRng(`${seed}:g2k:${n}`);
  return rng.sample(fullPool().filter((p) => p.goalsKnown && p.goals > 0 && !used.has(p.id) && p.pos !== "GK"), 3);
}

// ── Knockout Bracket

/** 16 legends, seeded into a bracket. */
export function bracketField(seed: string): Player[] {
  const rng = createRng(`${seed}:bracket`);
  const legends = [...pool()].sort((a, b) => b.fame - a.fame).slice(0, 80);
  return rng.sample(legends, 16);
}

// ── Tier List

export const TIERS = ["S", "A", "B", "C", "D"] as const;
export type Tier = (typeof TIERS)[number];

export function tierPlayers(seed: string): Player[] {
  return createRng(`${seed}:tier`).sample(pool().filter((p) => p.rating > 0), 10);
}

/** BK's tier for a rating. */
export function bkTier(rating: number): Tier {
  return rating >= 92 ? "S" : rating >= 88 ? "A" : rating >= 84 ? "B" : rating >= 80 ? "C" : "D";
}

/** 10 for the same tier, 5 for one off. */
export const tierPoints = (yours: Tier, bk: Tier) => {
  const d = Math.abs(TIERS.indexOf(yours) - TIERS.indexOf(bk));
  return d === 0 ? 10 : d === 1 ? 5 : 0;
};

// ── Start, Bench, Sell

export const SBS_ROUNDS = 5;
export type Fate = "start" | "bench" | "sell";

/** Three players of the same position for round n. */
export function sbsRound(seed: string, n: number): Player[] {
  const rng = createRng(`${seed}:sbs:${n}`);
  const pos = rng.pick(["ST", "W", "CM", "CB", "GK", "CAM", "FB"] as const);
  const group = pool().filter((p) => p.pos === pos);
  return rng.sample(group.length >= 3 ? group : pool(), 3);
}

/** BK's call: best rating starts, worst is sold. 1 point per fate that matches. */
export function sbsPoints(players: Player[], fates: Record<string, Fate>): number {
  const sorted = [...players].sort((a, b) => ratingOf(b) - ratingOf(a));
  const truth: Fate[] = ["start", "bench", "sell"];
  return sorted.filter((p, i) => fates[p.id] === truth[i]).length;
}
