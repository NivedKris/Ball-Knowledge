/**
 * Team rating for XI and 5-a-side modes. Pure.
 * A player's rating drops when played out of position; the team rating is the
 * mean of the adjusted ratings, +2 chemistry when 3+ players share a club or nation.
 */
import type { Position, SamplePlayer } from "@/data/players.sample";

const LINE: Record<Position, number> = { GK: 0, CB: 1, FB: 1, CDM: 2, CM: 2, CAM: 2, W: 3, ST: 3 };

/** Roles that sit next to each other across lines (cheaper than a full line jump). */
const NEIGHBOURS = new Set(["CB-CDM", "CDM-CB", "FB-W", "W-FB", "CAM-ST", "ST-CAM", "CAM-W", "W-CAM", "FB-CDM", "CDM-FB"]);

/** Rating penalty for playing a player with natural position `natural` (and `alt` roles) in `slot`. */
export function positionPenalty(natural: Position, alt: readonly Position[], slot: Position): number {
  if (natural === slot) return 0;
  if (alt.includes(slot)) return -1;
  if (natural === "GK" || slot === "GK") return -35;
  const gap = Math.abs(LINE[natural] - LINE[slot]);
  if (gap === 0) return -3; // same line, different role: CB↔FB, CDM↔CM, W↔ST
  if (gap === 1) return NEIGHBOURS.has(`${natural}-${slot}`) ? -4 : -8;
  return -15;
}

export function adjustedRating(p: SamplePlayer, slot: Position): number {
  return Math.max(1, p.rating + positionPenalty(p.pos, p.alt, slot));
}

export type Placed = { player: SamplePlayer; slot: Position };

export function chemistryBonus(team: readonly Placed[]): number {
  const counts = new Map<string, number>();
  for (const { player } of team) {
    counts.set(`n:${player.nation}`, (counts.get(`n:${player.nation}`) ?? 0) + 1);
    counts.set(`c:${player.club}`, (counts.get(`c:${player.club}`) ?? 0) + 1);
  }
  return [...counts.values()].some((n) => n >= 3) ? 2 : 0;
}

/** Mean adjusted rating (+ chemistry), rounded to one decimal. */
export function teamRating(team: readonly Placed[]): number {
  if (team.length === 0) return 0;
  const mean = team.reduce((s, t) => s + adjustedRating(t.player, t.slot), 0) / team.length;
  return Math.round((mean + chemistryBonus(team)) * 10) / 10;
}

// ── Formations: slots with pitch coordinates (x 0–100 left→right, y 0–100 attack→goal).
export type Slot = { pos: Position; label: string; x: number; y: number };

const s = (pos: Position, label: string, x: number, y: number): Slot => ({ pos, label, x, y });

export const FORMATIONS: Record<string, Slot[]> = {
  "4-3-3": [
    s("W", "LW", 15, 14), s("ST", "ST", 50, 9), s("W", "RW", 85, 14),
    s("CM", "CM", 22, 40), s("CDM", "CDM", 50, 48), s("CM", "CM", 78, 40),
    s("FB", "LB", 10, 70), s("CB", "CB", 35, 74), s("CB", "CB", 65, 74), s("FB", "RB", 90, 70),
    s("GK", "GK", 50, 92),
  ],
  "4-4-2": [
    s("ST", "ST", 35, 10), s("ST", "ST", 65, 10),
    s("W", "LM", 10, 38), s("CM", "CM", 37, 44), s("CM", "CM", 63, 44), s("W", "RM", 90, 38),
    s("FB", "LB", 10, 70), s("CB", "CB", 35, 74), s("CB", "CB", 65, 74), s("FB", "RB", 90, 70),
    s("GK", "GK", 50, 92),
  ],
  "4-2-3-1": [
    s("ST", "ST", 50, 8),
    s("W", "LW", 13, 27), s("CAM", "CAM", 50, 30), s("W", "RW", 87, 27),
    s("CDM", "CDM", 34, 50), s("CDM", "CDM", 66, 50),
    s("FB", "LB", 10, 72), s("CB", "CB", 35, 76), s("CB", "CB", 65, 76), s("FB", "RB", 90, 72),
    s("GK", "GK", 50, 93),
  ],
  "3-5-2": [
    s("ST", "ST", 35, 10), s("ST", "ST", 65, 10),
    s("CAM", "CAM", 50, 30),
    s("FB", "LWB", 8, 44), s("CM", "CM", 32, 48), s("CM", "CM", 68, 48), s("FB", "RWB", 92, 44),
    s("CB", "CB", 22, 74), s("CB", "CB", 50, 78), s("CB", "CB", 78, 74),
    s("GK", "GK", 50, 93),
  ],
  "3-4-3": [
    s("W", "LW", 15, 13), s("ST", "ST", 50, 8), s("W", "RW", 85, 13),
    s("FB", "LM", 8, 42), s("CM", "CM", 35, 46), s("CM", "CM", 65, 46), s("FB", "RM", 92, 42),
    s("CB", "CB", 22, 74), s("CB", "CB", 50, 78), s("CB", "CB", 78, 74),
    s("GK", "GK", 50, 93),
  ],
};

/** 5-a-side: keeper, two at the back, one in midfield, one up top. */
export const FIVE_A_SIDE: Slot[] = [
  s("ST", "ST", 50, 12),
  s("CM", "CM", 50, 42),
  s("CB", "CB", 28, 70), s("CB", "CB", 72, 70),
  s("GK", "GK", 50, 92),
];
