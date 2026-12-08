/**
 * Pixel Face, Badge Guess, Bingo, Heads Up, Imposter Party, Bidding War,
 * Link Chain, Derby Day. Pure and seeded.
 */
import { clubInfo, pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { FORMATIONS, adjustedRating, type Slot } from "@/engine/team";
import { ratingOf } from "./best-xi";
import { playedFor } from "./combined";
import { famousFitting, gridClubs, gridNations, matches, teammates, type Crit } from "./grid";

const withPhoto = () => pool().filter((p) => p.photoUrl);

// ── Pixel Face: the photo sharpens with every guess.
export const PIXEL_GUESSES = 6;
/** Image widths per stage: blocky to sharp. */
export const PIXEL_STEPS = [6, 9, 13, 18, 28, 48, 256];
export const pixelTarget = (seed: string, n = 0) => createRng(`${seed}:pixel:${n}`).pick(withPhoto().filter((p) => p.fame >= 0.6 || p.ratingSource === "curated"));

// ── Badge Guess: a pixelated crest, four names.
export const BADGE_ROUNDS = 10;
export function badgeRound(seed: string, n: number): { club: string; options: string[] } {
  const rng = createRng(`${seed}:badge:${n}`);
  const clubs = gridClubs().filter((c) => clubInfo(c)?.crest).slice(0, 36);
  const club = rng.pick(clubs);
  const same = clubs.filter((c) => c !== club && clubInfo(c)?.country === clubInfo(club)?.country);
  const others = rng.shuffle(clubs.filter((c) => c !== club && !same.includes(c)));
  const decoys = [...rng.shuffle(same), ...others].slice(0, 3);
  return { club, options: rng.shuffle([club, ...decoys]) };
}

// ── Bingo: a 4×4 card of links, players land one by one; tap a square he fits.
export const BINGO_SPINS = 24;
export function bingoCard(seed: string): Crit[] {
  const rng = createRng(`${seed}:bingo`);
  const clubs = rng.sample(gridClubs().slice(0, 30), 9).map((id): Crit => ({ kind: "club", id }));
  const nations = rng.sample(gridNations().slice(0, 12), 5).map((code): Crit => ({ kind: "nation", code }));
  const awards: Crit[] = [{ kind: "award", award: "ucl" }, { kind: "award", award: "wc" }];
  return rng.shuffle([...clubs, ...nations, ...awards]);
}
/** Spin n: a famous player who fits at least one square. */
export function bingoSpin(seed: string, n: number, card: Crit[]): Player {
  const rng = createRng(`${seed}:bingospin:${n}`);
  return rng.pick(pool().filter((p) => card.some((c) => matches(p, c))));
}
export const BINGO_LINES = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15],
  [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15],
  [0, 5, 10, 15], [3, 6, 9, 12],
];
export const bingoLines = (marked: readonly boolean[]) => BINGO_LINES.filter((l) => l.every((i) => marked[i])).length;

// ── Heads Up: a deck of famous names.
export const HEADS_UP_SECONDS = 60;
export const headsUpDeck = (seed: string) => createRng(`${seed}:headsup`).shuffle(pool().filter((p) => p.fame >= 0.62 || p.ratingSource === "curated")).slice(0, 60);

// ── Imposter Party: everyone sees the player, except the imposter.
export function imposterRound(seed: string, n: number, players: number): { player: Player; imposter: number; starter: number } {
  const rng = createRng(`${seed}:imp:${n}`);
  return { player: rng.pick(pool().filter((p) => p.fame >= 0.65 || p.ratingSource === "curated")), imposter: rng.int(0, players - 1), starter: rng.int(0, players - 1) };
}

// ── Bidding War: "I can name N who played for…".
export const BID_SECONDS = 60;
export function biddingCrit(seed: string, n: number): Crit {
  const rng = createRng(`${seed}:bid:${n}`);
  return rng.next() < 0.6 ? { kind: "club", id: rng.pick(gridClubs().slice(0, 24)) } : { kind: "nation", code: rng.pick(gridNations().slice(0, 12)) };
}
export const biddingAnswers = (c: Crit) => famousFitting(c);

// ── Link Chain: connect two players through team-mates.
/** Famous players who were team-mates of p. */
const famousMates = (p: Player, all: Player[]) => all.filter((q) => teammates(p, q));

