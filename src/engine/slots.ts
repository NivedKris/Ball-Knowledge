/**
 * Spin-and-place engine. Each spin draws one entity; you place it straight
 * into a free multiplier slot (no moving it later). Score = Σ stat × slot.
 * A run is a pure reducer, so seed + actions replay it exactly.
 */
import { createRng } from "./prng";

export type SlotsConfig<E> = {
  id: string;
  target: number;
  /** Multipliers, one per slot. Repeats are fine (x1 x1 x1 x2 …). */
  slots: number[];
  /** True: the same entity can come up on more than one spin (the trend's rule). */
  repeats: boolean;
  /** How a multiplier is written on the board, e.g. 2 → "DOUBLE". Defaults to "×2". */
  label?: (multiplier: number) => string;
  pool: readonly E[];
  key: (e: E) => string;
  stat: (e: E) => number;
  /** Relative chance an entity is drawn on a spin. */
  weight: (e: E) => number;
  /** Rerolls per run: swap the current draw for a new one. Default 1. */
  rerolls?: number;
};

export type Placement = {
  spin: number;
  entityId: string;
  stat: number;
  slot: number; // slot index
  multiplier: number;
  points: number;
};

export type SlotsState = {
  seed: string;
  spin: number; // 0-based index of the current spin
  current: string | null; // entity waiting to be placed
  seen: string[];
  placements: (Placement | null)[]; // by slot index
  history: Placement[]; // in the order they were placed
  total: number;
  status: "placing" | "done";
  /** Rerolls left this run. */
  rerolls: number;
};

export type SlotsAction = { type: "place"; slot: number } | { type: "reroll" };

function draw<E>(cfg: SlotsConfig<E>, seed: string, spin: number, seen: readonly string[], reroll = 0): string {
  const rng = createRng(`${seed}:${cfg.id}:s${spin}${reroll ? `:r${reroll}` : ""}`);
  const seenSet = new Set(cfg.repeats ? [] : seen);
  const available = cfg.pool.filter((e) => !seenSet.has(cfg.key(e)));
  return cfg.key(rng.weightedPick(available, cfg.weight));
}

export function initSlots<E>(cfg: SlotsConfig<E>, seed: string): SlotsState {
  const current = draw(cfg, seed, 0, []);
  return {
    seed,
    spin: 0,
    current,
    seen: [current],
    placements: cfg.slots.map(() => null),
    history: [],
    total: 0,
    status: "placing",
    rerolls: cfg.rerolls ?? 1,
  };
}

/** One slot (never the biggest) keeps its multiplier hidden until it's filled. Seeded. */
export function mysterySlot(cfg: { slots: number[] }, seed: string): number {
  const top = Math.max(...cfg.slots);
  const candidates = cfg.slots.map((m, i) => ({ m, i })).filter((x) => x.m !== top).map((x) => x.i);
  return candidates.length ? createRng(`${seed}:mystery`).pick(candidates) : -1;
}

export function reduceSlots<E>(cfg: SlotsConfig<E>, state: SlotsState, action: SlotsAction): SlotsState {
  if (state.status !== "placing" || !state.current) return state;
  if (action.type === "reroll") {
    if (state.rerolls <= 0) return state;
    const used = (cfg.rerolls ?? 1) - state.rerolls + 1;
    const current = draw(cfg, state.seed, state.spin, state.seen, used);
    return { ...state, current, seen: [...state.seen, current], rerolls: state.rerolls - 1 };
  }
  if (action.slot < 0 || action.slot >= cfg.slots.length || state.placements[action.slot]) return state;

  const entity = cfg.pool.find((e) => cfg.key(e) === state.current)!;
  const stat = cfg.stat(entity);
  const multiplier = cfg.slots[action.slot];
  const placement: Placement = {
    spin: state.spin,
    entityId: state.current,
    stat,
    slot: action.slot,
    multiplier,
    points: stat * multiplier,
  };
  const placements = state.placements.map((p, i) => (i === action.slot ? placement : p));
  const total = state.total + placement.points;
  const history = [...state.history, placement];

  if (placements.every(Boolean)) {
    return { ...state, placements, history, total, current: null, status: "done" };
  }
  const spin = state.spin + 1;
  const current = draw(cfg, state.seed, spin, state.seen);
  return { ...state, placements, history, total, spin, current, seen: [...state.seen, current] };
}

export function replaySlots<E>(cfg: SlotsConfig<E>, seed: string, actions: readonly SlotsAction[]): SlotsState {
  return actions.reduce((s, a) => reduceSlots(cfg, s, a), initSlots(cfg, seed));
}

/**
 * The best score possible with the same draws: biggest stat in the biggest slot.
 * Also returns, per slot, the stat that optimal placement would have put there.
 */
export function optimalPlacement(state: SlotsState, slots: number[]): { score: number; statBySlot: number[] } {
  const stats = state.history.map((p) => p.stat).sort((a, b) => b - a);
  const order = slots.map((m, i) => ({ m, i })).sort((a, b) => b.m - a.m);
  const statBySlot = slots.map(() => 0);
  order.forEach(({ i }, rank) => (statBySlot[i] = stats[rank] ?? 0));
  const score = statBySlot.reduce((sum, s, i) => sum + s * slots[i], 0);
  return { score, statBySlot };
}

export const slotLabel = (cfg: { label?: (m: number) => string }, m: number) => (cfg.label ? cfg.label(m) : `×${m}`);

/**
 * Per slot: was it filled as well as it could have been? Slots that share a
 * multiplier are judged as a group, so swapping two x1s never counts against you.
 */
export function slotVerdicts(state: SlotsState, slots: number[]): boolean[] {
  const { statBySlot } = optimalPlacement(state, slots);
  const verdicts = slots.map(() => false);
  for (const m of new Set(slots)) {
    const idx = slots.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
    const want = idx.map((i) => statBySlot[i]);
    for (const i of idx) {
      const stat = state.placements[i]?.stat;
      const k = want.indexOf(stat ?? -1);
      if (k >= 0) {
        verdicts[i] = true;
        want.splice(k, 1);
      }
    }
  }
  return verdicts;
}
