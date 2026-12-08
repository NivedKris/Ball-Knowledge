import { clubInfo, nationInfo, perDB, playerById, pool } from "@/data/db";
import { decoysOf } from "@/components/Lot";
import { initials, shortName } from "@/data/players.sample";
import type { EntityView } from "@/layouts/types";

/** How a player is shown on cards: photo, name, country and iconic club. No stats. */
export function playerView(id: string): EntityView {
  const p = playerById(id);
  if (!p) {
    return { id, name: id, short: id.toUpperCase(), sub: "", kit: ["#24352A", "#7F9B86"], number: 0, initials: "??", photo: null, nation: { name: "", flag: null }, club: { name: "", crest: null } };
  }
  const nation = nationInfo(p.nation);
  const club = clubInfo(p.club);
  return {
    id,
    name: p.name,
    short: shortName(p),
    sub: `${nation?.name ?? p.nation} · ${club?.name ?? ""}`,
    kit: p.kit,
    number: p.number,
    initials: initials(p),
    photo: p.photoUrl,
    nation: { name: nation?.name ?? p.nation, flag: nation?.flag ?? null },
    club: { name: club?.name ?? "", crest: club?.crest ?? null },
  };
}

/** Decoy faces for lot reels: countries, clubs and names of well-known players. */
export const lotDecoys = perDB(() => {
  const top = [...pool()].sort((a, b) => b.fame - a.fame).slice(0, 250).map((p) => playerView(p.id));
  return {
    nations: decoysOf(top.map((v) => ({ label: v.nation.name, img: v.nation.flag, kind: "flag" as const }))),
    clubs: decoysOf(top.map((v) => ({ label: v.club.name, img: v.club.crest, kind: "crest" as const }))),
    names: top.map((v) => v.short),
  };
});
