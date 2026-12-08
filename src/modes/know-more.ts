/**
 * Played for Both, Football Wordle, Connections, Timeline, Name 5.
 * Pure and seeded. Answers are checked against the whole dataset; puzzles are
 * built from famous players.
 */
import { pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { normalize } from "@/lib/search";
import { cellAnswers, critKey, famousFitting, gridClubs, gridNations, isSeniorClub, matches, type Crit } from "./grid";

// ── Played for Both: two clubs, name someone who played for both. Five rounds.

export const BOTH_ROUNDS = 5;
export const BOTH_SECONDS = 25;

export function bothRound(seed: string, n: number): [Crit, Crit] {
  const rng = createRng(`${seed}:both:${n}`);
  const clubs = gridClubs().slice(0, 30);
  for (let attempt = 0; attempt < 200; attempt++) {
    const [a, b] = rng.sample(clubs, 2);
    const ca: Crit = { kind: "club", id: a };
    const cb: Crit = { kind: "club", id: b };
    // At least a few famous players did it, so it's fair.
    if (famousFitting(ca).filter((p) => matches(p, cb)).length >= 3) return [ca, cb];
  }
  return [{ kind: "club", id: clubs[0] }, { kind: "club", id: clubs[1] }];
}

export const bothAnswers = (a: Crit, b: Crit) => cellAnswers(a, b);

// ── Football Wordle: guess the surname.

export const WORDLE_GUESSES = 6;
export type LetterMark = "hit" | "near" | "miss";

/** The surname, letters only, upper case ("Mbappé" → "MBAPPE"). */
export const surnameOf = (p: Player) => normalize(p.name.split(" ").pop() ?? "").replace(/[^a-z]/g, "").toUpperCase();

export function wordleTarget(seed: string): Player {
  const rng = createRng(`${seed}:wordle`);
  const options = pool().filter((p) => p.fame >= 0.6 || p.ratingSource === "curated").filter((p) => {
    const s = surnameOf(p);
    return s.length >= 4 && s.length <= 7;
  });
  return rng.pick(options);
}

/** Wordle marks, with repeated letters handled properly. */
export function markGuess(guess: string, answer: string): LetterMark[] {
  const marks: LetterMark[] = Array(guess.length).fill("miss");
  const left = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = "hit";
    else left.set(answer[i], (left.get(answer[i]) ?? 0) + 1);
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] === "hit") continue;
    const n = left.get(guess[i]) ?? 0;
    if (n > 0) {
      marks[i] = "near";
      left.set(guess[i], n - 1);
    }
  }
  return marks;
}

// ── Connections: 16 players, four hidden groups of four.

export type Group = { crit: Crit; players: Player[] };
export const CONNECTIONS_MISTAKES = 4;

/** Four groups where every player fits exactly one group's link. */
export function connectionsPuzzle(seed: string): Group[] {
  const rng = createRng(`${seed}:conn`);
  for (let attempt = 0; attempt < 300; attempt++) {
    const crits: Crit[] = [];
    const nClubs = rng.int(2, 3);
    for (const id of rng.sample(gridClubs().slice(0, 30), nClubs)) crits.push({ kind: "club", id });
    for (const code of rng.sample(gridNations().slice(0, 12), 4 - nClubs)) crits.push({ kind: "nation", code });
    if (new Set(crits.map(critKey)).size !== 4) continue;
    const used = new Set<string>();
    const groups: Group[] = [];
    for (const crit of crits) {
      const only = famousFitting(crit).filter((p) => !used.has(p.id) && crits.filter((c) => matches(p, c)).length === 1);
      if (only.length < 4) break;
      const four = rng.sample(only, 4);
      four.forEach((p) => used.add(p.id));
      groups.push({ crit, players: four });
    }
    if (groups.length === 4) return groups;
  }
  throw new Error("no connections puzzle");
}

// ── Timeline: put a player's clubs in order.

export const TIMELINE_ROUNDS = 5;

/** A famous player with 4–6 dated club spells, distinct clubs. Returns the spells in true order. */
export function timelineRound(seed: string, n: number): { player: Player; clubs: { club: string; from: number }[] } {
  const rng = createRng(`${seed}:timeline:${n}`);
  const spells = (p: Player) => p.career.filter((s) => !s.loan && s.from > 1900 && isSeniorClub(s.club));
  const candidates = pool().filter((p) => new Set(spells(p).map((s) => s.club)).size >= 4);
  const player = rng.pick(candidates);
  const seen = new Set<string>();
  const clubs: { club: string; from: number }[] = [];
  for (const s of spells(player).sort((a, b) => a.from - b.from)) {
    if (seen.has(s.club)) continue;
    seen.add(s.club);
    clubs.push({ club: s.club, from: s.from });
  }
  return { player, clubs: clubs.slice(-6) };
}

/** Points for an order: one per club in the right place. */
export const timelinePoints = (yours: string[], truth: string[]) => yours.filter((c, i) => truth[i] === c).length;

// ── Name 5: a club or country; name five in time.

export const NAME5_SECONDS = 45;
export const NAME5_TARGET = 5;

export function name5Round(seed: string): Crit {
  const rng = createRng(`${seed}:name5`);
  return rng.next() < 0.65 ? { kind: "club", id: rng.pick(gridClubs().slice(0, 30)) } : { kind: "nation", code: rng.pick(gridNations().slice(0, 14)) };
}
