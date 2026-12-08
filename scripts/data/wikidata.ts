/**
 * Wikidata player pipeline (CC0 data). Resumable; everything is cached in
 * scripts/.cache/wd so a re-run never re-downloads.
 *
 *   npx tsx scripts/data/wikidata.ts select    # pick players by fame (sitelink count)
 *   npx tsx scripts/data/wikidata.ts fetch     # bulk SPARQL: bio, nationality, positions, careers
 *   npx tsx scripts/data/wikidata.ts clubs     # every club and country they're linked to
 *   npx tsx scripts/data/wikidata.ts all       # all of the above
 *
 * Everything goes through the query service (bulk CSV via curl), not the
 * per-entity API, which rate-limits hard at this volume. Node's fetch also
 * truncates big query-service responses, hence curl.
 *
 * "Fame" = number of Wikipedia language editions with an article on the player
 * (wikibase:sitelinks). Messi ~200; a solid pro ~10.
 */
import { execFile } from "node:child_process";
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileP = promisify(execFile);
const ROOT = join(import.meta.dirname, "../..");
export const CACHE = join(ROOT, "scripts/.cache/wd");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
export const MIN_SITELINKS = 8;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const exists = (p: string) => access(p).then(() => true, () => false);

// ── CSV parsing (RFC 4180: quoted fields may contain commas, quotes, newlines)
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** SPARQL → rows keyed by column name. Retries with backoff. */
async function query(sparql: string): Promise<Record<string, string>[]> {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const { stdout } = await execFileP(
        "curl",
        ["-s", "-G", "--max-time", "150", "-A", UA, "-H", "Accept: text/csv", "--data-urlencode", `query=${sparql}`, "https://query.wikidata.org/sparql"],
        { maxBuffer: 512 * 1024 * 1024 },
      );
      const rows = parseCsv(stdout);
      const header = rows[0] ?? [];
      const looksValid = header.length > 0 && !stdout.startsWith("<") && !stdout.includes("TimeoutException") && !stdout.includes("Too Many Requests");
      if (looksValid) {
        return rows
          .slice(1)
          .filter((r) => r.length === header.length)
          .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
      }
      console.log(`  retry ${attempt + 1}: ${stdout.slice(0, 100).replace(/\s+/g, " ")}`);
    } catch (e) {
      console.log(`  retry ${attempt + 1}: ${(e as Error).message.slice(0, 100)}`);
    }
    await sleep(8000 * (attempt + 1));
  }
  throw new Error("query failed");
}

export const qid = (uri: string) => uri.split("/").pop() ?? uri;

// ── 1. select ────────────────────────────────────────────────────────────
/** Sitelink bands, small enough that each query finishes inside the 60s limit. */
const BANDS: [number, number][] = [
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 14], [14, 16], [16, 19], [19, 23], [23, 30], [30, 45], [45, 1000],
];

async function select() {
  const out: Record<string, number> = {};
  for (const [lo, hi] of BANDS) {
    const rows = await query(`SELECT ?p ?s WHERE { ?p wdt:P106 wd:Q937857 ; wikibase:sitelinks ?s . FILTER(?s >= ${lo} && ?s < ${hi}) }`);
    for (const r of rows) out[qid(r.p)] = Number(r.s);
    console.log(`sitelinks ${lo}–${hi - 1}: ${rows.length} (total ${Object.keys(out).length})`);
    await sleep(2000);
  }
  await writeFile(join(CACHE, "selection.json"), JSON.stringify(out));
}

// ── 2. players ───────────────────────────────────────────────────────────
/** A slice of the selected players: a sitelink band, optionally split by QID number mod `parts`. */
function slice(lo: number, hi: number, part = 0, parts = 1) {
  const split =
    parts > 1 ? `BIND(xsd:integer(STRAFTER(STR(?p), "entity/Q")) AS ?n) FILTER(?n - ${parts} * FLOOR(?n / ${parts}) = ${part})` : "";
  return `?p wdt:P106 wd:Q937857 ; wikibase:sitelinks ?s . FILTER(?s >= ${lo} && ?s < ${hi}) ${split}`;
}

const QUERIES: Record<string, (sl: string) => string> = {
  bio: (sl) => `SELECT ?p ?label ?born WHERE { ${sl}
    OPTIONAL { ?p rdfs:label ?label FILTER(LANG(?label) = "en") } OPTIONAL { ?p wdt:P569 ?born } }`,
  media: (sl) => `SELECT ?p ?height ?image WHERE { ${sl}
    OPTIONAL { ?p wdt:P2048 ?height } OPTIONAL { ?p wdt:P18 ?image } }`,
  article: (sl) => `SELECT ?p ?article WHERE { ${sl}
    ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }`,
  nation: (sl) => `SELECT ?p ?kind ?country WHERE { ${sl}
    { ?p wdt:P1532 ?country BIND("sport" AS ?kind) } UNION { ?p wdt:P27 ?country BIND("citizen" AS ?kind) } }`,
  position: (sl) => `SELECT ?p ?pos WHERE { ${sl} ?p wdt:P413 ?pos }`,
  career: (sl) => `SELECT ?p ?club ?start ?end ?apps ?goals WHERE { ${sl}
    ?p p:P54 ?st . ?st ps:P54 ?club .
    OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
    OPTIONAL { ?st pq:P1350 ?apps } OPTIONAL { ?st pq:P1351 ?goals } }`,
};

