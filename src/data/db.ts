/**
 * The player database every game reads from.
 *
 * It starts as the hand-checked curated set (138 players, so tests, the server
 * render and offline first paint always work) and is swapped for the full
 * Wikidata + EA FC database (public/data/*.json, built by
 * scripts/data/build-dataset.ts) as soon as the client loads it.
 *
 * Read it with getDB() inside functions, never at module scope, so you always
 * see the loaded version.
 */
import { CLUBS as LEGACY_CLUBS, KITS } from "./clubs";
import { NATIONS } from "./nations";
import ASSETS from "./assets.json";
import { SAMPLE_PLAYERS, type Position, type SamplePlayer, type Stint } from "./players.sample";
import { POOL_COLUMNS, decodePhoto } from "./pool-format";

export type Player = SamplePlayer & {
  /** International goals (senior), when the dataset has them. */
  intlGoals?: number;
  /** Real photo URL (local face crop, EA portrait or Wikimedia), or null for the pixel avatar. */
  photoUrl: string | null;
  /** True when `goals` is a verified career total (club + country). */
  goalsKnown: boolean;
  /** True when ucl / wc / intl / leagues are hand-checked. */
  trophiesKnown: boolean;
  /** Where the rating and six stats come from. */
  ratingSource: "curated" | "ea" | "fame";
};

export type ClubInfo = { id: string; name: string; country: string | null; national: boolean; crest: string | null; kit: [string, string] };
export type NationInfo = { code: string; name: string; flag: string | null };

export type DB = {
  source: "curated" | "full";
  pool: Player[];
  byId: Record<string, Player>;
  clubs: Record<string, ClubInfo>;
  nations: Record<string, NationInfo>;
};

const DEFAULT_KIT: [string, string] = ["#24352A", "#7F9B86"];
const localCrest = new Set(ASSETS.crests);
const localFlag = new Set(ASSETS.flags);

function curatedDB(): DB {
  const pool: Player[] = SAMPLE_PLAYERS.map((p) => ({
    ...p,
    photoUrl: p.photo ? `/players/${p.id}.webp` : null,
    goalsKnown: true,
    trophiesKnown: true,
    ratingSource: "curated",
  }));
  const clubs: Record<string, ClubInfo> = Object.fromEntries(
    Object.values(LEGACY_CLUBS).map((c) => [
      c.code,
      { id: c.code, name: c.name, country: c.country, national: false, crest: localCrest.has(c.code) ? `/crests/${c.code}.png` : null, kit: KITS[c.code] ?? DEFAULT_KIT },
    ]),
  );
  const nations: Record<string, NationInfo> = Object.fromEntries(
    Object.values(NATIONS).map((n) => [n.code, { code: n.code, name: n.name, flag: localFlag.has(n.code) ? `/flags/${n.code}.png` : null }]),
  );
  return { source: "curated", pool, byId: Object.fromEntries(pool.map((p) => [p.id, p])), clubs, nations };
}

let current: DB = curatedDB();

export const getDB = () => current;
/**
 * The player pool games draw from. With "famous only" on (the default), only
 * players most fans know: hand-checked ones, widely covered ones, and today's
 * 84+ rated. Lookups and search always see everyone.
 */
export const pool = () => (famousOnly ? famousPool() : current.pool);
export const fullPool = () => current.pool;

let famousOnly = true;
/** Called by the settings store. */
export function setFamousOnly(on: boolean) {
  if (on === famousOnly) return;
  famousOnly = on;
  notify();
}
export const isFamousOnly = () => famousOnly;

/** Famous: hand-checked, or widely covered and capped (keeps out novelists who once played), or today's 84+. */
export const isFamous = (p: Player) =>
  p.ratingSource === "curated" ||
  (p.fame >= FAMOUS_FAME && (p.caps > 0 || p.ratingSource === "ea")) ||
  (p.ratingSource === "ea" && p.rating >= FAMOUS_EA_RATING);
export const FAMOUS_FAME = 0.6;
export const FAMOUS_EA_RATING = 84;

const famousCache = new WeakMap<DB, Player[]>();
function famousPool(): Player[] {
  let hit = famousCache.get(current);
  if (!hit) {
    hit = current.pool.filter(isFamous);
    famousCache.set(current, hit);
  }
  return hit;
}

