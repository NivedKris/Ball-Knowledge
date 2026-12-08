"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { initStack, reduceStack, replayStack, type StackAction, type StackConfig, type StackState } from "@/engine/stack";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { CountUp, Roll } from "@/components/Roll";
import { haptics } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { sfx } from "@/lib/sfx";

export type { EntityView as StackEntityView } from "./types";
import type { EntityView as StackEntityView } from "./types";

type Props<E> = {
  cfg: StackConfig<E>;
  seed: string;
  initialActions: StackAction[];
  view: (id: string) => StackEntityView;
  /** Plural stat label, e.g. "BALLON D'ORS". */
  statLabel: string;
  onProgress: (actions: StackAction[]) => void;
  onFinish: (state: StackState, actions: StackAction[]) => void;
  onQuit: () => void;
};

type Mark = "best-big" | "best" | "miss" | "blank";
function markOf(p: StackState["picks"][number]): Mark {
  if (p.points === 0) return "blank";
  if (!p.best) return "miss";
  return p.points >= 300 ? "best-big" : "best";
}
const MARK_CELL: Record<Mark, string> = {
  "best-big": "border-gold bg-gold text-on-accent",
  best: "border-pitch bg-pitch text-on-accent",
  miss: "border-ink-dim bg-surface text-ink",
  blank: "border-red bg-surface text-red",
};

// Timeline (ms from round start): cards lock in sequence, then the multiplier.
const T_CARD = [620, 780, 940];
const T_MULT = 1500;

