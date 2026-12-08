/**
 * Pulls real data for every player in the dataset from English Wikipedia:
 *   - photo: the article's lead image, face-cropped to 256×256 WebP → public/players/<id>.webp
 *   - club goals: the "Career total" row of the club career-statistics table (all competitions)
 *   - caps + international goals: senior national-team rows in the infobox
 * Writes src/data/wiki.json. Run: npx tsx scripts/data/wiki-sync.ts [--only=id,id] [--force-photos]
 *
 * Throttled to ~5 requests a second, with a descriptive User-Agent as Wikimedia asks.
 */
import { mkdir, writeFile, access, readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { SAMPLE_PLAYERS } from "../../src/data/players.sample";
import { NATIONS } from "../../src/data/nations";
import { TITLES } from "./titles";

const ROOT = join(import.meta.dirname, "../..");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));


/** Senior national teams as Wikipedia names them in infoboxes. */
const SENIOR_TEAMS = new Set([
  ...Object.values(NATIONS).map((n) => n.name),
  "Czech Republic", "Colombia", "Republic of Ireland", "Ivory Coast", "Côte d'Ivoire", "Korea Republic",
  "FR Yugoslavia", "Serbia and Montenegro", "Yugoslavia", "CIS", "Soviet Union", "West Germany", "East Germany",
]);

const strip = (s: string) =>
  s
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<sup[\s\S]*?<\/sup>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\[[^\]]*\]/g, "")
    .trim();
const num = (s: string) => {
  const n = Number(strip(s).replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

async function get(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.status !== 429 && res.status < 500) return res;
    const retry = Number(res.headers.get("retry-after")) || 5 * 2 ** attempt;
    await sleep(retry * 1000);
  }
  throw new Error(`failed ${url}`);
}

/**
 * Club totals, all competitions. Looks only inside the "Club" career-statistics
 * section (so managerial "Career totals" rows can't match) and takes the last
 * total row there: the career total when a player had several clubs, else the
 * single club's total. Its last cell is goals, the one before is appearances.
 */
function clubTotals(html: string): { apps: number; goals: number } | null {
  const heads = [...html.matchAll(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/g)].map((m) => ({ at: m.index!, text: strip(m[1]) }));
  // The "Club" heading under "Career statistics" (not the biography's "Club career").
  const stats = heads.find((h) => /^career statistics$/i.test(h.text));
  const club = heads.find((h) => (!stats || h.at > stats.at) && /^club( statistics)?$/i.test(h.text));
  if (!club) return null;
  const next = heads.find((h) => h.at > club.at && /international|managerial|honours|national/i.test(h.text));
  const section = html.slice(club.at, next ? next.at : undefined);
  let best: { apps: number; goals: number } | null = null;
  for (const m of section.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => c[1]);
    if (cells.length < 3 || !/^(career )?totals?$/i.test(strip(cells[0]))) continue;
    const nums = cells.map(num).filter((n) => !Number.isNaN(n));
    if (nums.length < 2) continue;
    const goals = nums[nums.length - 1];
    const apps = nums[nums.length - 2];
    if (goals <= apps * 1.2) best = { apps, goals }; // keep the last valid total row
  }
  return best;
}

/** Senior national-team rows in the infobox: sum caps and goals. */
function international(html: string): { caps: number; goals: number } | null {
  const a = html.indexOf('class="infobox');
  if (a < 0) return null;
  const box = html.slice(a, html.indexOf("</table>", a));
  const i = box.indexOf("International career");
  if (i < 0) return { caps: 0, goals: 0 };
  let caps = 0;
  let goals = 0;
  for (const m of box.slice(i).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => strip(c[1]));
    if (cells.length === 1 && /career|record/i.test(cells[0])) break; // next section
    if (cells.length < 4) continue;
    const team = cells[1].replace(/\s+/g, " ");
    if (!SENIOR_TEAMS.has(team)) continue;
    const c = Number(cells[2].replace(/[^\d]/g, ""));
    const g = Number(cells[3].replace(/[^\d]/g, ""));
    if (Number.isFinite(c)) caps += c;
    if (Number.isFinite(g)) goals += g;
  }
  return { caps, goals };
}

type WikiRow = {
  title: string;
  description: string;
  photo: boolean;
  clubGoals: number | null;
  clubApps: number | null;
  caps: number | null;
  intlGoals: number | null;
};

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const force = process.argv.includes("--force-photos");
  await mkdir(join(ROOT, "public/players"), { recursive: true });
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice(7).split(",")) : null;
  const previous = only ? (JSON.parse(await readFile(join(ROOT, "src/data/wiki.json"), "utf8")) as Record<string, WikiRow>) : {};
  const out: Record<string, WikiRow> = { ...previous };
  const problems: string[] = [];

  for (const p of SAMPLE_PLAYERS) {
    if (only && !only.has(p.id)) continue;
    const title = TITLES[p.id];
    if (!title) {
      problems.push(`${p.id}: no title`);
      continue;
    }
    const enc = encodeURIComponent(title);
    const summary = (await (await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${enc}`)).json()) as {
      description?: string;
      thumbnail?: { source: string };
      originalimage?: { source: string };
    };
    await sleep(800);
    const description = summary.description ?? "";
    if (!/football|soccer/i.test(description)) problems.push(`${p.id}: description "${description}"`);

    // Photo
    const photoPath = join(ROOT, `public/players/${p.id}.webp`);
    let photo = await exists(photoPath);
    const src = summary.thumbnail?.source ?? summary.originalimage?.source;
    if (src && (force || !photo)) {
      try {
        const img = Buffer.from(await (await get(src)).arrayBuffer());
        await sharp(img).resize(256, 256, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 78 }).toFile(photoPath);
        photo = true;
      } catch (e) {
        problems.push(`${p.id}: photo failed (${(e as Error).message})`);
      }
      await sleep(800);
    }
    if (!src && !photo) problems.push(`${p.id}: no photo on Wikipedia`);

    // Stats
    const html = await (await get(`https://en.wikipedia.org/api/rest_v1/page/html/${enc}`)).text();
    await sleep(800);
    const club = clubTotals(html);
    const intl = international(html);
    if (!club) problems.push(`${p.id}: no club career total`);
    if (!intl) problems.push(`${p.id}: no infobox`);

    out[p.id] = {
      title,
      description,
      photo,
      clubGoals: club?.goals ?? null,
      clubApps: club?.apps ?? null,
      caps: intl?.caps ?? null,
      intlGoals: intl?.goals ?? null,
    };
    const total = club && intl ? club.goals + intl.goals : null;
    console.log(`${p.id.padEnd(15)} club ${String(club?.goals ?? "-").padStart(4)}  intl ${String(intl?.goals ?? "-").padStart(3)} (${intl?.caps ?? "-"} caps)  total ${String(total ?? "-").padStart(4)}  was ${p.goals}${photo ? "" : "  NO PHOTO"}`);
  }

  await writeFile(join(ROOT, "src/data/wiki.json"), JSON.stringify(out, null, 1) + "\n");
  console.log(`\n${Object.keys(out).length} players written. Problems:\n${problems.join("\n") || "none"}`);
}

main();