/** Women's teams, by name: their players are left out of the pool and search. */
const WOMENS_TEAM =
  /\b(women|womens|women's|ladies|frauen|femminile|dames|damer|kvinner|naiset|w\.?f\.?c|lfc|nadeshiko|feminino)\b|\(women\)|femen[ií]|f[ée]minine|feminil/i;
export const isWomensTeam = (name: string) => WOMENS_TEAM.test(name);
export const playerById = (id: string): Player | undefined => current.byId[id];
export const clubInfo = (id: string): ClubInfo | undefined => current.clubs[id];
export const clubLabel = (id: string) => current.clubs[id]?.name ?? id;
export const nationInfo = (code: string): NationInfo | undefined => current.nations[code];
export const nationLabel = (code: string) => current.nations[code]?.name ?? code;

/** Every club a player played for (not national teams), deduplicated. */
export const clubsOfPlayer = (p: SamplePlayer) => [...new Set(p.career.map((s) => s.club))];

// ── Loading the full database ───────────────────────────────────────────

type PoolRow = {
  id: string;
  legacy: string | null;
  name: string;
  nation: string;
  pos: Position;
  alt: Position[];
  born: number;
  height: number;
  club: string;
  number: number;
  era: string;
  bdo: number;
  goals: number | null;
  leagueGoals: number;
  intlGoals: number;
  caps: number;
  rating: number;
  ratingSource: Player["ratingSource"];
  attrs: SamplePlayer["attrs"];
  career: [string, number, number | null, number, number, number][];
  ucl: number | null;
  wc: number | null;
  intl: number | null;
  leagues: number | null;
  fame: number;
  photo: string | null;
  foot?: "L" | "R";
};
type ClubRow = [name: string, country: string | null, national: number, crest: string | null, kit?: [string, string]];
type NationRow = [name: string, flag: string | null];

/** Decodes one compact pool row (see pool-format.ts) back into an object. */
function decodeRow(row: unknown[]): PoolRow {
  const o = Object.fromEntries(POOL_COLUMNS.map((c, i) => [c, row[i]])) as Record<string, unknown>;
  const a = o.attrs as number[];
  return {
    ...(o as unknown as PoolRow),
    legacy: (o.legacy as string) || null,
    alt: (o.alt as Position[]) || [],
    attrs: { pac: a[0], sho: a[1], pas: a[2], dri: a[3], def: a[4], phy: a[5] },
    goals: o.goals === 0 && o.legacy === 0 ? null : (o.goals as number) || null,
    ucl: o.legacy ? (o.ucl as number) : null,
    wc: o.legacy ? (o.wc as number) : null,
    intl: o.legacy ? (o.intl as number) : null,
    leagues: o.legacy ? (o.leagues as number) : null,
    photo: decodePhoto((o.photo as string) || null),
  };
}

function toPlayer(r: PoolRow, clubs: Record<string, ClubInfo>): Player {
  const career: Stint[] = r.career.map(([club, from, to, loan, apps, goals]) => ({ club, from, to, loan: !!loan, apps, goals }));
  return {
    id: r.id,
    name: r.name,
    nation: r.nation,
    pos: r.pos,
    alt: r.alt,
    born: r.born,
    height: r.height,
    foot: r.foot ?? "R",
    club: r.club,
    kit: clubs[r.club]?.kit ?? DEFAULT_KIT,
    number: r.number,
    era: r.era,
    bdo: r.bdo,
    goals: r.goals ?? r.leagueGoals + r.intlGoals,
    intlGoals: r.intlGoals,
    caps: r.caps,
    rating: r.rating,
    attrs: r.attrs,
    career,
    ucl: r.ucl ?? 0,
    wc: r.wc ?? 0,
    intl: r.intl ?? 0,
    leagues: r.leagues ?? 0,
    fame: r.fame,
    photo: !!r.photo,
    verified: r.goals !== null,
    photoUrl: r.photo,
    goalsKnown: r.goals !== null,
    trophiesKnown: r.ucl !== null,
    ratingSource: r.ratingSource,
  };
}

/** Everyday names for countries Wikidata gives official names. */
const NATION_NAMES: Record<string, string> = {
  "Kingdom of the Netherlands": "Netherlands",
  "People's Republic of China": "China",
  "Czech Republic": "Czechia",
  "Socialist Federal Republic of Yugoslavia": "Yugoslavia",
  "Byelorussian Soviet Socialist Republic": "Belarus",
  "Republic of the Congo": "Congo",
  "Democratic Republic of the Congo": "DR Congo",
  "Republic of Ireland": "Ireland",
};

/** "Real Madrid Club de Fútbol" → "Real Madrid". Only long legal suffixes; short names stay. */
export function tidyClubName(name: string): string {
  const t = name.replace(/\s+(Club de F[úu]tbol|Football Club|F[úu]tbol Club|Futebol Clube|Fußball-Club|de F[úu]tbol)$/i, "").trim();
  return t.length >= 3 ? t : name;
}

let loading: Promise<DB> | null = null;

/** Loads the full database once. Falls back to the curated set if the files aren't there. */
export function loadDB(): Promise<DB> {
  loading ??= (async () => {
    try {
      const [poolRows, clubRows, nationRows, awards] = await Promise.all([
        fetch("/data/pool.json").then((r) => (r.ok ? (r.json() as Promise<unknown[][]>).then((rows) => rows.map(decodeRow)) : Promise.reject(r.status))),
        fetch("/data/clubs.json").then((r) => (r.ok ? (r.json() as Promise<Record<string, ClubRow>>) : Promise.reject(r.status))),
        fetch("/data/nations.json").then((r) => (r.ok ? (r.json() as Promise<Record<string, NationRow>>) : ({} as Record<string, NationRow>))),
        fetch("/data/awards.json")
          .then((r) => (r.ok ? (r.json() as Promise<{ wc: string[]; ucl: string[] }>) : { wc: [], ucl: [] }))
          .catch(() => ({ wc: [], ucl: [] })),
      ]);
      const base = curatedDB();
      const clubs: Record<string, ClubInfo> = { ...base.clubs };
      for (const [id, [name, country, national, crest, kit]] of Object.entries(clubRows)) {
        clubs[id] = { id, name: tidyClubName(name), country, national: !!national, crest, kit: kit ?? DEFAULT_KIT };
      }
      const nations: Record<string, NationInfo> = { ...base.nations };
      for (const [code, [name, flag]] of Object.entries(nationRows)) {
        nations[code] = { code, name: NATION_NAMES[name] ?? name, flag: base.nations[code]?.flag ?? flag };
      }
      const womens = (club: string) => isWomensTeam(clubs[club]?.name ?? "");
      const players = poolRows
        .filter((r) => !womens(r.club) && !r.career.some(([club]) => womens(club)))
        .map((r) => toPlayer(r, clubs));
      // World Cup / Champions League winners from Wikipedia: at least one each.
      const wc = new Set(awards.wc);
      const ucl = new Set(awards.ucl);
      for (const p of players) {
        if (wc.has(p.id)) p.wc = Math.max(p.wc, 1);
        if (ucl.has(p.id)) p.ucl = Math.max(p.ucl, 1);
      }
      current = { source: "full", pool: players, byId: Object.fromEntries(players.map((p) => [p.id, p])), clubs, nations };
      notify();
    } catch {
      // Offline or not built yet: keep the curated set.
    }
    return current;
  })();
  return loading;
}

/** For tests: replace the database. */
export function setDB(db: DB) {
  current = db;
  notify();
}

/** Memoise something derived from the current database (rebuilt when the database is swapped). */
export function perDB<T>(make: () => T): () => T {
  const cache = new WeakMap<DB, Map<boolean, T>>();
  return () => {
    let byFlag = cache.get(current);
    if (!byFlag) cache.set(current, (byFlag = new Map()));
    if (!byFlag.has(famousOnly)) byFlag.set(famousOnly, make());
    return byFlag.get(famousOnly)!;
  };
}

// ── Change notifications (for components that show data loaded later) ──
let version = 0;
const listeners = new Set<() => void>();
function notify() {
  version++;
  for (const l of listeners) l();
}
export const subscribeDB = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
export const dbVersion = () => version;

// ── The full answer index (everyone), loaded in the background ─────────
type IndexRow = [id: string, name: string, born: number, nation: string, pos: Position, club: string, fame: number, height: number, number: string];
let indexPlayers: Player[] = [];
let indexLoading: Promise<void> | null = null;

/** Every player we can name: the pool plus the full index. */
export const allPlayers = () => (indexPlayers.length ? indexPlayers : current.pool);

export function loadIndex(): Promise<void> {
  indexLoading ??= (async () => {
    await loadDB();
    try {
      const rows = (await fetch("/data/index.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status)))) as IndexRow[];
      const merged: Player[] = [...current.pool];
      for (const [id, name, born, nation, pos, club, fame, height, number] of rows) {
        if (current.byId[id] || isWomensTeam(current.clubs[club]?.name ?? "")) continue;
        const stub: Player = {
          id, name, nation, pos, alt: [], born, height, foot: "R", club, kit: current.clubs[club]?.kit ?? DEFAULT_KIT,
          number: Number(number) || 0, era: born ? `${Math.floor((born + 27) / 10) * 10}s` : "", bdo: 0, goals: 0, caps: 0,
          rating: 0, attrs: { pac: 0, sho: 0, pas: 0, dri: 0, def: 0, phy: 0 }, career: [], ucl: 0, wc: 0, intl: 0, leagues: 0,
          fame, photo: false, verified: false, photoUrl: null, goalsKnown: false, trophiesKnown: false, ratingSource: "fame",
        };
        current.byId[id] = stub;
        merged.push(stub);
      }
      indexPlayers = merged;
      notify();
    } catch {
      // Keep searching the pool.
    }
  })();
  return indexLoading;
}
