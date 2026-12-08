import { clubInfo, pool } from "@/data/db";
import type { Position, SamplePlayer } from "@/data/players.sample";
import { NATIONS } from "@/data/nations";
import { createRng } from "@/engine/prng";

/** Who Are Ya: guess the mystery player; each guess returns clues. Pure. */
export const MAX_GUESSES = 8;

export type Hint = "hit" | "near" | "miss";
export type Arrow = "up" | "down" | null;
export type Clue = { key: string; label: string; value: string; hint: Hint; arrow: Arrow };

export function mysteryPlayer(seed: string): SamplePlayer {
  const famous = pool().filter((p) => p.fame >= 0.55);
  return createRng(`${seed}:who`).pick(famous);
}

const LINE: Record<Position, number> = { GK: 0, CB: 1, FB: 1, CDM: 2, CM: 2, CAM: 2, W: 3, ST: 3 };

function numberClue(key: string, label: string, guess: number, target: number, nearBy: number): Clue {
  const hint: Hint = guess === target ? "hit" : Math.abs(guess - target) <= nearBy ? "near" : "miss";
  const arrow: Arrow = guess === target ? null : target > guess ? "up" : "down";
  return { key, label, value: String(guess), hint, arrow };
}

export function cluesFor(guess: SamplePlayer, target: SamplePlayer): Clue[] {
  const nat = NATIONS[guess.nation];
  const sameConfed = nat && NATIONS[target.nation] && nat.confed === NATIONS[target.nation].confed;
  const clubCountry = clubInfo(guess.club)?.country;
  return [
    { key: "nat", label: "NAT", value: guess.nation, hint: guess.nation === target.nation ? "hit" : sameConfed ? "near" : "miss", arrow: null },
    {
      key: "pos",
      label: "POS",
      value: guess.pos,
      hint: guess.pos === target.pos ? "hit" : LINE[guess.pos] === LINE[target.pos] ? "near" : "miss",
      arrow: null,
    },
    {
      key: "club",
      label: "CLUB",
      value: guess.club,
      hint: guess.club === target.club ? "hit" : clubCountry && clubCountry === clubInfo(target.club)?.country ? "near" : "miss",
      arrow: null,
    },
    numberClue("born", "BORN", guess.born, target.born, 3),
    numberClue("no", "NO.", guess.number, target.number, 2),
  ];
}
