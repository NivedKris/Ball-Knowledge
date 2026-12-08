import { allPlayers, dbVersion, type Player } from "@/data/db";
import { shortName } from "@/data/players.sample";

/** Lowercase, strip accents and punctuation: "Kaká" → "kaka", "Eto'o" → "etoo". */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Entry = { player: Player; full: string; tokens: string[] };

let built = -1;
let index: Entry[] = [];

/** Rebuilt whenever the database grows (pool loaded, then the full index). */
function getIndex(): Entry[] {
  if (built !== dbVersion()) {
    index = allPlayers().map((player) => {
      const full = normalize(`${player.name} ${shortName(player)}`);
      return { player, full, tokens: full.split(" ") };
    });
    built = dbVersion();
  }
  return index;
}

/**
 * Suggestions for an autocomplete. Prefix matches on any name part rank first,
 * then substring matches; ties broken by fame. Answers are always picked from
 * the list, so spelling never decides a guess.
 */
export function searchPlayers(query: string, exclude: ReadonlySet<string> = new Set(), limit = 6): Player[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const scored: { p: Player; score: number }[] = [];
  for (const e of getIndex()) {
    if (exclude.has(e.player.id)) continue;
    let score = 0;
    if (e.full.startsWith(q)) score = 3;
    else if (e.tokens.some((t) => t.startsWith(q))) score = 2;
    else if (q.length >= 3 && e.full.includes(q)) score = 1;
    if (score) scored.push({ p: e.player, score: score + e.player.fame });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}
