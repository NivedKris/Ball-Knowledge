/**
 * EA SPORTS FC ratings snapshot (the public ratings site's JSON API).
 * Pages through every player, 100 per request, ~1 request/second, caching each
 * page in scripts/.cache/ea. Then writes a compact scripts/.cache/ea/ea.json (build input only;
 * scripts/data/build-dataset.ts merges it into the shipped files).
 *
 *   npx tsx scripts/data/ea-snapshot.ts           download missing pages + compact
 *   npx tsx scripts/data/ea-snapshot.ts --compact compact only
 */
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
const CACHE = join(ROOT, "scripts/.cache/ea");
const API = "https://drop-api.ea.com/rating/ea-sports-fc";
const UA = "Mozilla/5.0 (X11; Linux x86_64) BallKnowledgeDataBot/0.1 (private fan project)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const exists = (p: string) => access(p).then(() => true, () => false);

type EaItem = {
  id: number;
  overallRating: number;
  firstName: string;
  lastName: string;
  commonName: string | null;
  birthdate: string;
  height: number;
  preferredFoot: number;
  leagueName: string;
  avatarUrl: string;
  shieldUrl: string;
  position: { shortLabel: string; positionType?: { id: string } };
  alternatePositions?: { shortLabel: string }[];
  nationality: { id: number; label: string; imageUrl: string } | null;
  team: { id: number; label: string; imageUrl: string } | null;
  stats: Record<string, { value: number }>;
  gender?: { id: number };
};

async function getPage(offset: number) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(`${API}?limit=100&offset=${offset}&locale=en`, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (res.ok) return (await res.json()) as { items: EaItem[]; totalItems: number };
      await sleep(3000 * (attempt + 1));
    } catch {
      await sleep(3000 * (attempt + 1));
    }
  }
  throw new Error(`page ${offset} failed`);
}

async function download() {
  await mkdir(CACHE, { recursive: true });
  const first = await getPage(0);
  await writeFile(join(CACHE, "page-00000.json"), JSON.stringify(first.items));
  const total = first.totalItems;
  console.log(`total ${total}`);
  for (let offset = 100; offset < total; offset += 100) {
    const file = join(CACHE, `page-${String(offset).padStart(5, "0")}.json`);
    if (await exists(file)) continue;
    const page = await getPage(offset);
    await writeFile(file, JSON.stringify(page.items));
    if ((offset / 100) % 20 === 0) console.log(`${offset}/${total}`);
    await sleep(900);
  }
}

/** Maps EA's detailed positions onto ours. */
const POS: Record<string, string> = {
  GK: "GK", CB: "CB", LB: "FB", RB: "FB", LWB: "FB", RWB: "FB", CDM: "CDM", CM: "CM", CAM: "CAM",
  LM: "W", RM: "W", LW: "W", RW: "W", CF: "ST", ST: "ST",
};

async function compact() {
  const files = (await readdir(CACHE)).filter((f) => f.startsWith("page-")).sort();
  const seen = new Set<number>();
  const out: unknown[] = [];
  const stat = (i: EaItem, k: string) => i.stats?.[k]?.value ?? 0;
  for (const f of files) {
    for (const i of JSON.parse(await readFile(join(CACHE, f), "utf8")) as EaItem[]) {
      if (seen.has(i.id) || (i.gender && i.gender.id !== 0)) continue;
      seen.add(i.id);
      const [m, d, y] = i.birthdate.split(" ")[0].split("/").map(Number);
      out.push({
        ea: i.id,
        name: i.commonName || `${i.firstName} ${i.lastName}`.trim(),
        first: i.firstName,
        last: i.lastName,
        born: y,
        dob: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        height: i.height,
        foot: i.preferredFoot === 1 ? "R" : "L",
        rating: i.overallRating,
        pos: POS[i.position.shortLabel] ?? "CM",
        posLabel: i.position.shortLabel,
        alt: [...new Set((i.alternatePositions ?? []).map((p) => POS[p.shortLabel]).filter((p) => p && p !== POS[i.position.shortLabel]))],
        nation: i.nationality?.label ?? "",
        nationId: i.nationality?.id ?? 0,
        flag: i.nationality?.imageUrl ?? null,
        club: i.team?.label ?? "Free agent",
        clubId: i.team?.id ?? 0,
        crest: i.team?.imageUrl ?? null,
        league: i.leagueName,
        face: i.avatarUrl,
        card: i.shieldUrl,
        attrs: POS[i.position.shortLabel] === "GK" ? {
          pac: stat(i, "gkDiving"),
          sho: stat(i, "gkHandling"),
          pas: stat(i, "gkKicking"),
          dri: stat(i, "gkReflexes"),
          def: stat(i, "sprintSpeed"),
          phy: stat(i, "gkPositioning"),
        } : {
          pac: stat(i, "pac") || Math.round((stat(i, "acceleration") + stat(i, "sprintSpeed")) / 2),
          sho: stat(i, "sho") || Math.round((stat(i, "finishing") + stat(i, "shotPower") + stat(i, "longShots")) / 3),
          pas: stat(i, "pas") || Math.round((stat(i, "shortPassing") + stat(i, "longPassing") + stat(i, "vision")) / 3),
          dri: stat(i, "dri") || Math.round((stat(i, "dribbling") + stat(i, "ballControl") + stat(i, "agility")) / 3),
          def: stat(i, "def") || Math.round((stat(i, "standingTackle") + stat(i, "slidingTackle") + stat(i, "interceptions")) / 3),
          phy: stat(i, "phy") || Math.round((stat(i, "strength") + stat(i, "stamina") + stat(i, "aggression")) / 3),
        },
      });
    }
  }
  
  await writeFile(join(CACHE, "ea.json"), JSON.stringify(out));
  console.log(`ea players: ${out.length}`);
}

async function main() {
  if (!process.argv.includes("--compact")) await download();
  await compact();
}

main();
