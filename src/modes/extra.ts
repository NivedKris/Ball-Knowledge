/**
 * A to Z, Stat King, Season Sim, Which Legend Are You, Would You Rather,
 * Emoji Player. Pure and seeded.
 */
import { pool, type Player } from "@/data/db";
import { trophiesOf } from "@/data/players.sample";
import { createRng } from "@/engine/prng";
import { normalize } from "@/lib/search";
import { gridClubs } from "./grid";
import { clubXI, simulateMatch, DERBY_SLOTS } from "./party";
import { ratingOf } from "./best-xi";

// ── A to Z: one player per letter, against the clock.
export const AZ_SECONDS = 180;
export const AZ_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

// ── Stat King: one stat per run; pick 1 of 3, values hidden; beat the target.
export type KingStat = { id: string; label: string; unit: string; value: (p: Player) => number; ok: (p: Player) => boolean };
export const KING_STATS: KingStat[] = [
  { id: "caps", label: "INTERNATIONAL CAPS", unit: "CAPS", value: (p) => p.caps, ok: (p) => p.caps > 0 },
  { id: "goals", label: "CAREER GOALS", unit: "GOALS", value: (p) => p.goals, ok: (p) => p.goalsKnown && p.pos !== "GK" },
  { id: "height", label: "HEIGHT", unit: "CM", value: (p) => p.height, ok: (p) => p.height > 150 },
  { id: "rating", label: "BK RATING", unit: "OVR", value: (p) => ratingOf(p), ok: (p) => p.rating > 0 },
  { id: "trophies", label: "BIG TROPHIES", unit: "TROPHIES", value: (p) => trophiesOf(p), ok: (p) => p.trophiesKnown },
];
export const KING_PICKS = 6;

export function kingSetup(seed: string): { stat: KingStat; target: number } {
  const rng = createRng(`${seed}:king`);
  const stat = rng.pick(KING_STATS);
  const vals = pool().filter(stat.ok).map(stat.value).sort((a, b) => a - b);
  const median = vals[Math.floor(vals.length / 2)] ?? 1;
  // Slightly above an average pick each time: you need some good choices.
  return { stat, target: Math.round(median * KING_PICKS * 1.15) };
}
export function kingOptions(seed: string, n: number, stat: KingStat, used: ReadonlySet<string>): Player[] {
  return createRng(`${seed}:kingopt:${n}`).sample(pool().filter((p) => stat.ok(p) && !used.has(p.id)), 3);
}

// ── Season Sim: draft an XI (1 of 3 per position), play 38 games.
export const SEASON_SLOTS = DERBY_SLOTS;
export function seasonOptions(seed: string, slot: number, used: ReadonlySet<string>): Player[] {
  const rng = createRng(`${seed}:season:${slot}`);
  const pos = SEASON_SLOTS[slot].pos;
  const fits = pool().filter((p) => !used.has(p.id) && (p.pos === pos || p.alt.includes(pos)) && p.rating > 0);
  return rng.sample(fits.length >= 3 ? fits : pool().filter((p) => !used.has(p.id)), 3);
}
export type TableLine = { club: string | null; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number };

/** Your XI against the all-time XIs of 19 big clubs, home and away. */
export function playSeason(seed: string, mine: Player[]): { table: TableLine[]; results: { opp: string; gf: number; ga: number }[] } {
  const opps = createRng(`${seed}:league`).sample(gridClubs().slice(0, 30), 19);
  const xis = new Map(opps.map((c) => [c, clubXI(c)]));
  const lines = new Map<string | null, TableLine>([[null, { club: null, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }], ...opps.map((c) => [c, { club: c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }] as const)]);
  const record = (a: string | null, b: string | null, ga: number, gb: number) => {
    const la = lines.get(a)!;
    const lb = lines.get(b)!;
    la.p++; lb.p++; la.gf += ga; la.ga += gb; lb.gf += gb; lb.ga += ga;
    if (ga > gb) { la.w++; la.pts += 3; lb.l++; } else if (ga < gb) { lb.w++; lb.pts += 3; la.l++; } else { la.d++; lb.d++; la.pts++; lb.pts++; }
  };
  const results: { opp: string; gf: number; ga: number }[] = [];
  // Your 38 games.
  opps.forEach((c, i) => {
    for (const leg of [0, 1]) {
      const m = leg === 0 ? simulateMatch(`${seed}:s:${i}:h`, mine, xis.get(c)!) : simulateMatch(`${seed}:s:${i}:a`, xis.get(c)!, mine);
      const [gf, ga] = leg === 0 ? m.score : [m.score[1], m.score[0]];
      record(null, c, gf, ga);
      results.push({ opp: c, gf, ga });
    }
  });
  // The rest of the league, quickly: rating-weighted coin flips.
  const rng = createRng(`${seed}:rest`);
  const str = (c: string) => xis.get(c)!.reduce((s, p) => s + ratingOf(p), 0) / Math.max(1, xis.get(c)!.length);
  for (let i = 0; i < opps.length; i++)
    for (let j = 0; j < opps.length; j++) {
      if (i === j) continue;
      const d = (str(opps[i]) - str(opps[j])) / 20;
      const r = rng.next();
      const ga = r < 0.45 + d ? rng.int(1, 3) : rng.int(0, 1);
      const gb = r > 0.7 + d ? rng.int(1, 3) : rng.int(0, 1);
      record(opps[i], opps[j], ga, gb);
    }
  const table = [...lines.values()].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
  return { table, results };
}

