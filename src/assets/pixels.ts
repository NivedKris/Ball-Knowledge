/**
 * Pixel art as data. Pure: no React, no DOM. Used by the <Pixel*> components,
 * the share-card renderer (Satori) and the icon script (sharp).
 *
 * Colour keys map to design tokens so sprites follow the theme:
 *   k ink · d ink-dim · g pitch · y gold · r red · b blue · l line · w bg · s surface
 */

export type ColorKey = "k" | "d" | "g" | "y" | "r" | "b" | "l" | "w" | "s";

export const TOKEN_VAR: Record<ColorKey, string> = {
  k: "var(--ink)",
  d: "var(--ink-dim)",
  g: "var(--pitch)",
  y: "var(--gold)",
  r: "var(--red)",
  b: "var(--blue)",
  l: "var(--line)",
  w: "var(--bg)",
  s: "var(--surface)",
};

/** Dark-theme hex values, for places without CSS variables (share cards, icons). */
export const TOKEN_HEX_DARK: Record<ColorKey, string> = {
  k: "#E8F5E9",
  d: "#7F9B86",
  g: "#39FF88",
  y: "#FFC940",
  r: "#FF5A5F",
  b: "#5AB8FF",
  l: "#24352A",
  w: "#0B0F0C",
  s: "#121A14",
};

export type Rect = { x: number; y: number; w: number; h: number; c: string };

/** Turn rows of colour keys into rects, merging horizontal runs. '.' is empty. */
export function rowsToRects(rows: readonly string[], ox = 0, oy = 0): Rect[] {
  const out: Rect[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === "." || c === " ") {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === c) w++;
      out.push({ x: ox + x, y: oy + y, w, h: 1, c });
      x += w;
    }
  });
  return out;
}

// ───────────────────────── 5×7 pixel font ─────────────────────────
// Original glyphs drawn for this project.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "'": ["..#..", "..#..", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "×": [".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "....."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};

export const GLYPH_W = 5;
export const GLYPH_H = 7;

/** Lay out text in the pixel font. Returns rects in pixel units (1 gap between glyphs). */
export function pixelText(text: string, color: ColorKey = "k"): { rects: Rect[]; width: number; height: number } {
  const chars = [...text.toUpperCase()];
  const rects: Rect[] = [];
  chars.forEach((ch, i) => {
    const glyph = FONT[ch] ?? FONT["?"];
    const rows = glyph.map((r) => r.replaceAll("#", color));
    rects.push(...rowsToRects(rows, i * (GLYPH_W + 1), 0));
  });
  const width = Math.max(0, chars.length * (GLYPH_W + 1) - 1);
  return { rects, width, height: GLYPH_H };
}

// ───────────────────────── Logo mark: [●] ─────────────────────────
// A 12×12 pixel ball inside terminal brackets. 20×12 overall.
const BALL = [
  "....kkkk....",
  "..kkkkkwwk..",
  ".kkwwkkwwwk.",
  ".kwwwwkkwkk.",
  "kkwwwwkkkkkk",
  "kkkwwkkkkwwk",
  "kkkkkkkkwwwk",
  "kwkkkkkkwwkk",
  ".wwkkwwkkkk.",
  ".kkkwwwwkkk.",
  "..kkkwwkkk..",
  "....kkkk....",
];
const BRACKET_L = ["ggg", "g..", "g..", "g..", "g..", "g..", "g..", "g..", "g..", "g..", "g..", "ggg"];
const BRACKET_R = BRACKET_L.map((r) => [...r].reverse().join(""));

export const LOGO_MARK = {
  width: 20,
  height: 12,
  rects: [...rowsToRects(BRACKET_L, 0, 0), ...rowsToRects(BALL, 4, 0), ...rowsToRects(BRACKET_R, 17, 0)],
};

/** Square version for app icons: just the ball, with a 2px pitch frame. */
export const ICON_MARK = {
  size: 16,
  rects: [
    ...rowsToRects(
      [
        "gggggggggggggggg",
        "g..............g",
        ...BALL.map((r) => "g." + r + ".g"),
        "g..............g",
        "gggggggggggggggg",
      ],
      0,
      0,
    ),
  ],
};

// ───────────────────────── Sprites (16×16) ─────────────────────────
export type SpriteName =
  | "ball"
  | "boot"
  | "shirt"
  | "goldboot"
  | "gem"
  | "trophy"
  | "flame"
  | "dice"
  | "lock"
  | "whistle"
  | "redcard"
  | "star"
  | "ucl"
  | "europa"
  | "worldcup"
  | "goldball";