/** Low-fame bands are huge; split them so each query stays under the time limit. */
const PARTS: Record<number, number> = { 8: 8, 9: 6, 10: 5, 11: 4, 12: 5, 14: 4, 16: 4, 19: 4, 23: 3, 30: 2 };

async function fetchPlayers() {
  const dir = join(CACHE, "q");
  await mkdir(dir, { recursive: true });
  for (const kind of Object.keys(QUERIES)) {
    for (const [lo, hi] of BANDS) {
      const parts = PARTS[lo] ?? 1;
      for (let part = 0; part < parts; part++) {
        const file = join(dir, `${kind}-${lo}-${part}.json`);
        if (await exists(file)) continue;
        // An empty batch means the service timed out mid-response: retry, and never cache it.
        let rows: Record<string, string>[] = [];
        for (let attempt = 0; attempt < 3 && rows.length === 0; attempt++) {
          if (attempt > 0) await sleep(15000 * attempt);
          try {
            rows = await query(QUERIES[kind](slice(lo, hi, part, parts)));
          } catch {
            rows = [];
          }
        }
        if (rows.length === 0) {
          console.log(`${kind} ${lo}–${hi - 1} part ${part + 1}/${parts}: still empty, will retry on the next run`);
          continue;
        }
        await writeFile(file, JSON.stringify(rows));
        console.log(`${kind} ${lo}–${hi - 1} part ${part + 1}/${parts}: ${rows.length} rows`);
        await sleep(2500);
      }
    }
  }
}

// ── 3. clubs and countries ───────────────────────────────────────────────
export async function readRows(prefix: string): Promise<Record<string, string>[]> {
  const dir = join(CACHE, "q");
  const files = (await readdir(dir)).filter((f) => f.startsWith(prefix + "-"));
  const out: Record<string, string>[] = [];
  for (const f of files) out.push(...(JSON.parse(await readFile(join(dir, f), "utf8")) as Record<string, string>[]));
  return out;
}

async function fetchClubs() {
  const career = await readRows("career");
  const nation = await readRows("nation");
  const clubIds = [...new Set(career.map((r) => qid(r.club)))];
  const countryIds = new Set(nation.map((r) => qid(r.country)));
  const clubs: Record<string, string>[] = [];
  console.log(`clubs: ${clubIds.length}`);
  for (let i = 0; i < clubIds.length; i += 400) {
    const values = clubIds.slice(i, i + 400).map((id) => `wd:${id}`).join(" ");
    const rows = await query(`SELECT ?club ?label ?country ?logo ?type ?sitelinks WHERE { VALUES ?club { ${values} }
      OPTIONAL { ?club rdfs:label ?label FILTER(LANG(?label) = "en") }
      OPTIONAL { ?club wdt:P17 ?country } OPTIONAL { ?club wdt:P154 ?logo }
      OPTIONAL { ?club wdt:P31 ?type } OPTIONAL { ?club wikibase:sitelinks ?sitelinks } }`);
    clubs.push(...rows);
    for (const r of rows) if (r.country) countryIds.add(qid(r.country));
    if ((i / 400) % 10 === 0) console.log(`clubs ${Math.min(i + 400, clubIds.length)}/${clubIds.length}`);
    await sleep(1500);
  }
  await writeFile(join(CACHE, "clubs.json"), JSON.stringify(clubs));

  const ids = [...countryIds];
  const countries: Record<string, string>[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const values = ids.slice(i, i + 300).map((id) => `wd:${id}`).join(" ");
    countries.push(
      ...(await query(`SELECT ?country ?label ?fifa ?iso ?flag WHERE { VALUES ?country { ${values} }
        OPTIONAL { ?country rdfs:label ?label FILTER(LANG(?label) = "en") }
        OPTIONAL { ?country wdt:P3441 ?fifa } OPTIONAL { ?country wdt:P298 ?iso } OPTIONAL { ?country wdt:P41 ?flag } }`)),
    );
    await sleep(1500);
  }
  await writeFile(join(CACHE, "countries.json"), JSON.stringify(countries));
  console.log(`countries: ${countries.length} rows`);
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  const step = process.argv[2] ?? "all";
  if (step === "select" || (step === "all" && !(await exists(join(CACHE, "selection.json"))))) await select();
  if (step === "fetch" || step === "all") await fetchPlayers();
  if (step === "clubs" || step === "all") await fetchClubs();
}

if (process.argv[1]?.endsWith("wikidata.ts")) main();
