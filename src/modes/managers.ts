/**
 * Managers and stadiums (collected once from API-Football into public/data).
 * Guess the Manager, Manager Higher or Lower, Trophy Cabinet, Manager Career,
 * Stadium Guess, Club Higher or Lower. Pure and seeded.
 */
import { createRng } from "@/engine/prng";

export type Job = { team: string; teamId: number; logo: string; start: string | null; end: string | null };
export type Manager = { id: number; name: string; nationality: string | null; born: string | null; photo: string; career: Job[]; trophies: { league: string; country: string; season: string }[] };
export type ClubFacts = { id: number; name: string; country: string; founded: number | null; logo: string; venue: { name: string; city: string; capacity: number; image: string } };

/** Managers with enough of a career to play with. National teams count as jobs. */
export const playable = (ms: Manager[]) => ms.filter((m) => m.career.length >= 2);

/** Distinct jobs, oldest first (the API lists newest first). */
export function jobsInOrder(m: Manager): Job[] {
  const seen = new Set<string>();
  return [...m.career]
    .sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""))
    .filter((j) => (seen.has(j.team) ? false : (seen.add(j.team), true)));
}

// ── Guess the Manager: his clubs land one by one; pick him from four faces.
export const GUESS_ROUNDS = 5;
export function guessRound(seed: string, n: number, ms: Manager[]): { manager: Manager; options: Manager[] } {
  const rng = createRng(`${seed}:mgr:${n}`);
  const pool = playable(ms).filter((m) => jobsInOrder(m).length >= 3);
  const manager = rng.pick(pool);
  const options = rng.shuffle([manager, ...rng.sample(pool.filter((m) => m.id !== manager.id), 3)]);
  return { manager, options };
}
/** 5 points with one club shown, down to 1 with all shown. */
export const guessPoints = (shown: number) => Math.max(1, 6 - shown);

// ── Manager Higher or Lower: more trophies.
export function mhlRound(seed: string, n: number, ms: Manager[]): [Manager, Manager] {
  const rng = createRng(`${seed}:mhl:${n}`);
  const pool = playable(ms);
  for (let i = 0; i < 50; i++) {
    const [a, b] = rng.sample(pool, 2);
    if (a.trophies.length !== b.trophies.length) return [a, b];
  }
  const [a, b] = rng.sample(pool, 2);
  return [a, b];
}

// ── Trophy Cabinet: pick 1 of 3 managers, trophies add up; hit the target, don't go over.
export const CABINET_TARGET = 60;
export const CABINET_PICKS = 6;
export const cabinetOptions = (seed: string, n: number, ms: Manager[], used: ReadonlySet<number>) =>
  createRng(`${seed}:cab:${n}`).sample(playable(ms).filter((m) => !used.has(m.id)), 3);

// ── Stadiums
export const STADIUM_ROUNDS = 8;
export function stadiumRound(seed: string, n: number, clubs: ClubFacts[]): { club: ClubFacts; options: ClubFacts[] } {
  const rng = createRng(`${seed}:stad:${n}`);
  const club = rng.pick(clubs);
  return { club, options: rng.shuffle([club, ...rng.sample(clubs.filter((c) => c.id !== club.id), 3)]) };
}
export type ClubStat = "capacity" | "founded";
export function clubHLRound(seed: string, n: number, clubs: ClubFacts[]): { stat: ClubStat; a: ClubFacts; b: ClubFacts } {
  const rng = createRng(`${seed}:chl:${n}`);
  const stat: ClubStat = rng.next() < 0.6 ? "capacity" : "founded";
  for (let i = 0; i < 50; i++) {
    const [a, b] = rng.sample(clubs, 2);
    const va = stat === "capacity" ? a.venue.capacity : a.founded;
    const vb = stat === "capacity" ? b.venue.capacity : b.founded;
    if (va && vb && va !== vb) return { stat, a, b };
  }
  const [a, b] = rng.sample(clubs, 2);
  return { stat: "capacity", a, b };
}
/** Capacity: bigger wins. Founded: older (smaller year) wins. */
export const clubWinner = (r: { stat: ClubStat; a: ClubFacts; b: ClubFacts }): "a" | "b" =>
  r.stat === "capacity" ? (r.a.venue.capacity > r.b.venue.capacity ? "a" : "b") : (r.a.founded ?? 9999) < (r.b.founded ?? 9999) ? "a" : "b";

// ── Manager Career sim: first job → big break → dream job → legacy.
export type Stage = { label: string; club: string; years: number; trophies: number; sacked: boolean };
export const CAREER_STEPS = ["FIRST JOB", "BIG BREAK", "DREAM JOB", "LAST DANCE"];
export function managerCareer(seed: string, clubs: ClubFacts[]): Stage[] {
  const rng = createRng(`${seed}:mcareer`);
  const sorted = [...clubs].sort((a, b) => a.venue.capacity - b.venue.capacity);
  const tiers = [sorted.slice(0, 8), sorted.slice(6, 16), sorted.slice(14), sorted];
  let rep = rng.next();
  return CAREER_STEPS.map((label, i) => {
    const club = rng.pick(tiers[i]).name;
    const years = rng.int(1, 6);
    const sacked = rng.next() < 0.45 - rep * 0.3;
    const trophies = sacked ? rng.int(0, 1) : Math.round(rng.next() * years * (0.4 + rep));
    rep = Math.min(1, Math.max(0, rep + (trophies > 1 ? 0.25 : sacked ? -0.2 : 0.05)));
    return { label, club, years, trophies, sacked };
  });
}
