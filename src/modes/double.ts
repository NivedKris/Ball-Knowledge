/** Double or Nothing: after a spin run, flip a coin on your total. Pure and seeded. */
import { createRng } from "@/engine/prng";
import { MODES_BY_ID } from "./catalogue";
import type { RunResult } from "./types";

export type Coin = "heads" | "tails";

export const coinFlip = (seed: string): Coin => (createRng(`${seed}:double`).next() < 0.5 ? "heads" : "tails");

/** Offered after free-play spin runs that scored something. Never on a daily. */
export const canDouble = (modeId: string, result: RunResult, daily: string | null) =>
  !daily && result.score > 0 && MODES_BY_ID[modeId]?.shelf === "spin";

export function applyDouble(result: RunResult, coin: Coin): RunResult {
  return coin === "heads"
    ? { ...result, score: result.score * 2, headline: "DOUBLED", win: true, subline: `Double or nothing: heads. ${result.subline}`, tierRatio: (result.tierRatio ?? 1) * 2 }
    : { ...result, score: 0, headline: "NOTHING", win: false, subline: "Double or nothing: tails. Gone.", tierRatio: 0 };
}
