/**
 * World Cup and Champions League winners from Wikipedia categories, as Wikidata ids.
 * Writes public/data/awards.json: { wc: string[], ucl: string[] }. The app marks
 * these players as winners (at least once) on top of the curated counts.
 *
 *   npx tsx scripts/data/award-cats.ts
 */
import { writeFileSync } from "node:fs";

const UA = "BallKnowledgeDataBuild/1.0 (personal project)";
const CATS = {
  wc: ["FIFA World Cup–winning players"],
  ucl: ["UEFA Champions League–winning players", "European Cup winning players"],
};

async function members(cat: string): Promise<string[]> {
  const ids: string[] = [];
  let cont: Record<string, string> = {};
  for (;;) {
    const params = new URLSearchParams({
      action: "query", format: "json", generator: "categorymembers", gcmtitle: `Category:${cat}`,
      gcmlimit: "500", gcmnamespace: "0", prop: "pageprops", ppprop: "wikibase_item", ...cont,
    });
    let text = "";
    for (let attempt = 0; attempt < 8; attempt++) {
      const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { headers: { "User-Agent": UA } });
      text = await res.text();
      if (res.ok && text.startsWith("{")) break;
      const wait = 5000 * (attempt + 1);
      console.log(`  busy (${res.status}), waiting ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
    }
    const json = JSON.parse(text) as { query?: { pages: Record<string, { pageprops?: { wikibase_item?: string } }> }; continue?: Record<string, string> };
    for (const p of Object.values(json.query?.pages ?? {})) if (p.pageprops?.wikibase_item) ids.push(p.pageprops.wikibase_item);
    if (!json.continue) break;
    cont = json.continue;
    await new Promise((r) => setTimeout(r, 300));
  }
  return ids;
}

async function main() {
  const out: Record<string, string[]> = {};
  for (const [key, cats] of Object.entries(CATS)) {
    const all = new Set<string>();
    for (const c of cats) for (const id of await members(c)) all.add(id);
    out[key] = [...all].sort();
    console.log(key, out[key].length);
  }
  writeFileSync("public/data/awards.json", JSON.stringify(out));
}
void main();
