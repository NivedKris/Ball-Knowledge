/**
 * Spin-and-stack engine (family A). A run is a pure reducer:
 * (state, action) → state, so any run replays exactly from its seed + actions.
 *
 * Each round offers `offerSize` entities and a multiplier. The stat stays
 * hidden until you pick (that is the knowledge part); you bank stat × multiplier.
 */
import { createRng } from "./prng";

export type Multiplier = { value: number; weight: number };

export type StackConfig<E> = {
  id: string;
  rounds: number;
  target: number;
  offerSize: number;
  multipliers: Multiplier[];
  /** Over the target ends the run with 0 (blackjack rule). */
  bust: boolean;
  pool: readonly E[];
  key: (e: E) => string;
  stat: (e: E) => number;
  /** Relative chance an entity is drawn into an offer. */
  weight: (e: E) => number;
};

export type StackPick = {
  round: number;
  offer: string[];
  pickedIndex: number;
  entityId: string;
  stat: number;
  multiplier: number;
  points: number;
  /** True when no other card in the offer had a higher stat. */
  best: boolean;
};

export type StackState = {
  seed: string;
  round: number; // 0-based index of the current round
  offer: string[];
  multiplier: number;
  seen: string[]; // every entity offered so far: nobody comes back
  picks: StackPick[];
  total: number;
  status: "choosing" | "revealed" | "done";
  busted: boolean;
};

export type StackAction = { type: "pick"; index: number } | { type: "next" };

function drawRound<E>(cfg: StackConfig<E>, seed: string, round: number, seen: readonly string[]) {
  const rng = createRng(`${seed}:${cfg.id}:r${round}`);
  const seenSet = new Set(seen);
  const available = cfg.pool.filter((e) => !seenSet.has(cfg.key(e)));
  const offer = rng.weightedSample(available, cfg.offerSize, cfg.weight).map(cfg.key);
  const multiplier = rng.weightedPick(cfg.multipliers, (m) => m.weight).value;
  return { offer, multiplier };
}

export function initStack<E>(cfg: StackConfig<E>, seed: string): StackState {
  const { offer, multiplier } = drawRound(cfg, seed, 0, []);
  return {
    seed,
    round: 0,
    offer,
    multiplier,
    seen: offer,
    picks: [],
    total: 0,
    status: "choosing",
    busted: false,
  };
}

export function reduceStack<E>(cfg: StackConfig<E>, state: StackState, action: StackAction): StackState {
  const byId = new Map(cfg.pool.map((e) => [cfg.key(e), e] as const));

  switch (action.type) {
    case "pick": {
      if (state.status !== "choosing") return state;
      const entityId = state.offer[action.index];
      if (entityId === undefined) return state;
      const stats = state.offer.map((id) => cfg.stat(byId.get(id)!));
      const stat = stats[action.index];
      const points = stat * state.multiplier;
      const total = state.total + points;
      const busted = cfg.bust && total > cfg.target;
      const pick: StackPick = {
        round: state.round,
        offer: state.offer,
        pickedIndex: action.index,
        entityId,
        stat,
        multiplier: state.multiplier,
        points,
        best: stat >= Math.max(...stats),
      };
      return { ...state, picks: [...state.picks, pick], total, busted, status: "revealed" };
    }
    case "next": {
      if (state.status !== "revealed") return state;
      const nextRound = state.round + 1;
      if (state.busted || nextRound >= cfg.rounds) return { ...state, status: "done" };
      const { offer, multiplier } = drawRound(cfg, state.seed, nextRound, state.seen);
      return {
        ...state,
        round: nextRound,
        offer,
        multiplier,
        seen: [...state.seen, ...offer],
        status: "choosing",
      };
    }
  }
}

export function replayStack<E>(cfg: StackConfig<E>, seed: string, actions: readonly StackAction[]): StackState {
  return actions.reduce((s, a) => reduceStack(cfg, s, a), initStack(cfg, seed));
}

/** Final score: the total, or 0 after a bust. */
export function stackScore(state: StackState): number {
  return state.busted ? 0 : state.total;
}
