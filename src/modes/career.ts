/**
 * My Football Career: a seeded, fictional career in the style of the viral
 * "football career" filters. Pure: the same seed always rolls the same career.
 *
 * A hidden talent rating drives everything: which clubs you reach, how much you
 * play and score, and which trophies fall your way.
 */
import { createRng, type Rng } from "@/engine/prng";
import type { Position } from "@/data/players.sample";

export type Tier = "elite" | "big" | "mid" | "exotic";

/** Club pool for generated careers, by tier. Codes must exist in data/clubs. */
export const CAREER_CLUBS: Record<Tier, string[]> = {
  elite: ["RMA", "FCB", "MCI", "BAY", "PSG", "LIV", "MUN", "ARS", "CHE", "JUV", "INT", "MIL", "ATM"],
  big: ["BVB", "TOT", "NAP", "ROM", "BEN", "POR", "AJA", "SCP", "LAZ", "SEV", "VCF", "LYO", "OM", "PSV", "CEL", "GAL", "FEN", "B04", "VIL", "NEW", "AVL"],
  mid: ["FIO", "EVE", "WHU", "SOU", "MON", "LIL", "REN", "NIC", "WOB", "WBR", "VFB", "S04", "PAR", "SAM", "BOL", "TOR", "FEY", "GNK", "AND", "BRU", "BAS", "SAL", "DYK", "ZEN", "ESY", "CEV", "RSO", "BLB", "LEE"],
  exotic: ["MIA", "LAG", "NYR", "NCF", "NAS", "HIL", "ITT", "ALS", "VIS", "BOC", "RIV", "SAN", "FLA", "COR", "FLU"],
};

/** Clubs famous for academies, where careers start. */
export const ACADEMIES = ["AJA", "SCP", "BEN", "LYO", "SOU", "WHU", "AND", "GNK", "DZG", "RSB", "BVB", "BAY", "FCB", "RMA", "MUN", "LIV", "CHE", "ARS", "PSV", "FEY", "POR", "RIV", "BOC", "SAN", "FLA", "SAO", "REN", "VCF"];

export const TIER_OF: Record<string, Tier> = Object.fromEntries(
  (Object.entries(CAREER_CLUBS) as [Tier, string[]][]).flatMap(([tier, codes]) => codes.map((c) => [c, tier])),
);

export const POSITION_NAMES: Record<Position, string> = {
  GK: "Goalkeeper",
  CB: "Centre-Back",
  FB: "Full-Back",
  CDM: "Defensive Midfield",
  CM: "Central Midfield",
  CAM: "Attacking Midfield",
  W: "Winger",
  ST: "Striker",
};

export const NATIONS: { code: string; strength: number }[] = [
  { code: "BRA", strength: 1 }, { code: "ARG", strength: 1 }, { code: "FRA", strength: 1 }, { code: "GER", strength: 0.9 },
  { code: "ESP", strength: 0.9 }, { code: "ENG", strength: 0.8 }, { code: "ITA", strength: 0.8 }, { code: "POR", strength: 0.75 },
  { code: "NED", strength: 0.7 }, { code: "BEL", strength: 0.6 }, { code: "URU", strength: 0.55 }, { code: "CRO", strength: 0.55 },
  { code: "DEN", strength: 0.35 }, { code: "SWE", strength: 0.3 }, { code: "POL", strength: 0.3 }, { code: "SRB", strength: 0.3 },
  { code: "MAR", strength: 0.35 }, { code: "KOR", strength: 0.2 }, { code: "EGY", strength: 0.2 }, { code: "NOR", strength: 0.3 },
  { code: "CMR", strength: 0.25 }, { code: "CIV", strength: 0.25 }, { code: "SCO", strength: 0.15 }, { code: "WAL", strength: 0.15 },
];

export type StageDef = { key: string; label: string; ageFrom: number; years: [number, number] };