/** Two famous players two or three links apart (shortest path), with that shortest length. */
export function linkPuzzle(seed: string): { from: Player; to: Player; links: number } {
  const rng = createRng(`${seed}:link`);
  const all = pool().filter((p) => p.career.length >= 2);
  for (let attempt = 0; attempt < 40; attempt++) {
    const from = rng.pick(all);
    const first = famousMates(from, all);
    if (!first.length) continue;
    const firstIds = new Set(first.map((p) => p.id));
    const mid = rng.pick(first);
    const second = famousMates(mid, all).filter((q) => q.id !== from.id && !firstIds.has(q.id));
    if (!second.length) continue;
    const to = rng.pick(second);
    return { from, to, links: 2 };
  }
  throw new Error("no link puzzle");
}
export const LINK_MAX = 6;

// ── Derby Day: two XIs and a simulated match.
export const DERBY_SLOTS: Slot[] = FORMATIONS["4-3-3"];
export type MatchEvent = { minute: number; side: 0 | 1; kind: "goal" | "chance" | "save" | "card"; player: Player; text: string };

/** The best XI from everyone who played for a club (by position). */
export function clubXI(club: string): Player[] {
  const squad = pool().filter((p) => playedFor(p, club));
  const used = new Set<string>();
  return DERBY_SLOTS.map((slot) => {
    const best = squad.filter((p) => !used.has(p.id)).sort((a, b) => adjustedRating({ ...b, rating: ratingOf(b) }, slot.pos) - adjustedRating({ ...a, rating: ratingOf(a) }, slot.pos))[0];
    if (best) used.add(best.id);
    return best;
  }).filter(Boolean) as Player[];
}

export function derbyPair(seed: string): [string, string] {
  const rng = createRng(`${seed}:derby`);
  const clubs = gridClubs().slice(0, 16);
  for (let i = 0; i < 50; i++) {
    const a = rng.pick(clubs);
    const same = clubs.filter((c) => c !== a && clubInfo(c)?.country === clubInfo(a)?.country);
    if (same.length) return [a, rng.pick(same)];
  }
  return [clubs[0], clubs[1]];
}

const strength = (xi: Player[]) => xi.reduce((s, p, i) => s + adjustedRating({ ...p, rating: ratingOf(p) }, DERBY_SLOTS[i]?.pos ?? p.pos), 0) / Math.max(1, xi.length);

/** 90 minutes in moments. Stronger XIs make more chances; finishers and keepers decide them. */
export function simulateMatch(seed: string, a: Player[], b: Player[]): { events: MatchEvent[]; score: [number, number] } {
  const rng = createRng(`${seed}:match`);
  const sa = strength(a);
  const sb = strength(b);
  const events: MatchEvent[] = [];
  const score: [number, number] = [0, 0];
  const attackers = (xi: Player[]) => xi.filter((p) => p.pos !== "GK" && p.pos !== "CB");
  const keeper = (xi: Player[]) => xi.find((p) => p.pos === "GK") ?? xi[0];
  for (let minute = 3; minute <= 90; minute += rng.int(4, 9)) {
    const pA = 0.5 + (sa - sb) / 40;
    const side: 0 | 1 = rng.next() < pA ? 0 : 1;
    const team = side === 0 ? a : b;
    const opp = side === 0 ? b : a;
    const shooter = rng.pick(attackers(team));
    const r = rng.next();
    const conv = 0.18 + (shooter.attrs.sho - 70) / 200;
    if (r < conv) {
      score[side]++;
      events.push({ minute, side, kind: "goal", player: shooter, text: rng.pick(["finishes it!", "smashes it in!", "curls it top corner!", "taps it home!", "heads it in!"]) });
    } else if (r < conv + 0.25) {
      events.push({ minute, side, kind: "save", player: keeper(opp), text: `denies ${shooter.name.split(" ").pop()}!` });
    } else if (r < conv + 0.5) {
      events.push({ minute, side, kind: "chance", player: shooter, text: rng.pick(["fires wide.", "hits the post!", "skies it.", "drags it wide."]) });
    } else if (r < conv + 0.56) {
      events.push({ minute, side: (1 - side) as 0 | 1, kind: "card", player: rng.pick(opp), text: "into the book." });
    }
  }
  return { events, score };
}

// ── Ballon d'Or Ceremony: you against two current stars.
export function ceremony(seed: string): { rivals: Player[]; youWin: boolean } {
  const rng = createRng(`${seed}:ceremony`);
  const stars = pool().filter((p) => p.born >= 1995 && (p.fame >= 0.6 || p.rating >= 86));
  return { rivals: rng.sample(stars, 3), youWin: rng.next() < 0.67 };
}
