import { TIERS, type Tier } from "@/assets/pixels";

/** Score → rarity tier, as a share of the target. */
export function tierFor(score: number, target: number): Tier {
  const r = score / target;
  if (r >= 1.5) return TIERS[4];
  if (r >= 1) return TIERS[3];
  if (r >= 0.7) return TIERS[2];
  if (r >= 0.4) return TIERS[1];
  return TIERS[0];
}

export function headlineFor(score: number, target: number): string {
  if (score >= target * 1.5) return "LEGENDARY";
  if (score >= target) return "TARGET HIT";
  if (score >= target * 0.8) return "SO CLOSE";
  return "NOT TODAY";
}
