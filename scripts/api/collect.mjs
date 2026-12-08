/**
 * One-off collector (fits in a day of the free plan): famous managers with
 * careers and trophies, and big clubs' stadiums and founding years.
 * Writes public/data/managers.json and public/data/club-facts.json.
 *   node --env-file=.env scripts/api/collect.mjs
 * Never prints the key. Waits 7s between calls (free plan: 10 per minute).
 */
import { writeFileSync, existsSync, readFileSync } from "node:fs";

const key = process.env.API_FOOTBALL_KEY;
if (!key) throw new Error("API_FOOTBALL_KEY missing");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let left = null;
async function get(path) {
  await sleep(7000);
  const res = await fetch(`https://v3.football.api-sports.io/${path}`, { headers: { "x-apisports-key": key } });
  left = res.headers.get("x-ratelimit-requests-remaining");
  const json = await res.json();
  const errs = json.errors && typeof json.errors === "object" ? Object.values(json.errors) : [];
  if (errs.length) throw new Error(`${path}: ${errs[0]}`);
  return json.response;
}

// [search term, full name to pick, a club he must have managed (to pick the right person)]
const MANAGERS = [
  ["Ferguson", "Alex Ferguson", "Manchester United"], ["Wenger", "Arsène Wenger", "Arsenal"], ["Mourinho", "José Mourinho"], ["Guardiola", "Pep Guardiola"],
  ["Klopp", "Jürgen Klopp"], ["Ancelotti", "Carlo Ancelotti"], ["Zidane", "Zinedine Zidane"], ["Conte", "Antonio Conte"],
  ["Simeone", "Diego Simeone"], ["Pochettino", "Mauricio Pochettino"], ["Tuchel", "Thomas Tuchel"], ["Luis Enrique", "Luis Enrique"],
  ["Arteta", "Mikel Arteta"], ["Xabi Alonso", "Xabi Alonso"], ["Benítez", "Rafael Benítez"], ["Ranieri", "Claudio Ranieri"],
  ["Allegri", "Massimiliano Allegri"], ["Scolari", "Luiz Felipe Scolari"], ["van Gaal", "Louis van Gaal"], ["Capello", "Fabio Capello"],
  ["Lippi", "Marcello Lippi"], ["del Bosque", "Vicente del Bosque"], ["Löw", "Joachim Löw"], ["Deschamps", "Didier Deschamps"],
  ["Koeman", "Ronald Koeman"], ["Lampard", "Frank Lampard"], ["ten Hag", "Erik ten Hag"], ["Emery", "Unai Emery"],
  ["Mancini", "Roberto Mancini", "Manchester City"], ["Heynckes", "Jupp Heynckes"], ["Hitzfeld", "Ottmar Hitzfeld"], ["Flick", "Hans-Dieter Flick"],
];

// API-Football team ids for big clubs.
const CLUBS = [33, 40, 42, 49, 50, 47, 34, 66, 529, 541, 530, 536, 496, 505, 489, 492, 157, 165, 168, 85, 81, 194, 211, 212];

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const out = existsSync("public/data/managers.json") ? JSON.parse(readFileSync("public/data/managers.json", "utf8")) : [];
const have = new Set(out.map((m) => m.search));

for (const [search, want, hint] of MANAGERS) {
  if (have.has(search)) continue;
  try {
    const found = await get(`coachs?search=${encodeURIComponent(search)}`);
    const last = norm(want.split(" ").pop());
    const pick = found
      .filter((c) => norm(`${c.firstname ?? ""} ${c.lastname ?? ""} ${c.name}`).includes(last))
      .filter((c) => !hint || (c.career ?? []).some((k) => k.team.name === hint))
      .sort((a, b) => (b.career?.length ?? 0) - (a.career?.length ?? 0))[0];
    if (!pick) { console.log("no match", search); continue; }
    out.push({
      search, id: pick.id, name: want, nationality: pick.nationality, born: pick.birth?.date?.slice(0, 4) ?? null, photo: pick.photo,
      career: (pick.career ?? []).map((k) => ({ team: k.team.name, teamId: k.team.id, logo: k.team.logo, start: k.start, end: k.end })),
      trophies: [],
    });
    console.log("manager", want, pick.career?.length ?? 0, "jobs · left", left);
  } catch (e) { console.log("fail", search, e.message); }
  writeFileSync("public/data/managers.json", JSON.stringify(out));
}

// Trophies, 20 managers per call. Keep real competitions (no friendlies).
const FRIENDLY = /summer series|florida cup|audi cup|emirates cup|international champions|friendl|trofeo|tournament|asia trophy|joan gamper|teresa herrera|copa ciudad/i;
for (let i = 0; i < out.length; i += 20) {
  const batch = out.slice(i, i + 20);
  try {
    const res = await get(`trophies?coachs=${batch.map((m) => m.id).join("-")}`);
    // The batched response doesn't say which coach each trophy belongs to on every plan, so fall back to one call each if needed.
    if (batch.length === 1) batch[0].trophies = res;
    else if (res.length && res[0].coach) for (const m of batch) m.trophies = res.filter((t) => t.coach?.id === m.id);
    else for (const m of batch) { m.trophies = await get(`trophies?coach=${m.id}`); console.log("trophies", m.name, m.trophies.length, "left", left); }
  } catch (e) { console.log("trophies fail", e.message); }
  for (const m of batch) m.trophies = (m.trophies ?? []).filter((t) => t.place === "Winner" && !FRIENDLY.test(t.league)).map((t) => ({ league: t.league, country: t.country, season: t.season }));
  writeFileSync("public/data/managers.json", JSON.stringify(out));
}

const clubs = existsSync("public/data/club-facts.json") ? JSON.parse(readFileSync("public/data/club-facts.json", "utf8")) : [];
const haveClub = new Set(clubs.map((c) => c.id));
for (const id of CLUBS) {
  if (haveClub.has(id)) continue;
  try {
    const [t] = await get(`teams?id=${id}`);
    clubs.push({ id, name: t.team.name, country: t.team.country, founded: t.team.founded, logo: t.team.logo, venue: { name: t.venue.name, city: t.venue.city, capacity: t.venue.capacity, image: t.venue.image } });
    console.log("club", t.team.name, t.venue.name, "left", left);
  } catch (e) { console.log("club fail", id, e.message); }
  writeFileSync("public/data/club-facts.json", JSON.stringify(clubs));
}
console.log("done · requests left today:", left);
