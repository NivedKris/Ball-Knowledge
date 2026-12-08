/**
 * Live modes (API-Football): Predict the Scores, Last Night's XI, Name the
 * Squad, Classic Table. Pure helpers; data arrives from /api/live/*.
 */
import { createRng } from "@/engine/prng";
import { normalize } from "@/lib/search";

export type Prediction = { home: number; away: number };

/** 3 for the exact score, 1 for the right result, else 0. */
export function predictionPoints(p: Prediction, actual: { home: number; away: number }): number {
  if (p.home === actual.home && p.away === actual.away) return 3;
  const sign = (x: number) => Math.sign(x);
  return sign(p.home - p.away) === sign(actual.home - actual.away) ? 1 : 0;
}

export const FINISHED = new Set(["FT", "AET", "PEN"]);
export const LIVE = new Set(["1H", "HT", "2H", "ET", "BT", "P", "LIVE", "INT"]);

/** UTC date key, offset by days. */
export function dateKey(now: Date, offsetDays = 0): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
  return d.toISOString().slice(0, 10);
}

/**
 * Does a typed name match an API name like "F. Stanković" or "Vinícius Júnior"?
 * Surname (last word) or the full name, accents and case ignored. 3+ letters.
 */
export function nameMatches(typed: string, apiName: string): boolean {
  const t = normalize(typed);
  if (t.length < 3) return false;
  const full = normalize(apiName.replace(/^[A-Z]\.\s*/, ""));
  if (t === full) return true;
  const parts = full.split(" ");
  return parts.some((p) => p.length >= 3 && p === t) || full.endsWith(` ${t}`) || (t.includes(" ") && full.includes(t));
}

/** Pitch rows from API grid strings ("row:col", row 1 = keeper). */
export function gridRows<T extends { grid: string | null }>(xi: T[]): T[][] {
  const rows = new Map<number, T[]>();
  for (const p of xi) {
    const [r] = (p.grid ?? "9:1").split(":").map(Number);
    rows.set(r, [...(rows.get(r) ?? []), p]);
  }
  return [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, ps]) => ps.sort((x, y) => Number((x.grid ?? "0:0").split(":")[1]) - Number((y.grid ?? "0:0").split(":")[1])));
}

// ── Classic Table: put a finished season's top six in order.

export const TABLE_SIZE = 6;
const TABLE_LEAGUES = [39, 140, 135, 78, 61];
export function classicSeason(seed: string): { league: number; season: number } {
  const rng = createRng(`${seed}:classic`);
  return { league: rng.pick(TABLE_LEAGUES), season: rng.pick([2022, 2023, 2024]) };
}
export const seasonLabel = (season: number) => `${season}/${String(season + 1).slice(2)}`;
/** One point per team in the right place. */
export const tablePoints = (yours: number[], truth: number[]) => yours.filter((t, i) => truth[i] === t).length;
