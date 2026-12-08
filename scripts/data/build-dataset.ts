/**
 * Builds the game's player database from the cached Wikidata download
 * (scripts/data/wd-entities.ts), merged with the hand-checked curated set.
 *
 * Writes (served statically, loaded on demand by the app):
 *   public/data/pool.json    famous players with full careers (spins, targets, team builders)
 *   public/data/index.json   every player, compact (search, guesses, grid answers)
 *   public/data/clubs.json   every club referenced: name, country, national team?, crest
 *
 * Run: npx tsx scripts/data/build-dataset.ts
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CLUBS as LEGACY_CLUBS, KITS as LEGACY_KITS } from "../../src/data/clubs";
import { SAMPLE_PLAYERS } from "../../src/data/players.sample";
import ASSETS from "../../src/data/assets.json";
import { CRESTS } from "./crest-titles";
import { TITLES } from "./titles";
import { POOL_COLUMNS, encodePhoto } from "../../src/data/pool-format";

const ROOT = join(import.meta.dirname, "../..");
const ENT = join(ROOT, "scripts/.cache/wd/ent");
const OUT = join(ROOT, "public/data");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
/** Famous enough for spins and targets (Wikipedia languages). */
const POOL_MIN_SITELINKS = 20;

type WdPlayer = {
  id: string;
  name: string | null;
  wiki: string | null;
  born: number | null;
  height: number | null;
  image: string | null;
  sport: string[];
  citizen: string[];
  positions: string[];
  number: string[];
  awards: { id: string; year: number | null }[];
  career: { club: string; from: number | null; to: number | null; loan: boolean; apps: number | null; goals: number | null }[];
};
type WdClub = { id: string; name: string | null; wiki: string | null; country: string | null; logo: string | null; types: string[]; founded: number | null };
type WdCountry = { id: string; name: string | null; fifa: string | null; iso3: string | null; flag: string | null };

type EaRow = {
  ea: number; name: string; first: string; last: string; born: number; height: number; foot: "L" | "R"; rating: number;
  pos: Pos; alt: Pos[]; nation: string; flag: string; club: string; clubId: number; crest: string; league: string; face: string;
  attrs: { pac: number; sho: number; pas: number; dri: number; def: number; phy: number };
};

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const lastToken = (s: string) => norm(s).split(" ").pop() ?? "";
const clubKey = (s: string) => norm(s).replace(/\b(fc|cf|afc|sc|ac|ss|as|club|de|futbol|football|calcio|sv|vfl|vfb|1|ssc|rc|rcd|ud|cd)\b/g, "").replace(/\s+/g, " ").trim();

async function readAll<T>(kind: string): Promise<T[]> {
  const mapFile = join(ENT, `${kind}-map.json`);
  if (kind !== "players") {
    const raw = await readFile(mapFile, "utf8").catch(() => "{}");
    return Object.values(JSON.parse(raw) as Record<string, T>);
  }
  const files = (await readdir(ENT).catch(() => [] as string[])).filter((f) => f.startsWith(kind + "-")).sort();
  const out: T[] = [];
  for (const f of files) out.push(...(JSON.parse(await readFile(join(ENT, f), "utf8")) as T[]));
  return out;
}

// ── Positions ────────────────────────────────────────────────────────────
type Pos = "GK" | "CB" | "FB" | "CDM" | "CM" | "CAM" | "W" | "ST";
function posFromLabel(label: string): Pos | null {
  const l = label.toLowerCase();
  if (/goal ?keeper|goaltender/.test(l)) return "GK";
  if (/full-?back|wing-?back|right-back|left-back|right back|left back/.test(l)) return "FB";
  if (/centre-?back|center-?back|centre-?half|centerhalf|centre half|sweeper|libero|^defender/.test(l)) return "CB";
  if (/defensive midfield|wing half|holding/.test(l)) return "CDM";
  if (/attacking midfield|inside forward|playmaker|second striker|number 10/.test(l)) return "CAM";
  if (/wing(er)?$|winger|outside forward|wide midfield/.test(l)) return "W";
  if (/central midfield|^midfielder|box-to-box/.test(l)) return "CM";
  if (/forward|striker|centre-?forward/.test(l)) return "ST";
  return null;
}