export const SPRITES: Record<SpriteName, string[]> = {
  // Big-ears cup (Champions League)
  ucl: [
    "................",
    "..kk........kk..",
    ".k..k.kkkk.k..k.",
    ".k..kkkkkkkk..k.",
    "..k.kkkkkkkk.k..",
    "...kkkkkkkkkk...",
    "....kkkkkkkk....",
    ".....kkkkkk.....",
    "......kkkk......",
    ".......kk.......",
    ".......kk.......",
    "......kkkk......",
    ".....kkkkkk.....",
    "....dddddddd....",
    "....dddddddd....",
    "................",
  ],
  // Tall cup on a green plinth (Europa League)
  europa: [
    "................",
    "....kkkkkkkk....",
    "....kddddddk....",
    "....kkkkkkkk....",
    ".....kkkkkk.....",
    ".....kkkkkk.....",
    "......kkkk......",
    "......kkkk......",
    ".......kk.......",
    ".......kk.......",
    "......kkkk......",
    ".....kkkkkk.....",
    ".....kkkkkk.....",
    "....gggggggg....",
    "....gggggggg....",
    "................",
  ],
  // Gold figure holding a globe (World Cup)
  worldcup: [
    "................",
    ".....yyyyyy.....",
    "....yyyggyyy....",
    "....yyggggyy....",
    "....yyyggyyy....",
    ".....yyyyyy.....",
    "....yy.yy.yy....",
    ".....yyyyyy.....",
    "......yyyy......",
    "......yyyy......",
    ".....yyyyyy.....",
    "......gggg......",
    ".....yyyyyy.....",
    "....yyyyyyyy....",
    "................",
    "................",
  ],
  // Golden ball (Ballon d'Or)
  goldball: [
    "................",
    ".....yyyyyy.....",
    "...yyykkyyyyy...",
    "..yykkyyyyyyyy..",
    "..ykkyyyyyyyyy..",
    ".yyyyyydddyyyyy.",
    ".yyyyyddddyyyyy.",
    ".yyyyyyddyyyyyy.",
    ".yyyyyyyyyyyyyy.",
    ".yydddyyyyyddyy.",
    "..ydddyyyyyddy..",
    "..yyddyyyyyyyy..",
    "...yyyyyyyyyy...",
    ".....yyyyyy.....",
    "................",
    "................",
  ],
  // Worn ball: tier 1, Sunday League
  ball: [
    "................",
    ".....dddddd.....",
    "...ddkkkkkkdd...",
    "..dkkkkllkkkkd..",
    "..dkkkllllkkkd..",
    ".dkllkkllkkkkkd.",
    ".dkllkkkkkkllkd.",
    ".dkkkkkkkkkllkd.",
    ".dkkkkllkkkkkkd.",
    ".dkkkllllkkkkkd.",
    ".dkkkkllkkklkkd.",
    "..dkkkkkkkllkd..",
    "..dkllkkkkkkkd..",
    "...ddkkkkkkdd...",
    ".....dddddd.....",
    "................",
  ],
  // Boot: tier 2, Squad Player
  boot: [
    "................",
    "................",
    "................",
    "....kkkk........",
    "....kddk........",
    "....kkkk........",
    "....kddk........",
    "....kkkkk.......",
    "....kkkkkkk.....",
    "...gkkkkkkkkk...",
    "...gkkkkkkkkkkk.",
    "...gggggggggggk.",
    "...kkkkkkkkkkkk.",
    "....d..d..d..d..",
    "................",
    "................",
  ],
  // Shirt: tier 3, Starter
  shirt: [
    "................",
    "................",
    "....ggg..ggg....",
    "..gggggkkggggg..",
    ".ggggggggggggggg",
    ".ggggggggggggggg",
    ".gg.ggggggggg.gg",
    "....ggkkkkggg...",
    "....ggk..kggg...",
    "....ggkkkkggg...",
    "....ggk..kggg...",
    "....ggkkkkggg...",
    "....ggggggggg...",
    "....ggggggggg...",
    "................",
    "................",
  ],
  // Golden boot: tier 4, Scout's Pick
  goldboot: [
    "................",
    "..........k.....",
    "....yyyy...k.k..",
    "....yddy....k...",
    "....yyyy...k.k..",
    "....yddy........",
    "....yyyyy.......",
    "....yyyyyyy.....",
    "...yyyyyyyyyy...",
    "...yyyyyyyyyyyy.",
    "...yyyyyyyyyyyy.",
    "...dddddddddddy.",
    "....d..d..d..d..",
    "................",
    "................",
    "................",
  ],
  // Gem in a glove: tier 5, Hidden Gem
  gem: [
    "................",
    "......bbbb......",
    ".....bkbbbb.....",
    "....bkbbbbbb....",
    ".....bbbbbb.....",
    "......bbbb......",
    ".......bb.......",
    ".g.g.g.g.g......",
    ".g.g.g.g.g......",
    ".ggggggggg..gg..",
    ".gggggggggggg...",
    ".ggggggggggg....",
    ".gggggggggg.....",
    "..gggggggg......",
    "...dddddd.......",
    "................",
  ],
  trophy: [
    "................",
    "...yyyyyyyyyy...",
    ".yyyyyyyyyyyyyy.",
    ".y.yyyyyyyyyy.y.",
    ".y.yyyykyyyyy.y.",
    "..yyyyykyyyyyy..",
    "...yyyykyyyyy...",
    "....yyyyyyyy....",
    ".....yyyyyy.....",
    "......yyyy......",
    ".......yy.......",
    ".......yy.......",
    ".....yyyyyy.....",
    "....dddddddd....",
    "....dddddddd....",
    "................",
  ],
  flame: [
    "................",
    ".......y........",
    "......yy........",
    "......yyy.......",
    ".....yyyy...y...",
    "....yyyyyy.yy...",
    "....yyryyyyyy...",
    "...yyrryyyyyy...",
    "...yrrrryyryy...",
    "..yyrrrrrrryyy..",
    "..yrrrkkrrrryy..",
    "..yrrkkkkrrrry..",
    "..yrrkkkkkrrry..",
    "...yrrkkkrrry...",
    ".....yyyyyy.....",
    "................",
  ],
  dice: [
    "................",
    "................",
    "..kkkkkkkkkkkk..",
    "..kkkkkkkkkkkk..",
    "..kkwwkkkkwwkk..",
    "..kkwwkkkkwwkk..",
    "..kkkkkkkkkkkk..",
    "..kkkkkwwkkkkk..",
    "..kkkkkwwkkkkk..",
    "..kkkkkkkkkkkk..",
    "..kkwwkkkkwwkk..",
    "..kkwwkkkkwwkk..",
    "..kkkkkkkkkkkk..",
    "..kkkkkkkkkkkkd.",
    "...ddddddddddd..",
    "................",
  ],
  lock: [
    "................",
    "................",
    ".....dddddd.....",
    "....dd....dd....",
    "....d......d....",
    "....d......d....",
    "....d......d....",
    "...kkkkkkkkkkk..",
    "...kkkkkkkkkkk..",
    "...kkkkwwkkkkk..",
    "...kkkkwwkkkkk..",
    "...kkkkkwkkkkk..",
    "...kkkkkkkkkkk..",
    "...kkkkkkkkkkk..",
    "................",
    "................",
  ],
  whistle: [
    "................",
    "................",
    "................",
    "................",
    "......kkkkkkkkk.",
    ".....kkkkkkkkkk.",
    "....kkkkkkkk....",
    "...kkkkkkkkk....",
    "..kkkkddkkkk....",
    "..kkkddddkkk....",
    "..kkkddddkkk....",
    "..kkkkddkkkk....",
    "...kkkkkkkk.....",
    "....kkkkkk......",
    "................",
    "................",
  ],
  redcard: [
    "................",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "....rrrrrrrr....",
    "................",
    "................",
  ],
  star: [
    "................",
    ".......yy.......",
    ".......yy.......",
    "......yyyy......",
    "......yyyy......",
    "yyyyyyyyyyyyyyyy",
    ".yyyyyyyyyyyyyy.",
    "..yyyyyyyyyyyy..",
    "...yyyyyyyyyy...",
    "...yyyyyyyyyy...",
    "..yyyyy..yyyyy..",
    "..yyyy....yyyy..",
    ".yyy........yyy.",
    ".yy..........yy.",
    "................",
    "................",
  ],
};

