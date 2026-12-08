/**
 * BK Grid and Grid Tic-Tac-Toe: rows × columns of criteria (club, country,
 * award, "played with"); name a player who fits both. Pure and seeded.
 */
import { clubInfo, fullPool, perDB, playerById, pool, type Player } from "@/data/db";
import type { Stint } from "@/data/players.sample";
import { createRng, type Rng } from "@/engine/prng";

export type Award = "bdo" | "ucl" | "wc";
export type Crit =
  | { kind: "club"; id: string }
  | { kind: "nation"; code: string }
  | { kind: "award"; award: Award }
  | { kind: "mate"; id: string }
  /** Played senior club football in this decade (e.g. 1990). */
  | { kind: "era"; decade: number }
  /** Surname starts with this letter. */
  | { kind: "letter"; letter: string };

/**
 * Players who count when checking a grid is solvable. Any real answer is
 * accepted, so this uses the whole dataset, not just the famous pool.
 */
const known = perDB(() => fullPool().filter((p) => p.fame >= 0.35));

const clubsOf = (p: Player): Set<string> => new Set([p.club, ...p.career.map((s) => s.club)].filter(Boolean));

const NOW = 2026;
const span = (p: Player): [number, number] | null => {
  const dated = p.career.filter((s) => s.from > 1900);
  if (!dated.length) return null;
  return [Math.min(...dated.map((s) => s.from)), Math.max(...dated.map((s) => s.to ?? NOW))];
};

/**
 * Played together: overlapping years at the same club (loans count), or both
 * established internationals for the same country with careers overlapping
 * by three years or more.
 */
export function teammates(a: Player, b: Player): boolean {
  if (a.id === b.id) return false;
  const overlap = (x: Stint, y: Stint) => x.club === y.club && x.from <= (y.to ?? NOW) && y.from <= (x.to ?? NOW);
  if (a.career.some((x) => b.career.some((y) => overlap(x, y)))) return true;
  if (a.nation !== b.nation || a.caps < 10 || b.caps < 10) return false;
  const [sa, sb] = [span(a), span(b)];
  return !!sa && !!sb && Math.min(sa[1], sb[1]) - Math.max(sa[0], sb[0]) >= 3;
}

export function matches(p: Player, c: Crit): boolean {
  switch (c.kind) {
    case "club":
      return clubsOf(p).has(c.id);
    case "nation":
      return p.nation === c.code;
    case "award":
      return c.award === "bdo" ? p.bdo > 0 : c.award === "ucl" ? p.ucl > 0 : p.wc > 0;
    case "mate": {
      const star = playerById(c.id);
      return !!star && teammates(p, star);
    }
    case "era":
      return p.career.some((s) => s.from > 1900 && s.from <= c.decade + 9 && (s.to ?? 2026) >= c.decade);
    case "letter":
      return surnameInitial(p) === c.letter;
  }
}

/** First letter of the surname, accents dropped ("Özil" → "O"). */
export function surnameInitial(p: Player): string {
  const last = p.name.trim().split(/\s+/).pop() ?? "";
  return last.normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();
}

export const critKey = (c: Crit): string => {
  switch (c.kind) {
    case "club":
      return `c:${c.id}`;
    case "nation":
      return `n:${c.code}`;
    case "award":
      return `a:${c.award}`;
    case "mate":
      return `m:${c.id}`;
    case "era":
      return `e:${c.decade}`;
    case "letter":
      return `l:${c.letter}`;
  }
};

// ── Header candidates

const topBy = <T,>(items: T[], key: (t: T) => string | null, n: number) => {
  const counts = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
};

/** A senior club: not a national side, youth team, reserve or B team. */
const NOT_A_CLUB = /\bnational\b|under-?\d+|\bU-?\d{2}\b|olympic|\breserves?\b|\byouth\b|\bacademy\b|\sII$|\sB$|\bjuniors?\b|\bprimavera\b|castilla|atl[eè]tic$/i;
export const isSeniorClub = (id: string) => {
  const c = clubInfo(id);
  return !!c && !c.national && !NOT_A_CLUB.test(c.name);
};

/** Clubs many known players passed through (domestic clubs with a crest). */
export const gridClubs = perDB(() => {
  const counts = new Map<string, number>();
  // Headers come from the famous pool, so columns are clubs fans know.
  for (const p of pool()) for (const c of clubsOf(p)) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([id]) => isSeniorClub(id) && clubInfo(id)?.crest)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 36)
    .map(([id]) => id);
});

/** Countries for headers. "GBR" mixes English, Scottish and Welsh players, so it's left out. */
export const gridNations = perDB(() => topBy(pool().filter((p) => p.nation !== "GBR"), (p) => p.nation, 14));

/** Stars for "played with": very famous, with dated careers. */
export const gridMates = perDB(() =>
  [...pool()]
    .filter((p) => p.fame >= 0.8 && p.career.length >= 2 && p.career.every((s) => s.from > 1900))
    .sort((a, b) => b.fame - a.fame)
    .slice(0, 24)
    .map((p) => p.id),
);

