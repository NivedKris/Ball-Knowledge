import { pool } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { createRng } from "@/engine/prng";
import type { SpriteName } from "@/assets/pixels";
import { rollCareer, type Career } from "./career";

/** Career vs a Legend: roll a career, then go head to head with a real one. Pure. */
export function legendFor(seed: string): SamplePlayer {
  // Legends need hand-checked trophies and goals for a fair head-to-head.
  const legends = pool().filter((p) => p.fame >= 0.6 && p.pos !== "GK" && p.goalsKnown && p.trophiesKnown);
  return createRng(`${seed}:legend`).pick(legends);
}

export type Duel = { key: string; label: string; sprite: SpriteName; mine: number; theirs: number };

export function duels(career: Career, legend: SamplePlayer): Duel[] {
  return [
    { key: "goals", label: "GOALS", sprite: "ball", mine: career.goals, theirs: legend.goals },
    { key: "caps", label: "CAPS", sprite: "shirt", mine: career.caps, theirs: legend.caps },
    { key: "leagues", label: "LEAGUES", sprite: "trophy", mine: career.leagues, theirs: legend.leagues },
    { key: "ucl", label: "CHAMPIONS LEAGUES", sprite: "ucl", mine: career.ucl, theirs: legend.ucl },
    { key: "wc", label: "WORLD CUPS", sprite: "worldcup", mine: career.worldCups, theirs: legend.wc },
    { key: "bdo", label: "BALLON D'ORS", sprite: "goldball", mine: career.ballonDors, theirs: legend.bdo },
  ];
}

export function legendCareer(seed: string): Career {
  return rollCareer(`${seed}:vs`, "classic");
}
