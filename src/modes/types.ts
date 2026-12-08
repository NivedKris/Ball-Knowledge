import type { ComponentType } from "react";

/**
 * The contract every mode follows. A mode's game component gets a seed and
 * reports one RunResult when the run ends; the shared shell handles the intro,
 * daily vs free play, the result screen, sharing and stats.
 */

/** One share-strip cell: good, great, bad or neutral. */
export type Cell = "g" | "y" | "r" | "k";

export type RecapRow = { left: string; mid?: string; right: string; good?: boolean };

export type RunResult = {
  /** The big number on the result screen. */
  score: number;
  /** Shown after the score, e.g. "/100", "PTS", "IN A ROW". */
  suffix?: string;
  win: boolean;
  /** Pixel-font headline, e.g. "TARGET HIT". Keep it to ~10 characters. */
  headline: string;
  /** One short line under the score. */
  subline: string;
  /** Share strip, one cell per round/slot. */
  cells: Cell[];
  /** Optional recap rows, shown collapsed under the result. */
  recap?: RecapRow[];
  /** score ÷ target, for the rarity tier. Omit for modes without a target. */
  tierRatio?: number;
};

export type GameProps = {
  seed: string;
  /** UTC date key when this is the daily, else null. */
  daily: string | null;
  /** The mode being played; grouped modes (100 vs 1000 Ballon d'Ors) share a component. */
  modeId: string;
  onFinish: (result: RunResult) => void;
  onQuit: () => void;
};

export type GameComponent = ComponentType<GameProps>;

export const CELL_EMOJI: Record<Cell, string> = { g: "🟩", y: "🟨", r: "🟥", k: "⬛" };
