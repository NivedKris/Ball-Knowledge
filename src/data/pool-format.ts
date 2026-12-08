/**
 * Compact row format for public/data/pool.json (shared by the build script and
 * the app). Rows are arrays in this column order, so field names aren't
 * repeated 12,000 times.
 */
export const POOL_COLUMNS = [
  "id", "legacy", "name", "nation", "pos", "alt", "born", "height", "foot", "club", "number", "bdo",
  "goals", "leagueGoals", "intlGoals", "caps", "rating", "ratingSource", "attrs", "career",
  "ucl", "wc", "intl", "leagues", "fame", "photo",
] as const;

/** Photo codes: "e<id>" = EA FC portrait, "w<file>" = Wikimedia Commons file, "/…" = local file. */
export function encodePhoto(url: string | null): string | null {
  if (!url) return null;
  const ea = url.match(/player-portraits\/p(\d+)\.png/);
  if (ea) return `e${ea[1]}`;
  const wm = url.match(/Special:FilePath\/([^?]+)/);
  if (wm) return `w${decodeURIComponent(wm[1])}`;
  return url;
}

export function decodePhoto(code: string | null): string | null {
  if (!code) return null;
  if (code.startsWith("e")) return `https://ratings-images-prod.pulse.ea.com/FC25/full/player-portraits/p${code.slice(1)}.png?padding=0.7`;
  if (code.startsWith("w")) return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(code.slice(1))}?width=256`;
  return code;
}
