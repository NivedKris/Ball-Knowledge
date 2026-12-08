/**
 * Tap-only grid modes for everyone: Easy Grid (pick 1 of 4), Spin Grid (place
 * the player who lands), Odd One Out. Famous players only. Pure and seeded.
 */
import { pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";
import { famousAnswers, famousFitting, gridClubs, gridNations, matches, type Crit, type Grid } from "./grid";

const cellCrits = (g: Grid, cell: number): [Crit, Crit] => [g.rows[Math.floor(cell / 3)], g.cols[cell % 3]];

export const fitsCell = (p: Player, g: Grid, cell: number) => {
  const [r, c] = cellCrits(g, cell);
  return matches(p, r) && matches(p, c);
};

// ── Easy Grid: four faces per cell, one fits.

/** Four choices for a cell: one right answer, three that fit only the row or column (or neither). */
export function cellChoices(seed: string, g: Grid, cell: number): { options: Player[]; answer: string } {
  const rng = createRng(`${seed}:choices:${cell}`);
  const [r, c] = cellCrits(g, cell);
  const answer = rng.pick(famousAnswers(r, c));
  const wrong = (p: Player) => !(matches(p, r) && matches(p, c));
  // Half-right decoys make you think: right club, wrong country (or the other way).
  const near = rng.shuffle([...famousFitting(r), ...famousFitting(c)].filter(wrong));
  const far = rng.shuffle(pool().filter(wrong));
  const decoys: Player[] = [];
  for (const p of [...near, ...far]) {
    if (decoys.length >= 3) break;
    if (!decoys.some((d) => d.id === p.id)) decoys.push(p);
  }
  return { options: rng.shuffle([answer, ...decoys]), answer: answer.id };
}

// ── Spin Grid: players land one by one; place each in a cell he fits.

export const SPIN_GRID_LIVES = 3;
export const SPIN_GRID_BINS = 3;

/**
 * The queue: one famous answer per cell (all different, so a perfect board
 * exists), plus three extras that fit somewhere or nowhere, shuffled.
 */
export function spinQueue(seed: string, g: Grid): Player[] {
  const rng = createRng(`${seed}:spinq`);
  const used = new Set<string>();
  const order = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).sort(
    (a, b) => famousAnswers(...cellCrits(g, a)).length - famousAnswers(...cellCrits(g, b)).length,
  );
  const picks: Player[] = [];
  for (const cell of order) {
    const options = famousAnswers(...cellCrits(g, cell)).filter((p) => !used.has(p.id));
    const p = options.length ? rng.pick(options) : null;
    if (p) {
      used.add(p.id);
      picks.push(p);
    }
  }
  const extras = rng.sample(pool().filter((p) => !used.has(p.id)), 3);
  return rng.shuffle([...picks, ...extras]);
}

// ── Odd One Out: three share a club or country, one doesn't.

export type OddRound = { crit: Crit; players: Player[]; odd: string };
export const ODD_LIVES = 1;

export function oddRound(seed: string, n: number): OddRound {
  const rng = createRng(`${seed}:odd:${n}`);
  for (let attempt = 0; attempt < 100; attempt++) {
    // Later rounds use smaller clubs and countries.
    const depth = Math.min(30, 10 + n * 2);
    const crit: Crit =
      rng.next() < 0.6 ? { kind: "club", id: rng.pick(gridClubs().slice(0, depth)) } : { kind: "nation", code: rng.pick(gridNations().slice(0, Math.min(14, 6 + n))) };
    const ins = famousFitting(crit);
    if (ins.length < 3) continue;
    const three = rng.sample(ins, 3);
    // The odd one: same position as one of them, so it isn't obvious.
    const outs = pool().filter((p) => !matches(p, crit));
    const samePos = outs.filter((p) => p.pos === three[0].pos);
    const odd = rng.pick(samePos.length ? samePos : outs);
    return { crit, players: rng.shuffle([...three, odd]), odd: odd.id };
  }
  throw new Error("no odd round");
}