export const STAGES: Record<"classic" | "long", StageDef[]> = {
  classic: [
    { key: "academy", label: "ACADEMY", ageFrom: 17, years: [2, 4] },
    { key: "first", label: "FIRST TRANSFER", ageFrom: 20, years: [2, 4] },
    { key: "prime", label: "PRIME", ageFrom: 24, years: [4, 7] },
    { key: "last", label: "LAST DANCE", ageFrom: 31, years: [2, 4] },
  ],
  long: [
    { key: "academy", label: "ACADEMY", ageFrom: 17, years: [1, 2] },
    { key: "loan", label: "LOAN", ageFrom: 19, years: [1, 1] },
    { key: "breakout", label: "BREAKOUT", ageFrom: 20, years: [2, 3] },
    { key: "move", label: "BIG MOVE", ageFrom: 22, years: [2, 3] },
    { key: "prime", label: "PRIME", ageFrom: 25, years: [3, 4] },
    { key: "peak", label: "PEAK", ageFrom: 28, years: [2, 3] },
    { key: "veteran", label: "VETERAN", ageFrom: 31, years: [2, 3] },
    { key: "last", label: "LAST DANCE", ageFrom: 34, years: [1, 2] },
  ],
};

export type StageResult = {
  key: string;
  label: string;
  club: string;
  tier: Tier;
  loan: boolean;
  from: number; // age
  to: number;
  apps: number;
  goals: number;
  leagues: number;
  ucl: number;
  europa: number;
};

export type Career = {
  position: Position;
  nation: string;
  talent: number; // hidden, 60–96
  stages: StageResult[];
  apps: number;
  goals: number;
  leagues: number;
  europa: number;
  ucl: number;
  worldCups: number;
  ballonDors: number;
  caps: number;
  legacy: number; // 0–100
};

export const GOALS_PER_APP: Record<Position, number> = { GK: 0.003, CB: 0.05, FB: 0.04, CDM: 0.06, CM: 0.13, CAM: 0.3, W: 0.36, ST: 0.56 };
export const APPS_PER_SEASON: Record<Tier, [number, number]> = { elite: [26, 48], big: [28, 46], mid: [28, 44], exotic: [22, 36] };
export const LEAGUE_CHANCE: Record<Tier, number> = { elite: 0.32, big: 0.14, mid: 0.03, exotic: 0.25 };
export const UCL_CHANCE: Record<Tier, number> = { elite: 0.13, big: 0.015, mid: 0.002, exotic: 0 };
export const EUROPA_CHANCE: Record<Tier, number> = { elite: 0.01, big: 0.07, mid: 0.04, exotic: 0 };

function pickPosition(rng: Rng): Position {
  return rng.weightedPick<Position>(["GK", "CB", "FB", "CDM", "CM", "CAM", "W", "ST"], (p) =>
    ({ GK: 0.7, CB: 1.2, FB: 1, CDM: 1, CM: 1.1, CAM: 1, W: 1.2, ST: 1.4 })[p],
  );
}

/** Tier odds for a stage, given talent. Higher talent → bigger clubs. */
function stageTier(rng: Rng, key: string, talent: number): Tier {
  const t = (talent - 60) / 36; // 0..1
  const table: Record<string, [Tier, number][]> = {
    loan: [["mid", 3], ["big", 1]],
    first: [["elite", t * 1.2], ["big", 1.2], ["mid", 1.4 - t]],
    breakout: [["elite", t * 0.8], ["big", 1.2], ["mid", 1.4 - t]],
    move: [["elite", t * 1.6], ["big", 1.2], ["mid", 1 - t * 0.7]],
    prime: [["elite", t * 2.4], ["big", 1.2], ["mid", 1 - t * 0.8]],
    peak: [["elite", t * 2.6], ["big", 1], ["mid", 0.8 - t * 0.7], ["exotic", 0.2]],
    veteran: [["elite", t * 0.8], ["big", 1], ["mid", 1], ["exotic", 0.8]],
    last: [["exotic", 2.2], ["mid", 1], ["big", 0.6], ["elite", t * 0.3]],
  };
  const options = (table[key] ?? table.prime).filter(([, w]) => w > 0);
  return rng.weightedPick(options, ([, w]) => w)[0];
}