/** Position labels, cached in scripts/.cache/wd/position-labels.json; only missing ids are fetched. */
async function positionLabels(ids: string[]): Promise<Record<string, string>> {
  const file = join(ROOT, "scripts/.cache/wd/position-labels.json");
  const out = JSON.parse(await readFile(file, "utf8").catch(() => "{}")) as Record<string, string>;
  const todo = ids.filter((id) => !(id in out));
  for (let i = 0; i < todo.length; i += 50) {
    try {
      const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en&ids=${todo.slice(i, i + 50).join("|")}`;
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) break;
      const json = (await res.json()) as { entities: Record<string, { labels?: { en?: { value: string } } }> };
      for (const [id, e] of Object.entries(json.entities ?? {})) out[id] = e.labels?.en?.value ?? "";
    } catch {
      break; // rate-limited: use what we have, unknown positions default to CM
    }
  }
  await writeFile(file, JSON.stringify(out));
  return out;
}

// ── Helpers ──────────────────────────────────────────────────────────────
const isNational = (c: WdClub | undefined) =>
  !!c && (c.types.includes("Q6979593") || /national (association )?(football|soccer) team/i.test(c.name ?? ""));
const isSeniorNational = (c: WdClub | undefined) =>
  isNational(c) && !/under-?\d|u-?\d{2}|youth|olympic|amateur|\bb\b|women|futsal|beach|military|students|universiade/i.test(c!.name ?? "");

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Fame-derived rating: 8 Wikipedia languages ≈ 60, 60 ≈ 80, 220 ≈ 92. Approximate by design. */
function fameRating(sitelinks: number) {
  const norm = Math.max(0, Math.min(1, Math.log(sitelinks / 8) / Math.log(220 / 8)));
  return Math.round(60 + 32 * norm);
}

const TEMPLATES: Record<Pos, [number, number, number, number, number, number]> = {
  // pac sho pas dri def phy, relative to the rating
  GK: [-30, -45, -20, -25, -40, -5],
  CB: [-12, -35, -15, -18, 4, 2],
  FB: [2, -25, -6, -6, -4, -8],
  CDM: [-12, -15, -2, -6, 1, 0],
  CM: [-8, -8, 2, 0, -12, -6],
  CAM: [-4, -2, 2, 3, -35, -14],
  W: [5, -4, -4, 4, -40, -16],
  ST: [0, 4, -14, -4, -45, -4],
};
function derivedAttrs(id: string, pos: Pos, rating: number) {
  const t = TEMPLATES[pos];
  const keys = ["pac", "sho", "pas", "dri", "def", "phy"] as const;
  return Object.fromEntries(keys.map((k, i) => [k, Math.max(25, Math.min(97, Math.round(rating + t[i] + (hash(id + k) - 0.5) * 8)))]));
}

const commons = (file: string, width: number) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;

async function main() {
  const selection = JSON.parse(await readFile(join(ROOT, "scripts/.cache/wd/selection.json"), "utf8")) as Record<string, number>;
  const players = await readAll<WdPlayer>("players");
  const clubs = new Map((await readAll<WdClub>("clubs")).map((c) => [c.id, c]));
  const countries = new Map((await readAll<WdCountry>("countries")).map((c) => [c.id, c]));
  console.log(`players ${players.length}, clubs ${clubs.size}, countries ${countries.size}`);

  // Positions
  const posIds = [...new Set(players.flatMap((p) => p.positions))];
  const labels = await positionLabels(posIds);
  const posMap = new Map(posIds.map((id) => [id, labels[id] ? posFromLabel(labels[id]) : null]));

  // Legacy club codes → Wikidata ids, through English Wikipedia titles.
  const byWiki = new Map([...clubs.values()].filter((c) => c.wiki).map((c) => [c.wiki!, c.id]));
  const resolved = JSON.parse(await readFile(join(ROOT, "scripts/data/club-titles.resolved.json"), "utf8").catch(() => "{}")) as Record<string, string>;
  const crestTitles = CRESTS;
  const codeToQid: Record<string, string> = {};
  for (const [code, club] of Object.entries(LEGACY_CLUBS)) {
    const title = (crestTitles[code] ?? resolved[code] ?? "").replace(/_/g, " ");
    const qid = byWiki.get(title) ?? byWiki.get(club.name);
    if (qid) codeToQid[code] = qid;
  }

  const countryCode = (qid?: string) => {
    const c = qid ? countries.get(qid) : undefined;
    return c?.fifa ?? c?.iso3 ?? null;
  };

  // EA FC snapshot (optional): index by full name + birth year, and surname + birth year.
  const ea = JSON.parse(await readFile(join(ROOT, "scripts/.cache/ea/ea.json"), "utf8").catch(() => "[]")) as EaRow[];
  const eaByFull = new Map<string, EaRow[]>();
  const addFull = (k: string, e: EaRow) => {
    const list = eaByFull.get(k) ?? [];
    if (!list.includes(e)) eaByFull.set(k, [...list, e]);
  };
  const eaByLast = new Map<string, EaRow[]>();
  for (const e of ea) {
    addFull(`${norm(e.name)}|${e.born}`, e);
    addFull(`${norm(`${e.first} ${e.last}`)}|${e.born}`, e);
    const k = `${lastToken(e.last || e.name)}|${e.born}`;
    eaByLast.set(k, [...(eaByLast.get(k) ?? []), e]);
  }
  const countryByName = new Map([...countries.values()].filter((c) => c.name).map((c) => [norm(c.name!), c]));
  const eaNationCode = (label: string) => {
    const c = countryByName.get(norm(label));
    return c?.fifa ?? c?.iso3 ?? label.slice(0, 3).toUpperCase();
  };
  const matchedEa = new Set<number>();

  // ── EA ↔ Wikidata matching, one-to-one.
  // Candidates need the same birth year and nationality, and either the same
  // full name, or a shared name token plus a shared club. Each EA row goes to
  // its best candidate (full name first, then the more famous player).
  const eaByToken = new Map<string, EaRow[]>();
  for (const e of ea) {
    const toks = new Set(norm(`${e.name} ${e.last}`).split(" ").filter((t) => t.length >= 3));
    for (const t of toks) {
      const k = `${t}|${e.born}`;
      eaByToken.set(k, [...(eaByToken.get(k) ?? []), e]);
    }
  }
  const wdNation = (wd: (typeof players)[number]) => {
    const senior = wd.career.filter((s) => isSeniorNational(clubs.get(s.club)));
    return (senior.length ? countryCode(clubs.get(senior[0].club)?.country ?? undefined) : null) ?? countryCode(wd.sport[0]) ?? countryCode(wd.citizen[0]) ?? "";
  };
  const wdClubKeys = (wd: (typeof players)[number]) =>
    new Set(wd.career.map((s) => clubs.get(s.club)?.name).filter(Boolean).map((n) => clubKey(n!)));
  // Club names differ between EA and Wikidata ("Fiorentina" / "ACF Fiorentina"): equal keys, or a shared long word.
  const sharesClub = (mine: Set<string>, eaClub: string) => {
    const k = clubKey(eaClub);
    if (mine.has(k)) return true;
    const words = k.split(" ").filter((w) => w.length >= 5);
    return [...mine].some((m) => words.some((w) => m.split(" ").includes(w)));
  };
  type Cand = { wd: string; e: EaRow; score: number; links: number };
  const cands: Cand[] = [];
  for (const wd of players) {
    if (!wd.name || !wd.born) continue;
    const nation = wdNation(wd);
    const sameNation = (e: EaRow) => !nation || eaNationCode(e.nation) === nation;
    const links = selection[wd.id] ?? 8;
    const myClubs = wdClubKeys(wd);
    const seen = new Set<number>();
    // Same full name: score 3, plus 1 when a club matches too (two "Vitinha"s born in 2000).
    for (const e of (eaByFull.get(`${norm(wd.name)}|${wd.born}`) ?? []).filter(sameNation)) {
      seen.add(e.ea);
      cands.push({ wd: wd.id, e, score: 3 + (sharesClub(myClubs, e.club) ? 1 : 0), links });
    }
    for (const t of norm(wd.name).split(" ").filter((x) => x.length >= 3)) {
      for (const e of eaByToken.get(`${t}|${wd.born}`) ?? []) {
        if (seen.has(e.ea) || !sameNation(e) || !sharesClub(myClubs, e.club)) continue;
        seen.add(e.ea);
        cands.push({ wd: wd.id, e, score: 2, links });
      }
    }
  }
  cands.sort((a, b) => b.score - a.score || b.links - a.links);
  const eaFor = new Map<string, EaRow>();
  const takenEa = new Set<number>();
  for (const c of cands) {
    if (eaFor.has(c.wd) || takenEa.has(c.e.ea)) continue;
    eaFor.set(c.wd, c.e);
    takenEa.add(c.e.ea);
  }
  const findEaFor = (id: string) => eaFor.get(id);

  // Wikidata clubs by normalised name, to give EA-only players real club ids.
  const clubByKey = new Map<string, string>();
  for (const c of clubs.values()) if (c.name && !isNational(c)) clubByKey.set(clubKey(c.name), clubByKey.get(clubKey(c.name)) ?? c.id);

  // Curated players by Wikipedia title.
  const curatedByWiki = new Map(SAMPLE_PLAYERS.map((p) => [TITLES[p.id]?.replace(/_/g, " "), p]));
  const localPhotos = new Set(ASSETS.photos);

  const index: unknown[] = [];
  const pool: unknown[] = [];
  const usedClubs = new Set<string>();

  for (const wd of players) {
    if (!wd.name) continue;
    const sitelinks = selection[wd.id] ?? 8;
    const curated = wd.wiki ? curatedByWiki.get(wd.wiki) : undefined;
    const positions = wd.positions.map((q) => posMap.get(q)).filter(Boolean) as Pos[];
    const eaPre = findEaFor(wd.id);
    const pos: Pos = curated?.pos ?? eaPre?.pos ?? positions[0] ?? "CM";
    const alt = curated?.alt ?? [...new Set(positions.slice(1))].filter((p) => p !== pos);

    const stints = wd.career.filter((s) => clubs.has(s.club) || true);
    const senior = stints.filter((s) => isSeniorNational(clubs.get(s.club)));
    const clubStints = stints.filter((s) => !isNational(clubs.get(s.club)));
    const nationFromTeam = senior.length ? countryCode(clubs.get(senior[0].club)?.country ?? undefined) : null;
    const nation = curated?.nation ?? nationFromTeam ?? countryCode(wd.sport[0]) ?? countryCode(wd.citizen[0]) ?? "";

    // Iconic club: most appearances, then longest stay.
    const iconic = [...clubStints].sort((a, b) => (b.apps ?? 0) - (a.apps ?? 0) || ((b.to ?? 2026) - (b.from ?? 2026)) - ((a.to ?? 2026) - (a.from ?? 2026)))[0];
    const caps = curated?.caps ?? senior.reduce((n, s) => n + (s.apps ?? 0), 0);
    const intlGoals = senior.reduce((n, s) => n + (s.goals ?? 0), 0);
    const leagueGoals = clubStints.reduce((n, s) => n + (s.goals ?? 0), 0);
    const bdo = curated?.bdo ?? new Set(wd.awards.filter((a) => a.id === "Q166177").map((a) => a.year)).size;
    const eaRow = findEaFor(wd.id);
    if (eaRow) matchedEa.add(eaRow.ea);
    const rating = curated?.rating ?? eaRow?.rating ?? fameRating(sitelinks);
    const born = wd.born ?? curated?.born ?? 0;
    const fame = Math.min(1, Math.log(sitelinks / 8) / Math.log(220 / 8));
    const photo = curated && localPhotos.has(curated.id) ? `/players/${curated.id}.webp` : eaRow?.face ?? (wd.image ? commons(wd.image, 256) : null);
    const career = clubStints
      .filter((s) => s.from)
      .sort((a, b) => (a.from ?? 0) - (b.from ?? 0) || (a.to ?? 3000) - (b.to ?? 3000))
      .map((s) => [s.club, s.from, s.to, s.loan ? 1 : 0, s.apps ?? 0, s.goals ?? 0]);

    // Compact index row for everyone.
    index.push([wd.id, wd.name, born, nation, pos, iconic?.club ?? "", Math.round(fame * 100) / 100, wd.height ?? 0, wd.number[0] ?? ""]);
    if (iconic) usedClubs.add(iconic.club);

    if (sitelinks >= POOL_MIN_SITELINKS || curated || (eaRow && eaRow.rating >= 75)) {
      for (const s of clubStints) usedClubs.add(s.club);
      for (const s of senior) usedClubs.add(s.club);
      pool.push({
        id: wd.id,
        legacy: curated?.id ?? null,
        name: wd.name,
        nation,
        pos,
        alt,
        born,
        height: wd.height ?? eaRow?.height ?? curated?.height ?? 0,
        foot: eaRow?.foot ?? curated?.foot ?? "R",
        club: iconic?.club ?? "",
        number: Number(wd.number[0]) || curated?.number || 0,
        era: born ? `${Math.floor((born + 27) / 10) * 10}s` : "",
        bdo,
        goals: curated?.verified ? curated.goals : null,
        leagueGoals,
        intlGoals,
        caps,
        rating,
        ratingSource: curated ? "curated" : eaRow ? "ea" : "fame",
        attrs: curated?.attrs ?? eaRow?.attrs ?? derivedAttrs(wd.id, pos, rating),
        career,
        ucl: curated?.ucl ?? null,
        wc: curated?.wc ?? null,
        intl: curated?.intl ?? null,
        leagues: curated?.leagues ?? null,
        fame: Math.round(fame * 1000) / 1000,
        photo,
      });
    }
  }

  // Current players EA has that our Wikidata selection doesn't.
  const eaClubs: Record<string, [string, string | null, number, string | null]> = {};
  let eaOnly = 0;
  /** EA shows surnames ("De Gea", "Carvajal"); give EA-only players a first name too. */
  const eaFullName = (e: EaRow) => {
    const isSurname = e.first && !norm(e.name).includes(norm(e.first)) && norm(e.last).startsWith(norm(e.name));
    return isSurname ? `${e.first} ${e.name}` : e.name;
  };
  for (const e of ea) {
    if (matchedEa.has(e.ea)) continue;
    e.name = eaFullName(e);
    const nation = eaNationCode(e.nation);
    const clubId = clubByKey.get(clubKey(e.club)) ?? `ea-club-${e.clubId}`;
    if (clubId.startsWith("ea-club-")) eaClubs[clubId] = [e.club, null, 0, e.crest];
    else usedClubs.add(clubId);
    const fame = Math.max(0, Math.min(1, (e.rating - 60) / 35)) * 0.5;
    index.push([`ea-${e.ea}`, e.name, e.born, nation, e.pos, clubId, Math.round(fame * 100) / 100, e.height, ""]);
    if (e.rating >= 75) {
      pool.push({
        id: `ea-${e.ea}`, legacy: null, name: e.name, nation, pos: e.pos, alt: e.alt, born: e.born, height: e.height, foot: e.foot,
        club: clubId, number: 0, era: `${Math.floor((e.born + 27) / 10) * 10}s`, bdo: 0, goals: null, leagueGoals: 0, intlGoals: 0, caps: 0,
        rating: e.rating, ratingSource: "ea", attrs: e.attrs, career: [[clubId, new Date().getFullYear() - 1, null, 0, 0, 0]],
        ucl: null, wc: null, intl: null, leagues: null, fame: Math.round(fame * 1000) / 1000, photo: e.face,
      });
    }
    eaOnly++;
  }

  // Nations: FIFA code → [name, flag]. EA flag art where EA has the nation, else the Wikimedia flag.
  const nationsOut: Record<string, [string, string | null]> = {};
  for (const c of countries.values()) {
    const code = c.fifa ?? c.iso3;
    if (code && c.name && !nationsOut[code]) nationsOut[code] = [c.name, c.flag ? commons(c.flag, 64) : null];
  }
  for (const e of ea) {
    const code = eaNationCode(e.nation);
    nationsOut[code] = [nationsOut[code]?.[0] ?? e.nation, e.flag];
  }

  const clubsOut: Record<string, [string, string | null, number, string | null] | [string, string | null, number, string | null, [string, string]]> = { ...eaClubs };
  for (const id of usedClubs) {
    const c = clubs.get(id);
    if (!c?.name) continue;
    const legacy = Object.entries(codeToQid).find(([, q]) => q === id)?.[0];
    const crest = legacy && ASSETS.crests.includes(legacy) ? `/crests/${legacy}.png` : c.logo ? commons(c.logo, 128) : null;
    const kit = legacy ? LEGACY_KITS[legacy] : undefined;
    const display = c.name.replace(/\s+(A\.?F\.?C\.?|F\.?C\.?|C\.?F\.?|S\.?C\.?|S\.?S\.?D\.?|AFC|FC|CF|SC)$/u, "").trim() || c.name;
    clubsOut[id] = kit ? [display, countryCode(c.country ?? undefined), isNational(c) ? 1 : 0, crest, kit] : [display, countryCode(c.country ?? undefined), isNational(c) ? 1 : 0, crest];
  }

  await mkdir(OUT, { recursive: true });
  // Compact rows: column order from POOL_COLUMNS, attrs as an array, photo as a short code.
  const rows = (pool as Record<string, unknown>[]).map((r) =>
    POOL_COLUMNS.map((c) => {
      const v = r[c];
      if (c === "attrs") {
        const a = v as Record<string, number>;
        return [a.pac, a.sho, a.pas, a.dri, a.def, a.phy];
      }
      if (c === "photo") return encodePhoto(v as string | null);
      if (c === "alt") return (v as string[]).length ? v : 0;
      return v ?? 0;
    }),
  );
  await writeFile(join(OUT, "pool.json"), JSON.stringify(rows));
  await writeFile(join(OUT, "index.json"), JSON.stringify(index));
  await writeFile(join(OUT, "clubs.json"), JSON.stringify(clubsOut));
  await writeFile(join(OUT, "nations.json"), JSON.stringify(nationsOut));
  await writeFile(join(ROOT, "src/data/club-codes.json"), JSON.stringify(codeToQid, null, 1) + "\n");
  const unmatchedCurated = SAMPLE_PLAYERS.filter((p) => !players.some((w) => w.wiki === TITLES[p.id]?.replace(/_/g, " "))).map((p) => p.id);
  console.log(`EA: ${ea.length} players, ${matchedEa.size} matched to Wikidata, ${eaOnly} added as current-only`);
  console.log(`pool ${pool.length}, index ${index.length}, clubs ${Object.keys(clubsOut).length}, legacy codes mapped ${Object.keys(codeToQid).length}/${Object.keys(LEGACY_CLUBS).length}`);
  console.log(`curated not yet matched: ${unmatchedCurated.length ? unmatchedCurated.join(", ") : "none"}`);
}

main();
