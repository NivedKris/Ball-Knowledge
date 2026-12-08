/**
 * Downloads every selected player (and later every club/country) through the
 * Wikidata entity API, 50 per request, most famous first, keeping only the
 * fields we use. Resumable: each batch is cached as scripts/.cache/wd/ent/<kind>-NNNN.json.
 *
 *   npx tsx scripts/data/wd-entities.ts players
 *   npx tsx scripts/data/wd-entities.ts clubs       # after players
 *   npx tsx scripts/data/wd-entities.ts countries   # after clubs
 */
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
const CACHE = join(ROOT, "scripts/.cache/wd");
const DIR = join(CACHE, "ent");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const exists = (p: string) => access(p).then(() => true, () => false);

type Snak = { datavalue?: { value?: unknown } };
type Statement = { mainsnak?: Snak; qualifiers?: Record<string, Snak[]>; rank?: string };
type Entity = {
  id: string;
  missing?: string;
  labels?: Record<string, { value: string }>;
  sitelinks?: Record<string, { title: string }>;
  claims?: Record<string, Statement[]>;
};

const idOf = (s?: Snak) => (s?.datavalue?.value as { id?: string } | undefined)?.id;
const yearOf = (s?: Snak) => {
  const t = (s?.datavalue?.value as { time?: string } | undefined)?.time;
  return t ? Number(t.slice(1, 5)) : null;
};
const amountOf = (s?: Snak) => {
  const v = s?.datavalue?.value as { amount?: string; unit?: string } | undefined;
  if (!v?.amount) return null;
  const n = Number(v.amount);
  return v.unit?.endsWith("Q11573") ? Math.round(n * 100) : Math.round(n); // metres → cm
};
const str = (s?: Snak) => (typeof s?.datavalue?.value === "string" ? (s.datavalue.value as string) : null);
const ids = (e: Entity, p: string) => (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated").map((c) => idOf(c.mainsnak)).filter(Boolean) as string[];

function compactPlayer(e: Entity) {
  const c = e.claims ?? {};
  return {
    id: e.id,
    name: e.labels?.en?.value ?? null,
    wiki: e.sitelinks?.enwiki?.title ?? null,
    born: yearOf(c.P569?.[0]?.mainsnak),
    height: amountOf(c.P2048?.[0]?.mainsnak),
    image: str(c.P18?.[0]?.mainsnak),
    sport: ids(e, "P1532"),
    citizen: ids(e, "P27"),
    positions: ids(e, "P413"),
    number: (c.P1618 ?? []).map((s) => str(s.mainsnak)).filter(Boolean),
    awards: (c.P166 ?? []).map((s) => ({ id: idOf(s.mainsnak), year: yearOf(s.qualifiers?.P585?.[0]) })).filter((a) => a.id),
    career: (c.P54 ?? [])
      .filter((s) => s.rank !== "deprecated")
      .map((s) => ({
        club: idOf(s.mainsnak),
        from: yearOf(s.qualifiers?.P580?.[0]),
        to: yearOf(s.qualifiers?.P582?.[0]),
        loan: (s.qualifiers?.P1642 ?? []).some((q) => idOf(q) === "Q2914547"),
        apps: amountOf(s.qualifiers?.P1350?.[0]),
        goals: amountOf(s.qualifiers?.P1351?.[0]),
      }))
      .filter((s) => s.club),
  };
}

function compactClub(e: Entity) {
  const c = e.claims ?? {};
  return {
    id: e.id,
    name: e.labels?.en?.value ?? null,
    wiki: e.sitelinks?.enwiki?.title ?? null,
    country: ids(e, "P17")[0] ?? null,
    logo: str(c.P154?.[0]?.mainsnak),
    types: ids(e, "P31"),
    founded: yearOf(c.P571?.[0]?.mainsnak),
    colors: ids(e, "P6364"),
  };
}

function compactCountry(e: Entity) {
  const c = e.claims ?? {};
  return {
    id: e.id,
    name: e.labels?.en?.value ?? null,
    fifa: str(c.P3441?.[0]?.mainsnak),
    iso3: str(c.P298?.[0]?.mainsnak),
    flag: str(c.P41?.[0]?.mainsnak),
  };
}

async function fetchBatch(batch: string[]): Promise<Entity[]> {
  const url =
    "https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims|sitelinks&languages=en&sitefilter=enwiki&ids=" +
    batch.join("|");
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
      if (res.status === 429 || res.status >= 500) {
        await sleep((Number(res.headers.get("retry-after")) || 10 * 2 ** attempt) * 1000);
        continue;
      }
      const json = (await res.json()) as { entities?: Record<string, Entity> };
      return Object.values(json.entities ?? {}).filter((e) => !e.missing);
    } catch {
      await sleep(5000 * (attempt + 1));
    }
  }
  throw new Error("batch failed");
}