function randomCrit(rng: Rng, weights: { club: number; nation: number; award: number; mate: number }): Crit {
  const r = rng.next() * (weights.club + weights.nation + weights.award + weights.mate);
  if (r < weights.club) return { kind: "club", id: rng.pick(gridClubs()) };
  if (r < weights.club + weights.nation) return { kind: "nation", code: rng.pick(gridNations()) };
  if (r < weights.club + weights.nation + weights.award) return { kind: "award", award: rng.pick<Award>(["bdo", "ucl", "wc"]) };
  return { kind: "mate", id: rng.pick(gridMates()) };
}

/** Known players fitting one criterion, cached per dataset. */
const fitCache = perDB(() => new Map<string, Player[]>());
function fitting(c: Crit): Player[] {
  const cache = fitCache();
  const k = critKey(c);
  let hit = cache.get(k);
  if (!hit) {
    hit = known().filter((p) => matches(p, c));
    cache.set(k, hit);
  }
  return hit;
}

/** Famous players fitting one criterion, cached per dataset (for the easy grids). */
const famousFitCache = perDB(() => new Map<string, Player[]>());
export function famousFitting(c: Crit): Player[] {
  const cache = famousFitCache();
  const k = critKey(c);
  let hit = cache.get(k);
  if (!hit) {
    hit = pool().filter((p) => matches(p, c));
    cache.set(k, hit);
  }
  return hit;
}

/** Famous players who fit a cell. */
export function famousAnswers(row: Crit, col: Crit): Player[] {
  const inCol = new Set(famousFitting(col).map((p) => p.id));
  return famousFitting(row).filter((p) => inCol.has(p.id));
}

/** Known players who fit a cell. */
export function cellAnswers(row: Crit, col: Crit): Player[] {
  const [a, b] = [fitting(row), fitting(col)];
  const [small, big] = a.length <= b.length ? [a, b] : [b, a];
  const inBig = new Set(big.map((p) => p.id));
  return small.filter((p) => inBig.has(p.id));
}

export type Grid = { rows: Crit[]; cols: Crit[] };

/** Fewest known answers any cell must have. */
export const MIN_ANSWERS = 3;

/** A grid where every cell has at least MIN_ANSWERS known players. */
export function makeGrid(seed: string, easy = false): Grid {
  const rng = createRng(`${seed}:grid${easy ? ":easy" : ""}`);
  if (easy) return makeEasyGrid(rng);
  for (let attempt = 0; attempt < 400; attempt++) {
    // Columns lean on clubs (like the viral grids); rows mix everything.
    const cols = [0, 1, 2].map(() => randomCrit(rng, { club: 6, nation: 1, award: 0, mate: 1 }));
    const rows = [0, 1, 2].map(() => randomCrit(rng, { club: 3, nation: 3, award: 2, mate: 1 }));
    const keys = [...cols, ...rows].map(critKey);
    if (new Set(keys).size !== 6) continue;
    if (cols.filter((c) => c.kind !== "club").length > 1) continue;
    if ([...cols, ...rows].filter((c) => c.kind === "mate").length > 1) continue;
    if (rows.every((r) => r.kind === "club")) continue;
    if (ok(rows, cols)) return { rows, cols };
  }
  // Fallback: the clubs with the most shared players.
  const c = gridClubs();
  return { cols: [c[0], c[1], c[2]].map((id) => ({ kind: "club", id })), rows: [c[3], c[4], c[5]].map((id) => ({ kind: "club", id })) };
}

/**
 * Easy grids: big clubs across the top, countries (or clubs) down the side,
 * and every cell has at least MIN_ANSWERS famous answers.
 */
function makeEasyGrid(rng: Rng): Grid {
  const clubs = gridClubs().slice(0, 16);
  const nations = gridNations().slice(0, 8);
  for (let attempt = 0; attempt < 600; attempt++) {
    const cols: Crit[] = rng.sample(clubs, 3).map((id) => ({ kind: "club", id }));
    const rows: Crit[] = rng.sample(nations, 3).map((code) => ({ kind: "nation", code }));
    if (rng.next() < 0.3) rows[rng.int(0, 2)] = { kind: "club", id: rng.pick(clubs.filter((c) => !cols.some((x) => x.kind === "club" && x.id === c))) };
    if (new Set([...cols, ...rows].map(critKey)).size !== 6) continue;
    if (rows.every((r) => cols.every((c) => famousAnswers(r, c).length >= MIN_ANSWERS))) return { rows, cols };
  }
  return makeGrid("fallback");
}

function ok(rows: Crit[], cols: Crit[]): boolean {
  for (const r of rows) for (const c of cols) if (cellAnswers(r, c).length < MIN_ANSWERS) return false;
  return true;
}

// ── Scoring

export const GRID_GUESSES = 9;

/** Rarer answers score more: 20 for the most famous player alive, up to 100. */
export function rarityPoints(p: Player): number {
  return 20 + Math.round(80 * (1 - Math.min(1, Math.max(0, p.fame))));
}

/** Tic-tac-toe lines over cells 0–8 (row-major). */
export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

/** The owner of a completed line, if any. `owners[i]` is 0, 1 or null. */
export function lineWinner(owners: readonly (0 | 1 | null)[]): 0 | 1 | null {
  for (const [a, b, c] of LINES) if (owners[a] !== null && owners[a] === owners[b] && owners[a] === owners[c]) return owners[a];
  return null;
}
