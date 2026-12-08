/**
 * Choose Your Path: the career engine, but you pick the club at every stage
 * from three offers (a giant, a big club, a safe club). Giants win more but bench
 * players who aren't good enough; safe clubs give minutes but fewer medals.
 * Pure and seeded: the same seed + the same choices always give the same career.
 */
import { createRng } from "@/engine/prng";
import type { Position } from "@/data/players.sample";
import {
  ACADEMIES,
  APPS_PER_SEASON,
  CAREER_CLUBS,
  EUROPA_CHANCE,
  GOALS_PER_APP,
  LEAGUE_CHANCE,
  NATIONS,
  TIER_OF,
  UCL_CHANCE,
  finalizeCareer,
  type Career,
  type StageDef,
  type StageResult,
  type Tier,
} from "./career";

export const CHOICE_STAGES: StageDef[] = [
  { key: "academy", label: "ACADEMY", ageFrom: 17, years: [2, 3] },
  { key: "first", label: "FIRST TRANSFER", ageFrom: 20, years: [2, 3] },
  { key: "breakout", label: "BREAKOUT", ageFrom: 22, years: [2, 3] },
  { key: "prime", label: "PRIME", ageFrom: 25, years: [3, 4] },
  { key: "peak", label: "PEAK", ageFrom: 28, years: [2, 3] },
  { key: "last", label: "LAST DANCE", ageFrom: 31, years: [2, 4] },
];

export type Setup = { position: Position; nation: { code: string; strength: number }; talent: number; academy: string };

/** Who you are before any choice: position, nation, hidden talent, academy. */
export function choiceSetup(seed: string): Setup {
  const rng = createRng(`${seed}:choose:setup`);
  const talent = Math.round(60 + 36 * Math.pow(rng.next(), 1.2));
  const position = rng.weightedPick<Position>(["GK", "CB", "FB", "CDM", "CM", "CAM", "W", "ST"], (p) =>
    ({ GK: 0.7, CB: 1.2, FB: 1, CDM: 1, CM: 1.1, CAM: 1, W: 1.2, ST: 1.4 })[p],
  );
  const nation = rng.weightedPick(NATIONS, (n) => 1 + n.strength);
  return { position, nation, talent, academy: rng.pick(ACADEMIES) };
}

/** Potential shown to the player as 1–5 stars (talent is otherwise hidden). */
export const potentialStars = (talent: number) => Math.max(1, Math.min(5, Math.round((talent - 58) / 8)));

export type Offer = { club: string; tier: Tier };

/** Three offers for a stage: a giant, a big club and a safe club (last dance: the exotic move too). */
export function stageOffers(seed: string, stage: number, used: readonly string[]): Offer[] {
  const rng = createRng(`${seed}:choose:offers:${stage}`);
  const def = CHOICE_STAGES[stage];
  const tiers: Tier[] = def.key === "last" ? ["exotic", "big", "mid"] : ["elite", "big", "mid"];
  return tiers.map((tier) => {
    const pool = CAREER_CLUBS[tier].filter((c) => !used.includes(c));
    return { club: rng.pick(pool.length ? pool : CAREER_CLUBS[tier]), tier };
  });
}

/** Plays out one stage at the chosen club. Deterministic per seed, stage and club. */
export function playStage(seed: string, stage: number, club: string, setup: Setup): StageResult {
  const def = CHOICE_STAGES[stage];
  const tier = TIER_OF[club] ?? "mid";
  const rng = createRng(`${seed}:choose:play:${stage}:${club}`);
  const t = (setup.talent - 60) / 36;
  const years = rng.int(def.years[0], def.years[1]);
  const ageBoost = def.key === "academy" ? 0.45 : def.key === "last" ? 0.7 : 1;
  let apps = 0;
  let goals = 0;
  let leagues = 0;
  let ucl = 0;
  let europa = 0;
  for (let y = 0; y < years; y++) {
    const [lo, hi] = APPS_PER_SEASON[tier];
    // The risk of going big: not good enough for a giant → you sit on the bench.
    const benched = tier === "elite" ? Math.max(0.2, Math.min(1, 0.25 + t * 0.95)) : tier === "big" ? Math.min(1, 0.6 + t * 0.6) : 1;
    const a = Math.round(rng.int(lo, hi) * ageBoost * benched);
    apps += a;
    goals += Math.round(a * GOALS_PER_APP[setup.position] * (0.55 + t * 0.9) * (0.75 + rng.next() * 0.5));
    if (rng.next() < LEAGUE_CHANCE[tier] * (0.7 + t * 0.6)) leagues++;
    if (rng.next() < UCL_CHANCE[tier] * (0.6 + t * 0.8) * Math.min(1, benched + 0.2)) ucl++;
    else if (rng.next() < EUROPA_CHANCE[tier]) europa++;
  }
  return { key: def.key, label: def.label, club, tier, loan: false, from: def.ageFrom, to: def.ageFrom + years, apps, goals, leagues, ucl, europa };
}

/** Bench warning for an offer, shown before you pick. */
export function benchRisk(tier: Tier, talent: number): "high" | "some" | "low" {
  const t = (talent - 60) / 36;
  if (tier === "elite") return t < 0.55 ? "high" : t < 0.8 ? "some" : "low";
  if (tier === "big") return t < 0.3 ? "some" : "low";
  return "low";
}

export function finishChoiceCareer(seed: string, setup: Setup, stages: StageResult[]): Career {
  return finalizeCareer(createRng(`${seed}:choose:finish`), setup.talent, setup.position, setup.nation, stages);
}