export function StackGame<E>({ cfg, seed, initialActions, view, statLabel, onProgress, onFinish, onQuit }: Props<E>) {
  const reduced = useReducedMotion();
  const actionsRef = useRef<StackAction[]>(initialActions);
  const [state, dispatch] = useReducer(
    (s: StackState, a: StackAction) => reduceStack(cfg, s, a),
    undefined,
    () => (initialActions.length ? replayStack(cfg, seed, initialActions) : initStack(cfg, seed)),
  );

  // ── Round timeline
  const [lockedCards, setLockedCards] = useState(state.status === "choosing" ? 0 : 3);
  const [multLocked, setMultLocked] = useState(state.status !== "choosing");
  const [multHot, setMultHot] = useState(-1); // highlighted multiplier while rolling
  const timers = useRef<number[]>([]);

  const multValues = useMemo(() => cfg.multipliers.map((m) => m.value), [cfg]);
  const multIndex = multValues.indexOf(state.multiplier);
  const namePool = useMemo(() => cfg.pool.map((e) => view(cfg.key(e)).short), [cfg, view]);
  const byId = useMemo(() => new Map(cfg.pool.map((e) => [cfg.key(e), e] as const)), [cfg]);
  const statOf = useCallback((id: string) => cfg.stat(byId.get(id)!), [byId, cfg]);
  const offerStats = state.offer.map(statOf);
  const offerMax = Math.max(...offerStats);
  const bestId = state.offer[offerStats.indexOf(offerMax)];

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };

  const finishTimeline = useCallback(() => {
    clearTimers();
    setLockedCards(3);
    setMultLocked(true);
    setMultHot(-1);
  }, []);

  useEffect(() => {
    if (state.status !== "choosing") return;
    clearTimers();
    if (reduced) {
      timers.current.push(window.setTimeout(finishTimeline, 0));
      return clearTimers;
    }
    timers.current.push(
      window.setTimeout(() => {
        setLockedCards(0);
        setMultLocked(false);
        setMultHot(-1);
      }, 0),
    );
    T_CARD.forEach((t, i) =>
      timers.current.push(
        window.setTimeout(() => {
          setLockedCards(i + 1);
          sfx.lock();
          haptics.lock();
        }, t),
      ),
    );
    // Multiplier wheel: hop the highlight, slowing down, then land.
    let at = T_CARD[2] + 60;
    let hop = 0;
    while (at < T_MULT - 40) {
      const idx = hop % multValues.length;
      timers.current.push(
        window.setTimeout(() => {
          setMultHot(idx);
          sfx.tick();
        }, at),
      );
      hop++;
      at += 55 + hop * 9;
    }
    timers.current.push(
      window.setTimeout(() => {
        setMultLocked(true);
        setMultHot(-1);
        sfx.lock();
        haptics.lock();
      }, T_MULT),
    );
    return clearTimers;
    // Restart only when a new round begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.round, state.status === "choosing", reduced]);

  const rolling = state.status === "choosing" && !(lockedCards === 3 && multLocked);
  const canPick = state.status === "choosing" && !rolling;

  const act = useCallback(
    (a: StackAction) => {
      const next = reduceStack(cfg, state, a);
      if (next === state) return;
      actionsRef.current = [...actionsRef.current, a];
      dispatch(a);
      if (next.status === "done") onFinish(next, actionsRef.current);
      else onProgress(actionsRef.current);
    },
    [cfg, state, onFinish, onProgress],
  );

  const pick = useCallback(
    (index: number) => {
      if (!canPick) return;
      const stat = offerStats[index];
      const best = stat >= offerMax;
      if (stat === 0) {
        sfx.wrong();
        haptics.error();
      } else if (best) {
        sfx.correct();
        haptics.success();
      } else {
        sfx.pick();
        haptics.tap();
      }
      act({ type: "pick", index });
    },
    [act, canPick, offerStats, offerMax],
  );

  const next = useCallback(() => {
    if (state.status !== "revealed") return;
    act({ type: "next" });
  }, [act, state.status]);

  // Keyboard: 1–3 pick, Enter/Space next, Esc quit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (rolling && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        finishTimeline();
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= state.offer.length) pick(n - 1);
      else if ((e.key === "Enter" || e.key === " ") && state.status === "revealed") {
        e.preventDefault();
        next();
      } else if (e.key === "Escape") onQuit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finishTimeline, next, onQuit, pick, rolling, state.offer.length, state.status]);

  const lastPick = state.status === "revealed" ? state.picks[state.picks.length - 1] : undefined;
  const prevTotal = lastPick ? state.total - lastPick.points : state.total;
  const isLastRound = state.round === cfg.rounds - 1;
  const progress = Math.min(1, state.total / cfg.target);

  const announce = (() => {
    if (lastPick) {
      const v = view(lastPick.entityId);
      return `${v.name}: ${lastPick.stat} times ${lastPick.multiplier} equals ${lastPick.points}. Total ${state.total}.`;
    }
    if (!rolling) {
      return `Round ${state.round + 1} of ${cfg.rounds}. ${state.offer.map((id) => view(id).name).join(", ")}. Multiplier ${state.multiplier}.`;
    }
    return "";
  })();

  return (
    <div
      className="flex flex-1 flex-col"
      onPointerDown={() => {
        if (rolling) finishTimeline();
      }}
    >
      {/* ── HUD */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 border-b border-line bg-bg px-4 pt-3 pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-xs tracking-[0.14em] text-ink-dim">RND</span>
            <span className="font-display text-[28px] leading-none tabular">
              {String(state.round + 1).padStart(2, "0")}
              <span className="text-ink-dim">/{cfg.rounds}</span>
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs tracking-[0.14em] text-ink-dim">TOTAL</span>
            <span className={`font-display text-[28px] leading-none ${state.total >= cfg.target ? "text-gold" : "text-ink"}`}>
              <CountUp key={state.picks.length} from={prevTotal} to={state.total} duration={650} onTick={sfx.count} />
              <span className="text-ink-dim">/{cfg.target}</span>
            </span>
            <button
              type="button"
              onClick={onQuit}
              aria-label="Quit to intro (progress is saved)"
              className="-mr-2 ml-1 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red"
            >
              ✕
            </button>
          </div>
        </div>
        <div aria-hidden className="mt-2 flex items-center gap-2">
          <div className="relative h-2.5 flex-1 border border-line">
            <div
              className={`absolute inset-y-0 left-0 transition-[width] duration-500 ease-out ${state.total >= cfg.target ? "bg-gold" : "bg-pitch"}`}
              style={{ width: `${progress * 100}%` }}
            />
            {/* Segment ticks every 10%: a blocky, terminal-style bar */}
            <div
              className="absolute inset-0"
              style={{ backgroundImage: "repeating-linear-gradient(to right, transparent 0 calc(10% - 2px), var(--bg) calc(10% - 2px) 10%)" }}
            />
          </div>
          <span className="w-9 text-right text-xs text-ink-dim tabular">{Math.round(progress * 100)}%</span>
        </div>
        {/* Round tracker */}
        <ol className="mt-2 grid grid-cols-10 gap-1" aria-label="Rounds">
          {Array.from({ length: cfg.rounds }, (_, i) => {
            const p = state.picks[i];
            const current = i === state.round && state.status !== "done";
            return (
              <li
                key={i}
                aria-label={p ? `Round ${i + 1}: ${p.points} points` : `Round ${i + 1}`}
                className={`flex h-6 items-center justify-center border font-display text-[15px] leading-none tabular ${
                  p ? MARK_CELL[markOf(p)] : current ? "border-pitch text-pitch" : "border-line text-line"
                }`}
              >
                {p ? (p.points >= 1000 ? "1K" : p.points || "0") : current ? <span className="animate-blink">▌</span> : "·"}
              </li>
            );
          })}
        </ol>
      </div>

      {/* ── Multiplier */}
      <div className="px-4 pt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs tracking-[0.14em] text-ink-dim">
          <span>MULTIPLIER</span>
          {rolling && <span className="text-[11px] animate-blink">TAP TO SKIP</span>}
        </div>
        <div className="grid grid-cols-4 gap-1.5" role="presentation">
          {multValues.map((v, i) => {
            const landed = multLocked && i === multIndex;
            const hot = !multLocked && i === multHot;
            return (
              <div
                key={`${state.round}-${v}-${landed}`}
                className={`flex h-12 items-center justify-center border font-display text-[30px] leading-none transition-colors duration-75 ${
                  landed
                    ? "animate-flash border-gold bg-gold text-on-accent"
                    : hot
                      ? "border-gold text-gold"
                      : multLocked
                        ? "border-line text-line"
                        : "border-line text-ink-dim"
                }`}
              >
                ×{v}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Offer */}
      <div className="flex flex-col gap-2 px-4 pt-4">
        <div className="flex items-center justify-between text-xs tracking-[0.14em] text-ink-dim">
          <span>{state.status === "revealed" ? "REVEAL" : canPick ? `PICK THE MOST ${statLabel}` : "SPINNING…"}</span>
        </div>
        {state.offer.map((id, i) => {
          const v = view(id);
          const locked = i < lockedCards;
          const revealed = state.status === "revealed";
          const picked = lastPick?.pickedIndex === i;
          const stat = offerStats[i];
          const isBest = revealed && stat >= offerMax;
          const border = picked
            ? stat === 0
              ? "border-red"
              : isBest
                ? "border-gold"
                : "border-ink"
            : canPick
              ? "border-line hover:border-pitch"
              : "border-line";
          return (
            <button
              key={`${state.round}-${i}`}
              type="button"
              disabled={!canPick}
              onClick={() => pick(i)}
              aria-label={canPick ? `Pick ${v.name}` : v.name}
              className={`group relative flex min-h-[84px] items-center gap-3 border-2 bg-surface px-3 py-2 text-left transition-[border-color,opacity,transform] duration-100 active:translate-y-px disabled:cursor-default ${border} ${
                revealed && !picked ? "opacity-60" : ""
              } ${picked && stat === 0 ? "animate-shake" : ""}`}
            >
              <span
                aria-hidden
                className={`absolute top-1 left-1.5 text-[11px] leading-none ${canPick ? "text-pitch" : "text-line"} hidden [@media(hover:hover)]:block`}
              >
                {i + 1}
              </span>
              <span key={locked ? "l" : "r"} className={`${locked ? "animate-flash" : "opacity-40"} transition-opacity`}>
                {locked ? (
                  <Avatar kit={v.kit} number={v.number} initials={v.initials} size={56} />
                ) : (
                  <span className="flex size-14 items-center justify-center border border-line font-display text-[28px] text-ink-dim">
                    ?
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Roll
                  value={v.short}
                  rolling={!locked}
                  pool={namePool}
                  onTick={i === 0 ? sfx.tick : undefined}
                  className={`line-clamp-2 text-base leading-tight font-bold tracking-[0.02em] ${locked ? "text-ink" : "text-ink-dim"}`}
                />
                <span className={`truncate text-xs tracking-[0.08em] text-ink-dim ${locked ? "" : "invisible"}`}>{v.sub}</span>
              </span>
              <span className="flex w-16 shrink-0 flex-col items-end leading-none">
                {revealed ? (
                  <span key="rev" className="flex flex-col items-end animate-rise">
                    <span
                      className={`font-display text-[44px] leading-none tabular ${
                        stat === 0 ? "text-red" : isBest ? "text-gold" : "text-ink"
                      }`}
                    >
                      {stat}
                    </span>
                    <span className="text-[10px] tracking-[0.12em] text-ink-dim">{stat === 1 ? "WIN" : "WINS"}</span>
                  </span>
                ) : (
                  <span
                    className={`flex size-12 items-center justify-center border font-display text-[32px] ${
                      canPick ? "border-pitch text-pitch group-hover:bg-pitch group-hover:text-on-accent" : "border-line text-line"
                    }`}
                  >
                    ?
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Points callout */}
      <div className="flex min-h-[76px] flex-col items-center justify-center px-4 pt-3" aria-hidden>
        {lastPick && (
          <div key={state.picks.length} className="flex flex-col items-center gap-1 animate-rise">
            <div className="font-display text-[36px] leading-none tabular">
              <span className={lastPick.stat === 0 ? "text-red" : "text-ink"}>{lastPick.stat}</span>
              <span className="text-ink-dim"> × </span>
              <span className="text-gold">{lastPick.multiplier}</span>
              <span className="text-ink-dim"> = </span>
              <span className={lastPick.points === 0 ? "text-red" : lastPick.best ? "text-pitch" : "text-ink"}>
                +{lastPick.points}
              </span>
            </div>
            <p className="text-xs tracking-[0.1em] text-ink-dim">
              {lastPick.points === 0
                ? "NEVER WON IT. BLANK ROUND."
                : lastPick.best
                  ? "BEST PICK ✓"
                  : `BEST WAS ${view(bestId).short} · ${offerMax}`}
            </p>
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* ── Action bar */}
      <div className="sticky bottom-0 z-30 mt-auto border-t border-line bg-bg px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {state.status === "revealed" ? (
          <Button variant={isLastRound ? "gold" : "primary"} block kbd="ENTER" onClick={next} className="min-h-14 text-base">
            {isLastRound ? "SEE RESULT ▶" : "NEXT ROUND ▶"}
          </Button>
        ) : (
          <div className="flex min-h-14 items-center justify-center text-xs tracking-[0.14em] text-ink-dim">
            {canPick ? (
              <span>
                <span className="text-pitch">&gt;</span> TAP A PLAYER<span className="hidden [@media(hover:hover)]:inline"> OR PRESS 1–3</span>
              </span>
            ) : (
              <span className="animate-blink">ROLLING…</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
