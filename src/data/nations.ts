/** Nation code → display name and confederation, for clues. */
export type Confed = "UEFA" | "CONMEBOL" | "CAF" | "AFC" | "CONCACAF";

const RAW: Record<string, [string, Confed]> = {
  ARG: ["Argentina", "CONMEBOL"], BRA: ["Brazil", "CONMEBOL"], URU: ["Uruguay", "CONMEBOL"],
  POR: ["Portugal", "UEFA"], NED: ["Netherlands", "UEFA"], FRA: ["France", "UEFA"], ESP: ["Spain", "UEFA"],
  FRG: ["West Germany", "UEFA"], GER: ["Germany", "UEFA"], ENG: ["England", "UEFA"], SCO: ["Scotland", "UEFA"],
  WAL: ["Wales", "UEFA"], NIR: ["Northern Ireland", "UEFA"], IRL: ["Ireland", "UEFA"], ITA: ["Italy", "UEFA"],
  TCH: ["Czechoslovakia", "UEFA"], CZE: ["Czechia", "UEFA"], URS: ["Soviet Union", "UEFA"], UKR: ["Ukraine", "UEFA"],
  HUN: ["Hungary", "UEFA"], DEN: ["Denmark", "UEFA"], BUL: ["Bulgaria", "UEFA"], CRO: ["Croatia", "UEFA"],
  POL: ["Poland", "UEFA"], NOR: ["Norway", "UEFA"], SWE: ["Sweden", "UEFA"], BEL: ["Belgium", "UEFA"],
  SRB: ["Serbia", "UEFA"], LBR: ["Liberia", "CAF"], EGY: ["Egypt", "CAF"], CIV: ["Ivory Coast", "CAF"],
  CMR: ["Cameroon", "CAF"], MAR: ["Morocco", "CAF"], KOR: ["South Korea", "AFC"],
};

export const NATIONS: Record<string, { code: string; name: string; confed: Confed }> = Object.fromEntries(
  Object.entries(RAW).map(([code, [name, confed]]) => [code, { code, name, confed }]),
);

export const nationName = (code: string) => NATIONS[code]?.name ?? code;
