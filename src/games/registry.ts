import { lazy } from "react";
import type { GameComponent } from "@/modes/types";

/**
 * Mode id → game component, code-split so each mode loads on demand.
 * Grouped modes point at the same component; it reads `modeId` for the variant.
 */
const slots = lazy(() => import("./slots"));
const career = lazy(() => import("./career"));
const higherLower = lazy(() => import("./higher-lower"));
const whoAreYa = lazy(() => import("./who-are-ya"));
const careerPath = lazy(() => import("./career-path"));
const careerChoice = lazy(() => import("./career-choice"));
const careerLegend = lazy(() => import("./career-legend"));
const xi = lazy(() => import("./xi"));
const beatGoat = lazy(() => import("./beat-goat"));
const blindRank = lazy(() => import("./blind-rank"));
const duel = lazy(() => import("./duel"));
const myCard = lazy(() => import("./my-card"));
const grid = lazy(() => import("./grid"));
const bestXi = lazy(() => import("./best-xi"));
const easyGrid = lazy(() => import("./easy-grid"));
const combined = lazy(() => import("./combined"));
const topListGame = lazy(() => import("./top-list"));
const knowMore = lazy(() => import("./know-more"));
const funMore = lazy(() => import("./fun-more"));
const party = lazy(() => import("./party"));
const live = lazy(() => import("./live"));
const extra = lazy(() => import("./extra"));
const managerGames = lazy(() => import("./managers"));

export const GAMES: Record<string, GameComponent> = {
  "bdor-50": slots,
  "bdor-100": slots,
  "bdor-500": slots,
  "bdor-1000": slots,
  "goals-5k": slots,
  "goals-10k": slots,
  "goals-50k": slots,
  "career-classic": career,
  "higher-lower": higherLower,
  "who-are-ya": whoAreYa,
  "career-path": careerPath,
  "career-choice": careerChoice,
  "career-legend": careerLegend,
  "beat-the-goat": beatGoat,
  "blind-rank": blindRank,
  ...Object.fromEntries(["chaos-xi", "blind-draft", "keep-ditch", "worst-xi", "tallest-xi"].map((id) => [id, xi])),
  ...Object.fromEntries(["trophies-200", "trophies-250", "trophies-300", "ucl-50", "ucl-70", "ucl-85", "caps-2500", "caps-3000", "caps-3300"].map((id) => [id, slots])),
  "career-long": career,
  "draft-duel": duel,
  "hl-duel": higherLower,
  "my-card": myCard,
  "transfer-window": myCard,
  grid,
  "grid-duel": grid,
  "best-xi": bestXi,
  "grid-easy": easyGrid,
  "grid-spin": easyGrid,
  "odd-one-out": easyGrid,
  "combined-xi": combined,
  "top-5": topListGame,
  "top-10": topListGame,
  ...Object.fromEntries(["both-rivals", "wordle", "connections", "timeline", "name-five"].map((id) => [id, knowMore])),
  ...Object.fromEntries(["predict", "last-night-xi", "name-squad", "classic-table"].map((id) => [id, live])),
  ...Object.fromEntries(["stat-king", "alphabet", "emoji-player", "season-sim", "would-rather", "which-legend"].map((id) => [id, extra])),
  ...Object.fromEntries(["guess-manager", "manager-hl", "club-hl", "stadium-guess", "trophy-cabinet", "manager-career"].map((id) => [id, managerGames])),
  "era-xi": bestXi,
  "letter-xi": bestXi,
  "retired-xi": bestXi,
  "club-slot-xi": bestXi,
  "nation-xi": bestXi,
  ...Object.fromEntries(["pixel-face", "badge-guess", "link-chain", "derby-day", "bingo", "bidding-war", "heads-up", "imposter-party", "ceremony"].map((id) => [id, party])),
  ...Object.fromEntries(["shootout", "pack-opening", "goals-target", "bracket", "tier-list", "start-bench-sell"].map((id) => [id, funMore])),
};