async function run<T>(kind: string, all: string[], compact: (e: Entity) => T) {
  await mkdir(DIR, { recursive: true });
  const batches = Math.ceil(all.length / 50);
  let done = 0;
  for (let b = 0; b < batches; b++) {
    const file = join(DIR, `${kind}-${String(b).padStart(4, "0")}.json`);
    if (await exists(file)) {
      done++;
      continue;
    }
    const entities = await fetchBatch(all.slice(b * 50, b * 50 + 50));
    await writeFile(file, JSON.stringify(entities.map(compact)));
    done++;
    if (done % 25 === 0 || done === batches) console.log(`${kind}: ${done}/${batches} batches`);
    await sleep(600);
  }
}

/** Clubs and countries are cached as one map per kind, so re-runs only fetch new ids. */
async function runById<T extends { id: string }>(kind: string, all: string[], compact: (e: Entity) => T) {
  await mkdir(DIR, { recursive: true });
  const file = join(DIR, `${kind}-map.json`);
  const map: Record<string, T> = (await exists(file)) ? JSON.parse(await readFile(file, "utf8")) : {};
  const todo = all.filter((id) => !map[id]);
  console.log(`${kind}: ${all.length} total, ${todo.length} to fetch`);
  for (let i = 0; i < todo.length; i += 50) {
    const entities = await fetchBatch(todo.slice(i, i + 50));
    for (const e of entities) map[e.id] = compact(e);
    if ((i / 50) % 20 === 0 || i + 50 >= todo.length) {
      await writeFile(file, JSON.stringify(map));
      console.log(`${kind}: ${Math.min(i + 50, todo.length)}/${todo.length}`);
    }
    await sleep(700);
  }
  await writeFile(file, JSON.stringify(map));
}

async function readAll(kind: string): Promise<Record<string, unknown>[]> {
  const mapFile = join(DIR, `${kind}-map.json`);
  if (kind !== "players" && (await exists(mapFile))) return Object.values(JSON.parse(await readFile(mapFile, "utf8")) as Record<string, Record<string, unknown>>);
  const files = (await readdir(DIR)).filter((f) => f.startsWith(kind + "-")).sort();
  const out: Record<string, unknown>[] = [];
  for (const f of files) out.push(...(JSON.parse(await readFile(join(DIR, f), "utf8")) as Record<string, unknown>[]));
  return out;
}

async function main() {
  const kind = process.argv[2];
  if (kind === "players") {
    const selection = JSON.parse(await readFile(join(CACHE, "selection.json"), "utf8")) as Record<string, number>;
    const order = Object.entries(selection).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
    await run("players", order, compactPlayer);
  } else if (kind === "clubs") {
    const players = (await readAll("players")) as { career: { club: string }[]; sport: string[]; citizen: string[] }[];
    const clubIds = [...new Set(players.flatMap((p) => p.career.map((c) => c.club)))].sort();
    await runById("clubs", clubIds, compactClub);
  } else if (kind === "countries") {
    const players = (await readAll("players")) as { sport: string[]; citizen: string[] }[];
    const clubs = (await readAll("clubs")) as { country: string | null }[];
    const ids = [...new Set([...players.flatMap((p) => [...p.sport, ...p.citizen]), ...(clubs.map((c) => c.country).filter(Boolean) as string[])])].sort();
    await runById("countries", ids, compactCountry);
  } else console.log("usage: players | clubs | countries");
}

main();
