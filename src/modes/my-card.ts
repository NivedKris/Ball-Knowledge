/** Your Card and Transfer Window: spin yourself as a player. Pure and seeded. */
import { clubInfo, perDB, pool } from "@/data/db";
import type { Attrs, Position } from "@/data/players.sample";
import { createRng } from "@/engine/prng";

export const CARD_POSITIONS: Position[] = ["GK", "CB", "FB", "CDM", "CM", "CAM", "W", "ST"];

/** How much each attribute counts towards the overall, per position. */
export const WEIGHTS: Record<Position, Attrs> = {
  GK: { pac: 0.2, sho: 0.2, pas: 0.1, dri: 0.25, def: 0.05, phy: 0.2 },
  CB: { pac: 0.1, sho: 0, pas: 0.1, dri: 0, def: 0.5, phy: 0.3 },
  FB: { pac: 0.3, sho: 0, pas: 0.2, dri: 0.05, def: 0.3, phy: 0.15 },
  CDM: { pac: 0, sho: 0, pas: 0.25, dri: 0.15, def: 0.35, phy: 0.25 },
  CM: { pac: 0, sho: 0.15, pas: 0.35, dri: 0.2, def: 0.15, phy: 0.15 },
  CAM: { pac: 0.1, sho: 0.2, pas: 0.3, dri: 0.3, def: 0, phy: 0.1 },
  W: { pac: 0.3, sho: 0.2, pas: 0.2, dri: 0.3, def: 0, phy: 0 },
  ST: { pac: 0.2, sho: 0.35, pas: 0.1, dri: 0.2, def: 0, phy: 0.15 },
};

/** Labels for the six numbers. Keepers' are different. */
export const ATTR_LABELS = (pos: Position): string[] =>
  pos === "GK" ? ["DIV", "HAN", "KIC", "REF", "SPD", "POS"] : ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];

const KEYS: (keyof Attrs)[] = ["pac", "sho", "pas", "dri", "def", "phy"];

export function overall(pos: Position, a: Attrs): number {
  return Math.round(KEYS.reduce((s, k) => s + a[k] * WEIGHTS[pos][k], 0));
}

/** Clubs that buy: the ones where today's best players are. Crest required. */
/** Current players (EA-rated) when the full dataset is loaded, else everyone. */
const current = perDB(() => {
  const ea = pool().filter((p) => p.ratingSource === "ea" && p.club && !clubInfo(p.club)?.national);
  return ea.length > 500 ? ea : pool().filter((p) => p.club && !clubInfo(p.club)?.national);
});

export const bigClubs = perDB(() => {
  const counts = new Map<string, number>();
  for (const p of current()) if (p.rating >= 80) counts.set(p.club, (counts.get(p.club) ?? 0) + (clubInfo(p.club)?.crest ? 1 : 0.5));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([id]) => id);
});

/** Clubs of current players around a level, for the card's club. */
const clubsNear = (rating: number) => current().filter((p) => Math.abs(p.rating - rating) <= 2).map((p) => p.club);

const nations = perDB(() => pool().filter((p) => p.fame >= 0.3).map((p) => p.nation));

export type MyCard = { nation: string; pos: Position; club: string; attrs: Attrs; rating: number };

export function rollCard(seed: string): MyCard {
  const rng = createRng(`${seed}:card`);
  const nation = rng.pick(nations());
  const pos = rng.pick(CARD_POSITIONS);
  // Level: mostly 65–85, sometimes a wonderkid or a Sunday leaguer.
  const level = Math.round(50 + 45 * Math.pow(rng.next(), 0.75));
  const w = WEIGHTS[pos];
  const attrs = Object.fromEntries(
    KEYS.map((k) => {
      const key = w[k] >= 0.25 ? 6 : w[k] >= 0.15 ? 1 : w[k] > 0 ? -6 : -22;
      return [k, Math.max(20, Math.min(99, level + key + rng.int(-6, 6)))];
    }),
  ) as Attrs;
  const rating = overall(pos, attrs);
  const near = clubsNear(Math.min(90, Math.max(68, rating)));
  const club = near.length ? rng.pick(near) : rng.pick(bigClubs());
  return { nation, pos, club, attrs, rating };
}

export function cardTier(rating: number): { id: string; label: string } {
  if (rating >= 90) return { id: "icon", label: "ICON" };
  if (rating >= 80) return { id: "gold", label: "RARE GOLD" };
  if (rating >= 75) return { id: "gold", label: "GOLD" };
  if (rating >= 65) return { id: "silver", label: "SILVER" };
  return { id: "bronze", label: "BRONZE" };
}

export type Transfer = { club: string; fee: number; wage: number; years: number; number: number };

const NUMBERS = [7, 9, 10, 11, 8, 17, 19, 21, 22, 23, 77, 99, 4, 5, 6, 14, 20, 30];

/** Who buys you and for how much. Fees in €m, wages in €k a week. */
export function rollTransfer(seed: string): Transfer {
  const rng = createRng(`${seed}:transfer`);
  const club = rng.pick(bigClubs());
  const fee = Math.round(5 * Math.pow(45, Math.pow(rng.next(), 1.4)));
  const wage = Math.round(fee * 1.2 + rng.int(15, 80));
  return { club, fee, wage, years: rng.int(2, 6), number: rng.pick(NUMBERS) };
}

export function transferHeadline(fee: number): string {
  if (fee >= 150) return "WORLD RECORD";
  if (fee >= 80) return "HERE WE GO";
  if (fee >= 30) return "DONE DEAL";
  return "BARGAIN";
}
