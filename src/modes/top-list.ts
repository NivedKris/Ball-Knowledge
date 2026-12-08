/**
 * Top 5 / Top 10: name the list. Club league goals or appearances, country
 * caps or international goals, all from the dataset. Pure and seeded.
 */
import { clubLabel, fullPool, nationLabel, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { gridClubs, gridNations } from "./grid";

export type ListKind = "club-goals" | "club-apps" | "caps" | "intl-goals";
export type TopList = { kind: ListKind; subject: string; title: string; unit: string; entries: { player: Player; value: number }[] };

/** UK players are split across England / Great Britain codes in the data, so country lists skip them for now. */
const SPLIT_CODES = new Set(["GBR", "ENG", "SCO", "WAL", "NIR"]);

const clubTotal = (p: Player, club: string, k: "goals" | "apps") => p.career.filter((s) => s.club === club).reduce((a, s) => a + (s[k] ?? 0), 0);

export function buildList(kind: ListKind, subject: string, n: number): TopList {
  const value = (p: Player) =>
    kind === "club-goals" ? clubTotal(p, subject, "goals") : kind === "club-apps" ? clubTotal(p, subject, "apps") : kind === "caps" ? (p.nation === subject ? p.caps : 0) : p.nation === subject ? (p.intlGoals ?? 0) : 0;
  const entries = fullPool()
    .map((player) => ({ player, value: value(player) }))
    .filter((e) => e.value > 0)
    .sort((a, b) => b.value - a.value || b.player.fame - a.player.fame)
    .slice(0, n);
  const name = kind.startsWith("club") ? clubLabel(subject) : nationLabel(subject);
  const title =
    kind === "club-goals" ? `${name}: most league goals` : kind === "club-apps" ? `${name}: most league games` : kind === "caps" ? `${name}: most caps` : `${name}: top scorers`;
  const unit = kind === "club-goals" || kind === "intl-goals" ? "GOALS" : kind === "club-apps" ? "GAMES" : "CAPS";
  return { kind, subject, title, unit, entries };
}

/** A list for this run: a big club or a big football country. Lists must be full. */
export function topList(seed: string, n: number, k = 0): TopList {
  const rng = createRng(`${seed}:top:${n}:${k}`);
  const clubs = gridClubs().slice(0, 16);
  const nations = gridNations().filter((c) => !SPLIT_CODES.has(c)).slice(0, 10);
  for (let attempt = 0; attempt < 50; attempt++) {
    const kind = rng.pick<ListKind>(["club-goals", "club-goals", "club-apps", "caps", "intl-goals"]);
    const subject = kind.startsWith("club") ? rng.pick(clubs) : rng.pick(nations);
    const list = buildList(kind, subject, n);
    if (list.entries.length === n) return list;
  }
  return buildList("caps", "ARG", n);
}

export const TOP_STRIKES = 3;