// ── Which Legend Are You: six questions, four answers, eight legends.
export type LegendKey = "messi" | "ronaldo" | "zidane" | "maldini" | "pirlo" | "zlatan" | "kante" | "buffon";
export const LEGEND_NAMES: Record<LegendKey, { name: string; line: string }> = {
  messi: { name: "Lionel Messi", line: "Quiet genius. You let your feet do the talking." },
  ronaldo: { name: "Cristiano Ronaldo", line: "Relentless. Up at 5am, last to leave the gym." },
  zidane: { name: "Zinedine Zidane", line: "Pure class, with a temper on a short fuse." },
  maldini: { name: "Paolo Maldini", line: "Loyal to the end. Never needs to slide." },
  pirlo: { name: "Andrea Pirlo", line: "Calm in chaos. A glass of wine after a penalty." },
  zlatan: { name: "Zlatan Ibrahimović", line: "You don't need the trophy. The trophy needs you." },
  kante: { name: "N'Golo Kanté", line: "Everywhere at once, and everyone's favourite." },
  buffon: { name: "Gianluigi Buffon", line: "The leader. Still going when everyone else retired." },
};
export const LEGEND_QUIZ: { q: string; a: [string, LegendKey[]][] }[] = [
  { q: "Last minute, 1–1. You…", a: [["Dribble past four players", ["messi"]], ["Demand the free kick", ["ronaldo", "zlatan"]], ["Chip it, cool as you like", ["pirlo", "zidane"]], ["Win it back and start again", ["kante", "maldini"]]] },
  { q: "Your celebration?", a: [["Point to the sky, quietly", ["messi", "kante"]], ["SIUUU", ["ronaldo"]], ["Just stare at the crowd", ["zlatan", "zidane"]], ["None. Job's not done.", ["maldini", "buffon"]]] },
  { q: "Pick a training habit", a: [["Extra free kicks", ["pirlo", "ronaldo"]], ["Rondos, forever", ["messi", "zidane"]], ["Running. More running.", ["kante"]], ["Organising everyone", ["buffon", "maldini"]]] },
  { q: "A rival kicks you. You…", a: [["Get up and nutmeg him", ["messi", "zidane"]], ["Tell him who you are", ["zlatan"]], ["Don't even notice", ["pirlo", "kante"]], ["Have a quiet word", ["maldini", "buffon"]]] },
  { q: "Dream career?", a: [["One club, every trophy", ["maldini", "messi"]], ["Conquer every league", ["ronaldo", "zlatan"]], ["Win it all, then walk away", ["zidane"]], ["Play until you're 45", ["buffon", "pirlo", "kante"]]] },
  { q: "Pick a song for the dressing room", a: [["Nothing, headphones on", ["ronaldo", "kante"]], ["Italian classics", ["pirlo", "maldini", "buffon"]], ["Cumbia", ["messi"]], ["Something about yourself", ["zlatan", "zidane"]]] },
];
export function legendFromAnswers(answers: number[]): LegendKey {
  const score = new Map<LegendKey, number>();
  answers.forEach((ai, qi) => LEGEND_QUIZ[qi].a[ai][1].forEach((k, i) => score.set(k, (score.get(k) ?? 0) + (i === 0 ? 3 : 2))));
  return [...score.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}
export const findByName = (name: string) => pool().find((p) => normalize(p.name) === normalize(name));

// ── Would You Rather
export const WOULD_RATHER: [string, string][] = [
  ["Win the Champions League with a club you hate", "Win the league with your boyhood club"],
  ["Prime Ronaldinho in your team", "Prime Kaká in your team"],
  ["Score a bicycle kick in a World Cup final", "Score the winning penalty in a World Cup final"],
  ["Play 15 years at one club", "Play for 10 clubs in 10 countries"],
  ["Be the best player in a bad team", "Be a squad player in the best team"],
  ["Have Messi's left foot", "Have Ronaldo's jump"],
  ["Win the Ballon d'Or once", "Win five league titles"],
  ["Never lose a derby", "Never lose a final"],
  ["Be managed by Ferguson", "Be managed by Guardiola"],
  ["Score 50 goals in a season and win nothing", "Score 5 and win the treble"],
  ["Play in an empty stadium forever", "Play with VAR checking every goal for 5 minutes"],
  ["Be a legend in the Premier League", "Be a legend in La Liga"],
  ["Take every penalty for your country", "Never take a penalty again"],
  ["Have Zidane's first touch", "Have Mbappé's pace"],
  ["Win the World Cup as a sub who never plays", "Lose the final as captain and Man of the Match"],
];
export const RATHER_ROUNDS = 8;
export const ratherRounds = (seed: string) => createRng(`${seed}:rather`).sample(WOULD_RATHER, RATHER_ROUNDS);
/** A seeded "the group says" split, so it feels like a vote. Decorative, but deterministic. */
export const ratherSplit = (seed: string, i: number) => 25 + Math.floor(createRng(`${seed}:split:${i}`).next() * 51);

// ── Emoji Player
export const EMOJI_CLUES: [string, string][] = [
  ["🐐🇦🇷🏆🔟", "Lionel Messi"],
  ["🇵🇹7️⃣🕺🗣️SIUUU", "Cristiano Ronaldo"],
  ["🦁🇸🇪🥋👑", "Zlatan Ibrahimović"],
  ["🇫🇷🐢⚡🏎️💨", "Kylian Mbappé"],
  ["🤖🇳🇴🧘‍♂️⚽⚽⚽", "Erling Haaland"],
  ["🇧🇷😁🪄💃", "Ronaldinho"],
  ["🇧🇷🦷9️⃣👽", "Ronaldo"],
  ["🇫🇷🧲👨‍🦲🏆🤕", "Zinedine Zidane"],
  ["🧛🇺🇾🦷⚽", "Luis Suárez"],
  ["🇪🇬👑🔴🕌", "Mohamed Salah"],
  ["🇧🇪🧠🎯🅰️", "Kevin De Bruyne"],
  ["🇪🇸🧙‍♂️🎩🔵🔴", "Andrés Iniesta"],
  ["🇮🇹🍷🧔🎯", "Andrea Pirlo"],
  ["🇳🇱🛫😨✈️", "Dennis Bergkamp"],
  ["🇫🇷🔴⚪🚬🦅", "Thierry Henry"],
  ["🇨🇲🦁🏃💨⚽", "Samuel Eto'o"],
  ["🇧🇷🎩🧢💃🩰", "Neymar"],
  ["🇵🇱🦅🤖⚽5️⃣9️⃣", "Robert Lewandowski"],
  ["🇫🇷🐜🏃‍♂️💙", "N'Golo Kanté"],
  ["🏴󠁧󠁢󠁥󠁮󠁧󠁿🦁👶🔴", "Wayne Rooney"],
  ["🇮🇹🧤🧓🦓", "Gianluigi Buffon"],
  ["🇳🇱💇‍♂️🔟🎨", "Ruud Gullit"],
  ["🇩🇪🧱🦁👴", "Franz Beckenbauer"],
  ["🇦🇷✋⚽🙏", "Diego Maradona"],
];
export const EMOJI_ROUNDS = 6;
export const EMOJI_GUESSES = 3;
export function emojiRounds(seed: string): { clue: string; player: Player }[] {
  const rng = createRng(`${seed}:emoji`);
  const playable = EMOJI_CLUES.map(([clue, name]) => ({ clue, player: findByName(name) })).filter((x): x is { clue: string; player: Player } => !!x.player);
  return rng.sample(playable, EMOJI_ROUNDS);
}