export function rollCareer(seed: string, length: "classic" | "long"): Career {
  const rng = createRng(`${seed}:career:${length}`);
  const talent = Math.round(60 + 36 * Math.pow(rng.next(), 1.35));
  const t = (talent - 60) / 36;
  const position = pickPosition(rng);
  const nationPick = rng.weightedPick(NATIONS, (n) => 1 + n.strength);
  const used = new Set<string>();
  const stages: StageResult[] = [];
  let lastClub = "";

  for (const def of STAGES[length]) {
    let club: string;
    let tier: Tier;
    if (def.key === "academy") {
      club = rng.pick(ACADEMIES);
      tier = TIER_OF[club] ?? "mid";
    } else {
      tier = stageTier(rng, def.key, talent);
      const pool = CAREER_CLUBS[tier].filter((c) => !used.has(c) || (def.key === "last" && c !== lastClub && rng.next() < 0.15));
      club = rng.pick(pool.length ? pool : CAREER_CLUBS[tier]);
    }
    used.add(club);
    lastClub = club;
    const years = rng.int(def.years[0], def.years[1]);
    const ageBoost = def.key === "academy" ? 0.45 : def.key === "loan" ? 0.8 : def.key === "last" ? 0.7 : 1;
    let apps = 0;
    let goals = 0;
    let leagues = 0;
    let ucl = 0;
    let europa = 0;
    for (let y = 0; y < years; y++) {
      const [lo, hi] = APPS_PER_SEASON[tier];
      // Bench risk: low talent at elite clubs plays less.
      const benched = tier === "elite" ? Math.max(0.35, 0.5 + t * 0.6) : 1;
      const a = Math.round(rng.int(lo, hi) * ageBoost * Math.min(1, benched));
      apps += a;
      goals += Math.round(a * GOALS_PER_APP[position] * (0.55 + t * 0.9) * (0.75 + rng.next() * 0.5));
      if (rng.next() < LEAGUE_CHANCE[tier] * (0.7 + t * 0.6)) leagues++;
      if (rng.next() < UCL_CHANCE[tier] * (0.6 + t * 0.8)) ucl++;
      else if (rng.next() < EUROPA_CHANCE[tier]) europa++;
    }
    stages.push({
      key: def.key,
      label: def.label,
      club,
      tier,
      loan: def.key === "loan",
      from: def.ageFrom,
      to: def.ageFrom + years,
      apps,
      goals,
      leagues,
      ucl,
      europa,
    });
  }

  return finalizeCareer(rng, talent, position, nationPick, stages);
}

/**
 * End-of-career maths shared by every career mode: World Cups, caps, Ballon
 * d'Ors and the legacy score. Consumes `rng` in a fixed order.
 */
export function finalizeCareer(
  rng: Rng,
  talent: number,
  position: Position,
  nationPick: { code: string; strength: number },
  stages: StageResult[],
): Career {
  const t = (talent - 60) / 36;
  // International career: ~4 World Cups between 21 and 35.
  let worldCups = 0;
  let caps = Math.round((20 + t * 110) * (0.5 + nationPick.strength * 0.5) * (0.7 + rng.next() * 0.6));
  for (let wc = 0; wc < 4; wc++) {
    if (rng.next() < 0.11 * nationPick.strength * (0.4 + t * 1.2)) worldCups++;
  }
  if (talent < 66) caps = Math.round(caps * 0.3);

  // Ballon d'Ors: only the very best, and mostly attackers, in their best years.
  let ballonDors = 0;
  const attackBias = { GK: 0.15, CB: 0.25, FB: 0.15, CDM: 0.35, CM: 0.6, CAM: 0.9, W: 1, ST: 1 }[position];
  if (talent >= 89) {
    const primeYears = stages.filter((s) => ["prime", "peak", "move"].includes(s.key)).reduce((n, s) => n + (s.to - s.from), 0);
    for (let y = 0; y < primeYears; y++) if (rng.next() < Math.pow((talent - 88) / 8, 2) * 0.5 * attackBias) ballonDors++;
  }

  const sum = (k: keyof Pick<StageResult, "apps" | "goals" | "leagues" | "ucl" | "europa">) => stages.reduce((n, s) => n + s[k], 0);
  const apps = sum("apps");
  const goals = sum("goals");
  const leagues = sum("leagues");
  const ucl = sum("ucl");
  const europa = sum("europa");
  const legacy = Math.min(
    100,
    Math.round(talent * 0.45 - 12 + leagues * 2.5 + ucl * 7 + europa * 2 + worldCups * 12 + ballonDors * 12 + Math.min(20, goals / 25) + Math.min(8, caps / 15)),
  );

  return {
    position,
    nation: nationPick.code,
    talent,
    stages,
    apps,
    goals,
    leagues,
    europa,
    ucl,
    worldCups,
    ballonDors,
    caps,
    legacy: Math.max(0, legacy),
  };
}

export function legacyHeadline(legacy: number): string {
  if (legacy >= 92) return "THE GOAT";
  if (legacy >= 78) return "LEGEND";
  if (legacy >= 60) return "WORLD CLASS";
  if (legacy >= 42) return "SOLID PRO";
  if (legacy >= 24) return "JOURNEYMAN";
  return "PUB LEAGUE";
}