// ───────────────────────── Rarity ladder ─────────────────────────
export type Tier = { id: string; name: string; points: number; sprite: SpriteName };
export const TIERS: Tier[] = [
  { id: "sunday", name: "Sunday League", points: 10, sprite: "ball" },
  { id: "squad", name: "Squad Player", points: 30, sprite: "boot" },
  { id: "starter", name: "Starter", points: 60, sprite: "shirt" },
  { id: "scout", name: "Scout's Pick", points: 85, sprite: "goldboot" },
  { id: "gem", name: "Hidden Gem", points: 100, sprite: "gem" },
];

// ───────────────────────── Player avatar ─────────────────────────
// 16×16 silhouette: h head, p kit primary, q kit secondary (collar/trim), n number.
export const AVATAR_ROWS = [
  "................",
  "......hhhh......",
  ".....hhhhhh.....",
  ".....hhhhhh.....",
  ".....hhhhhh.....",
  "......hhhh......",
  ".......hh.......",
  "...pppqqqqppp...",
  "..pppppqqppppp..",
  ".pppppppppppppp.",
  ".pppppppppppppp.",
  ".qpppppppppppq..",
  "..ppppppppppp...",
  "...pppppppppp...",
  "...pppppppppp...",
  "................",
];

/** Rects for the avatar silhouette with kit colours resolved. */
export function avatarRects(kit: [string, string], head: string): Rect[] {
  return rowsToRects(AVATAR_ROWS).map((r) => ({
    ...r,
    c: r.c === "h" ? head : r.c === "p" ? kit[0] : r.c === "q" ? kit[1] : r.c,
  }));
}

/** Relative luminance (WCAG). Used to pick readable number colours on kits. */
export function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
