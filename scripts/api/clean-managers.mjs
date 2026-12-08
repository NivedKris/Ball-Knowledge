/**
 * Tidy public/data/managers.json without API calls:
 *  - drop people matched by mistake (must have managed their signature club),
 *  - drop reserve / B-team jobs,
 *  - keep only trophies won while managing (the API mixes in playing trophies).
 */
import { readFileSync, writeFileSync } from "node:fs";

const SIGNATURE = { "Alex Ferguson": "Manchester United", "Arsène Wenger": "Arsenal", "Roberto Mancini": "Manchester City" };
const RESERVE = /\s(II|B)$|reserves|youth|u\d{2}|under-?\d+/i;
const ms = JSON.parse(readFileSync("public/data/managers.json", "utf8"));

const startYear = (season) => Number(String(season).slice(0, 4));
const out = ms
  .filter((m) => !SIGNATURE[m.name] || m.career.some((j) => j.team === SIGNATURE[m.name]))
  .map((m) => {
    const career = m.career.filter((j) => !RESERVE.test(j.team));
    const spans = m.career.map((j) => [Number((j.start ?? "1900").slice(0, 4)), Number((j.end ?? "2100").slice(0, 4))]);
    const trophies = m.trophies.filter((t) => spans.some(([a, b]) => startYear(t.season) >= a - 0 && startYear(t.season) <= b));
    return { ...m, career, trophies };
  });
writeFileSync("public/data/managers.json", JSON.stringify(out));
for (const m of out) console.log(m.name.padEnd(22), String(m.career.length).padStart(2), "jobs", String(m.trophies.length).padStart(3), "trophies");
console.log(`${ms.length - out.length} dropped (wrong person); ${out.length} kept`);
