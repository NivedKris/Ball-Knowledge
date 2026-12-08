/**
 * Hand-checked corrections for players whose Wikipedia stats can't be parsed
 * cleanly. Each entry says why. These win over src/data/wiki.json.
 */
export const GOAL_OVERRIDES: Record<string, { goals: number; why: string }> = {
  pele: {
    goals: 757,
    why: "Wikipedia splits Santos and Cosmos into separate tables and marks disputed games; 757 is the officially recognised career total (club + Brazil).",
  },
};
