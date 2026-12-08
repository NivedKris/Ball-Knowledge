/**
 * Downloads country flags (Wikimedia Commons) and club crests (the club's
 * Wikipedia infobox image) into public/flags and public/crests as small PNGs,
 * and writes src/data/assets.json listing what exists (flags, crests, player photos).
 * Run: npx tsx scripts/data/wiki-assets.ts
 */
import { mkdir, writeFile, access, readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { CLUBS } from "../../src/data/clubs";
import { CRESTS } from "./crest-titles";
import { SAMPLE_PLAYERS } from "../../src/data/players.sample";

const ROOT = join(import.meta.dirname, "../..");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const FLAGS: Record<string, string> = {
  ARG: "Argentina", BRA: "Brazil", URU: "Uruguay", POR: "Portugal", NED: "the_Netherlands", FRA: "France", ESP: "Spain",
  FRG: "Germany", GER: "Germany", ENG: "England", SCO: "Scotland", WAL: "Wales", NIR: "Northern_Ireland_(1953–1972)",
  IRL: "Ireland", ITA: "Italy", TCH: "the_Czech_Republic", CZE: "the_Czech_Republic", URS: "the_Soviet_Union",
  UKR: "Ukraine", HUN: "Hungary", DEN: "Denmark", BUL: "Bulgaria", CRO: "Croatia", POL: "Poland", NOR: "Norway",
  SWE: "Sweden", BEL: "Belgium", SRB: "Serbia", LBR: "Liberia", EGY: "Egypt", CIV: "Côte_d'Ivoire", CMR: "Cameroon",
  MAR: "Morocco", KOR: "South_Korea",
};


async function get(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA }, redirect: "follow" });
    if (res.status !== 429 && res.status < 500) return res;
    await sleep((Number(res.headers.get("retry-after")) || 5 * 2 ** attempt) * 1000);
  }
  throw new Error(`failed ${url}`);
}

const exists = (p: string) => access(p).then(() => true, () => false);

/** Finds a club's Wikipedia article by name, keeping only football-club pages. */
async function resolveClubTitle(name: string, country: string): Promise<string | null> {
  for (const q of [`${name} football club`, `${name} ${country} football`, name]) {
    const res = (await (
      await get(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=5&format=json&srprop=snippet`)
    ).json()) as { query?: { search: { title: string; snippet: string }[] } };
    await sleep(400);
    for (const hit of res.query?.search ?? []) {
      const text = `${hit.title} ${hit.snippet}`.toLowerCase();
      if (/list of|season|stadium|women|rivalry|derby|history of/.test(hit.title.toLowerCase())) continue;
      if (/football club|soccer club|footballing club|professional football|association football club|football team|sports club/.test(text)) {
        return hit.title.replace(/ /g, "_");
      }
    }
  }
  return null;
}

async function save(buf: Buffer, out: string, box: { width: number; height: number; fit: "inside" | "contain" }) {
  await sharp(buf, { density: 300 })
    .resize(box.width, box.height, { fit: box.fit, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(out);
}

async function main() {
  await mkdir(join(ROOT, "public/flags"), { recursive: true });
  await mkdir(join(ROOT, "public/crests"), { recursive: true });
  const flags: string[] = [];
  const crests: string[] = [];
  const problems: string[] = [];

  const nations = new Set(SAMPLE_PLAYERS.map((p) => p.nation));
  for (const code of nations) {
    const out = join(ROOT, `public/flags/${code}.png`);
    if (!(await exists(out))) {
      const file = FLAGS[code];
      if (!file) {
        problems.push(`flag ${code}: no file name`);
        continue;
      }
      try {
        const res = await get(`https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_${encodeURIComponent(file)}.svg?width=96`);
        if (!res.ok) throw new Error(String(res.status));
        await save(Buffer.from(await res.arrayBuffer()), out, { width: 48, height: 32, fit: "contain" });
        await sleep(300);
      } catch (e) {
        problems.push(`flag ${code}: ${(e as Error).message}`);
        continue;
      }
    }
    flags.push(code);
  }

  // Every club in the app: player careers, iconic clubs, career-mode pools.
  const clubs = new Set(Object.keys(CLUBS));
  const resolved: Record<string, string> = {};
  for (const code of clubs) {
    const out = join(ROOT, `public/crests/${code}.png`);
    if (!(await exists(out))) {
      let title: string | null | undefined = CRESTS[code];
      if (!title) {
        title = await resolveClubTitle(CLUBS[code].name, CLUBS[code].country);
        if (!title) {
          problems.push(`crest ${code} (${CLUBS[code].name}): no article found`);
          continue;
        }
        resolved[code] = title;
      }
      try {
        const json = (await (
          await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text&section=0&format=json&formatversion=2&redirects=1`)
        ).json()) as { parse?: { text: string } };
        const html = json.parse?.text ?? "";
        const m = html.match(/class="infobox[\s\S]*?<img[^>]+src="([^"]+)"/);
        if (!m) throw new Error("no infobox image");
        const src = "https:" + m[1].replace(/&amp;/g, "&").replace(/\/\d+px-/, "/250px-");
        await sleep(500);
        const img = await get(src);
        if (!img.ok) throw new Error(`image ${img.status}`);
        await save(Buffer.from(await img.arrayBuffer()), out, { width: 64, height: 64, fit: "contain" });
        await sleep(500);
      } catch (e) {
        problems.push(`crest ${code}: ${(e as Error).message}`);
        continue;
      }
    }
    crests.push(code);
    console.log(`crest ${code} ok`);
  }

  await writeFile(join(ROOT, "scripts/data/club-titles.resolved.json"), JSON.stringify(resolved, null, 1) + "\n");
  const photos = (await readdir(join(ROOT, "public/players"))).filter((f) => f.endsWith(".webp")).map((f) => f.replace(".webp", ""));
  await writeFile(join(ROOT, "src/data/assets.json"), JSON.stringify({ flags: flags.sort(), crests: crests.sort(), photos: photos.sort() }) + "\n");
  console.log(`flags ${flags.length}, crests ${crests.length}\nProblems:\n${problems.join("\n") || "none"}`);
}

main();
