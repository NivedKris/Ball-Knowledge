import { pool } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { createRng } from "@/engine/prng";

/** Career Path: clubs reveal one by one; each wrong guess reveals the next. Pure. */
export const CAREER_GUESSES = 6;

export function careerTarget(seed: string): SamplePlayer {
  const candidates = pool().filter((p) => p.fame >= 0.45 && p.career.length >= 3);
  return createRng(`${seed}:career`).pick(candidates);
}

/** Points: 6 for a first-look guess, down to 1. */
export function careerPoints(wrong: number, solved: boolean): number {
  return solved ? Math.max(1, CAREER_GUESSES - wrong) : 0;
}
