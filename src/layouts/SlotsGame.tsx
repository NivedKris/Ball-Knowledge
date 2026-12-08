"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  initSlots,
  mysterySlot,
  reduceSlots,
  replaySlots,
  slotLabel,
  type Placement,
  type SlotsAction,
  type SlotsConfig,
  type SlotsState,
} from "@/engine/slots";
import { EntityImage } from "@/components/EntityImage";
import { CountUp, Roll } from "@/components/Roll";
import { haptics } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { crowd } from "@/lib/crowd";
import { meme } from "@/lib/meme";
import { LotReel, decoysOf, useLot } from "@/components/Lot";
import { sfx } from "@/lib/sfx";
import type { EntityView } from "./types";

type Props<E> = {
  cfg: SlotsConfig<E>;
  seed: string;
  initialActions: SlotsAction[];
  view: (id: string) => EntityView;
  /** Singular / plural unit for the stat, e.g. ["WIN", "WINS"]. */
  unit: [string, string];
  /** A stat this big or bigger gets the "big hit" reveal. */
  bigStat: number;
  onProgress: (actions: SlotsAction[]) => void;
  onFinish: (state: SlotsState, actions: SlotsAction[]) => void;
  onQuit: () => void;
};

const REVEAL_MS = 1500;
const FINISH_PAUSE_MS = 900;
/** Keys for slots in display order: 1–9 then 0 for the 10th. */
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const fmt = (n: number) => n.toLocaleString("en-GB");

/**
 * Spin-and-place. You see who it is (photo, name, country, club), never the
 * number: pick a slot on knowledge alone, then the number is revealed.
 */
export function SlotsGame<E>({ cfg, seed, initialActions, view, unit, bigStat, onProgress, onFinish, onQuit }: Props<E>) {
  const reduced = useReducedMotion();
  const actionsRef = useRef<SlotsAction[]>(initialActions);
  const [state, dispatch] = useReducer(
    (s: SlotsState, a: SlotsAction) => reduceSlots(cfg, s, a),
    undefined,
    () => (initialActions.length ? replaySlots(cfg, seed, initialActions) : initSlots(cfg, seed)),
  );

  const namePool = useMemo(() => cfg.pool.map((e) => view(cfg.key(e)).short), [cfg, view]);
  // One slot hides its multiplier until filled; it sits last so its place doesn't give it away.
  const mystery = useMemo(() => mysterySlot(cfg, seed), [cfg, seed]);
  const order = useMemo(
    () => cfg.slots.map((m, i) => ({ m, i })).sort((a, b) => Number(a.i === mystery) - Number(b.i === mystery) || b.m - a.m || a.i - b.i),
    [cfg.slots, mystery],
  );
  const topMultiplier = order[0]?.m ?? 0;
  const unitFor = (n: number) => (n === 1 ? unit[0] : unit[1]);

  // ── Phases inside a spin: the lot lands country → club → player, then you choose,
  // then the placed number is revealed, then the next spin.
  const [reveal, setReveal] = useState<Placement | null>(null);
  const lotActive = state.status === "placing" && !reveal;
  const [lotStage, landAll] = useLot(3, state.spin, { active: lotActive, first: 380, gap: 440 });
  const rolling = lotActive && lotStage < 3;

  const skip = useCallback(() => {
    if (reveal) setReveal(null);
    else landAll();
  }, [reveal, landAll]);

  // Reel decoys: countries and clubs from this mode's pool.
  const [nationDecoys, clubDecoys] = useMemo(() => {
    const views = cfg.pool.slice(0, 300).map((e) => view(cfg.key(e)));
    return [
      decoysOf(views.map((v) => ({ label: v.nation.name, img: v.nation.flag, kind: "flag" as const }))),
      decoysOf(views.map((v) => ({ label: v.club.name, img: v.club.crest, kind: "crest" as const }))),
    ];
  }, [cfg, view]);

  // End the reveal after a beat.
  useEffect(() => {
    if (!reveal) return;
    const t = window.setTimeout(() => setReveal(null), reduced ? 700 : REVEAL_MS);
    return () => clearTimeout(t);
  }, [reveal, reduced]);

  // Finish once the last reveal is done.
  const finished = useRef(false);
  useEffect(() => {
    if (state.status !== "done" || reveal || finished.current) return;
    finished.current = true;
    const t = window.setTimeout(() => onFinish(state, actionsRef.current), reduced ? 200 : FINISH_PAUSE_MS);
    return () => clearTimeout(t);
  }, [state, reveal, onFinish, reduced]);

  const canPlace = state.status === "placing" && !rolling && !reveal && !!state.current;
  const current = state.current ? view(state.current) : null;
  const voicedRef = useRef(new Set<string>());
  useEffect(() => {
    if (current?.name) meme.preloadPlayer(current.name);
  }, [current?.name]);

  const reroll = () => {
    if (!canPlace || state.rerolls <= 0) return;
    const a: SlotsAction = { type: "reroll" };
    sfx.tap();
    actionsRef.current = [...actionsRef.current, a];
    dispatch(a);
    onProgress(actionsRef.current);
  };

  const place = useCallback(
    (slot: number) => {
      if (!canPlace || state.placements[slot]) return;
      const a: SlotsAction = { type: "place", slot };
      const next = reduceSlots(cfg, state, a);
      if (next === state) return;
      const placed = next.history[next.history.length - 1];
      const name = current?.name ?? "";
      // A player's signature clip plays the first time they're placed in a run.
      const voiced = !voicedRef.current.has(name) && meme.hasPlayer(name);
      if (voiced) voicedRef.current.add(name);
      sfx.pick();
      haptics.lock();
      // The reveal lands a moment later: the drumroll is the fun part.
      window.setTimeout(
        () => {
          if (voiced) meme.player(name);
          if (placed.stat >= bigStat) {
            sfx.correct();
            sfx.roar();
            haptics.success();
            crowd("cheer");
          } else sfx.lock();
        },
        reduced ? 0 : 350,
      );
      actionsRef.current = [...actionsRef.current, a];
      setReveal(placed);
      dispatch(a);
      if (next.status !== "done") onProgress(actionsRef.current);
    },
    [bigStat, canPlace, cfg, current, onProgress, reduced, state],
  );

  // Keyboard: 1–9, 0 place into slots as displayed; Space/Enter skips; Esc quits.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((rolling || reveal) && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        skip();
        return;
      }
      const k = KEYS.indexOf(e.key);
      if (k >= 0 && k < order.length) place(order[k].i);
      else if (e.key === "Escape") onQuit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onQuit, order, place, reveal, rolling, skip]);

  const last = state.history[state.history.length - 1];
  const shownTotal = reveal ? state.total - reveal.points : state.total;
  const prevTotal = last && !reveal ? state.total - last.points : shownTotal;
  const progress = Math.min(1, shownTotal / cfg.target);
  const hit = shownTotal >= cfg.target;
  const spinsLeft = state.placements.filter((p) => !p).length;
  const spinNumber = Math.min(reveal ? reveal.spin + 1 : state.spin + 1, cfg.slots.length);

  const announce = reveal
    ? `${view(reveal.entityId).name}: ${reveal.stat} ${unitFor(reveal.stat).toLowerCase()}, times ${reveal.multiplier}, plus ${reveal.points}.`
    : state.status === "done"
      ? `Final total ${state.total} of ${cfg.target}.`
      : current && !rolling
        ? `Spin ${state.spin + 1}: ${current.name}, ${current.sub}. Choose a slot.`
        : "";

  // What the big card shows: the reveal, the final total, or the current spin.
  const cardView = reveal ? view(reveal.entityId) : current;
  const cardRing = reveal ? (reveal.stat >= bigStat ? "gold" : "line") : rolling ? "line" : "pitch";

  return (
    <div className="flex flex-1 flex-col" onPointerDown={() => (rolling || reveal) && skip()}>
      {/* ── HUD */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 border-b border-line bg-bg px-4 pt-3 pb-3 lg:top-[calc(4rem+env(safe-area-inset-top))] lg:px-8 lg:pt-4 lg:pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xs tracking-[0.14em] text-ink-dim">SPIN</span>
            <span className="font-display text-[28px] leading-none tabular lg:text-[36px]">
              {String(spinNumber).padStart(2, "0")}
              <span className="text-ink-dim">/{String(cfg.slots.length).padStart(2, "0")}</span>
            </span>
          </div>
          <div aria-hidden className="hidden flex-1 items-center gap-3 lg:flex">
            <ProgressBar progress={progress} hit={hit} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs tracking-[0.14em] text-ink-dim">TOTAL</span>
            <span className={`font-display text-[28px] leading-none lg:text-[36px] ${hit ? "text-gold" : "text-ink"}`}>
              <CountUp key={`${state.history.length}-${!!reveal}`} from={prevTotal} to={shownTotal} duration={600} onTick={sfx.count} />
              <span className="text-ink-dim">/{fmt(cfg.target)}</span>
            </span>
            <button
              type="button"
              onClick={onQuit}
              aria-label="Quit"
              className="-mr-2 ml-1 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red"
            >
              ✕
            </button>
          </div>
        </div>
        <div aria-hidden className="mt-2 flex items-center gap-2 lg:hidden">
          <ProgressBar progress={progress} hit={hit} />
        </div>
      </div>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-12 lg:px-8 lg:pt-10 lg:pb-12">
        {/* ── The spin card */}
        <div className="px-4 pt-4 lg:sticky lg:top-[calc(9rem+env(safe-area-inset-top))] lg:px-0 lg:pt-0">
          {state.status === "done" && !reveal ? (
            <div className="flex min-h-[132px] flex-col items-center justify-center gap-1 border-2 border-line bg-surface animate-rise lg:min-h-[360px]">
              <span className="text-xs tracking-[0.14em] text-ink-dim">FINAL TOTAL</span>
              <span className={`font-display text-[64px] leading-none tabular lg:text-[120px] ${hit ? "text-gold" : "text-ink"}`}>
                {fmt(state.total)}
              </span>
            </div>
          ) : (
            cardView && (
              <div
                className={`relative flex min-h-[132px] items-center gap-4 border-2 bg-surface p-3 transition-colors lg:min-h-[360px] lg:flex-col lg:justify-center lg:gap-5 lg:p-8 lg:text-center ${
                  reveal ? (reveal.stat >= bigStat ? "border-gold" : "border-ink-dim") : rolling ? "border-line" : "border-pitch"
                }`}
              >
                <span key={rolling ? "r" : `l${state.spin}-${!!reveal}`} className={rolling ? "opacity-30" : reveal ? "" : "animate-flash"}>
                  {rolling ? (
                    <span className="flex size-[112px] items-center justify-center rounded-full border-[3px] border-line font-display text-[48px] text-ink-dim lg:size-[184px] lg:text-[80px]">
                      ?
                    </span>
                  ) : (
                    <>
                      <span className="lg:hidden">
                        <EntityImage view={cardView} size={112} ring={cardRing} />
                      </span>
                      <span className="hidden lg:block">
                        <EntityImage view={cardView} size={184} ring={cardRing} />
                      </span>
                    </>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 lg:flex-none lg:items-center">
                  <Roll
                    value={cardView.short}
                    rolling={rolling}
                    pool={namePool}
                    onTick={lotStage >= 2 ? sfx.tick : undefined}
                    className={`line-clamp-2 text-xl leading-tight font-bold tracking-[0.02em] lg:text-[30px] ${rolling ? "text-ink-dim" : "text-ink"}`}
                  />
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-dim lg:justify-center lg:text-base">
                    <LotReel
                      face={{ label: cardView.nation.name, img: cardView.nation.flag, kind: "flag" }}
                      spinning={rolling && lotStage < 1}
                      decoys={nationDecoys}
                      tick={lotStage < 1}
                    />
                    <LotReel
                      face={{ label: cardView.club.name, img: cardView.club.crest, kind: "crest" }}
                      spinning={rolling && lotStage < 2}
                      decoys={clubDecoys}
                      tick={lotStage >= 1}
                    />
                  </span>
                  {reveal ? (
                    <span key={`rv${reveal.spin}`} className="mt-1 flex items-baseline gap-2 font-display leading-none animate-rise lg:justify-center">
                      <span className={`text-[44px] tabular lg:text-[72px] ${reveal.stat >= bigStat ? "text-gold" : "text-ink"}`}>
                        {fmt(reveal.stat)}
                      </span>
                      <span className="text-[18px] text-ink-dim lg:text-[24px]">{unitFor(reveal.stat)}</span>
                      <span className="text-[22px] text-pitch tabular lg:text-[32px]">
                        {slotLabel(cfg, reveal.multiplier)} = +{fmt(reveal.points)}
                      </span>
                    </span>
                  ) : (
                    !rolling && (
                      <span className="mt-1 flex items-center gap-3 lg:justify-center">
                        <span className="text-xs tracking-[0.14em] text-pitch">
                          <span aria-hidden>&gt; </span>PICK A SLOT
                        </span>
                        {state.rerolls > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reroll();
                            }}
                            className="min-h-9 border border-gold px-2 text-[11px] font-bold tracking-[0.12em] text-gold hover:bg-gold hover:text-on-accent"
                          >
                            ↻ REROLL ({state.rerolls})
                          </button>
                        )}
                      </span>
                    )
                  )}
                </span>
                {rolling && (
                  <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-bg px-2 text-[11px] tracking-[0.14em] text-ink-dim">
                    TAP TO SKIP
                  </span>
                )}
              </div>
            )
          )}
        </div>

        {/* ── Board */}
        <div className="flex flex-col gap-2 px-4 pt-4 pb-4 lg:px-0 lg:pt-0">
          <div className="flex justify-end text-xs tracking-[0.14em] text-ink-dim">
            <span className="tabular">{spinsLeft} LEFT</span>
          </div>
          <ol className="grid grid-cols-2 gap-1.5 lg:gap-2.5" aria-label="Multiplier slots">
            {order.map(({ m, i }, row) => {
              const p = state.placements[i];
              const filled = !!p;
              const big = m === topMultiplier;
              const label = !filled && i === mystery ? "?" : slotLabel(cfg, m);
              const justPlaced = reveal?.slot === i;
              const pv = p ? view(p.entityId) : null;
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={!canPlace || filled}
                    onClick={() => place(i)}
                    aria-label={filled ? `${label} slot: ${pv!.name}, ${p.points} points` : canPlace ? `Place in the ${label} slot` : `${label} slot, empty`}
                    className={`group relative flex min-h-[58px] w-full items-center gap-2 border-2 px-2 py-1 text-left transition-[border-color,background-color,transform] duration-100 active:translate-y-px disabled:cursor-default lg:min-h-[80px] lg:px-3 ${
                      filled
                        ? justPlaced
                          ? "animate-flash border-gold bg-surface"
                          : "border-line bg-surface"
                        : canPlace
                          ? "border-pitch/60 bg-bg hover:border-pitch hover:bg-surface"
                          : "border-dashed border-line bg-bg"
                    }`}
                  >
                    <span aria-hidden className="absolute top-0.5 right-1 hidden text-[10px] leading-none text-ink-dim [@media(hover:hover)]:block">
                      {KEYS[row]}
                    </span>
                    {pv && <EntityImage view={pv} size={40} />}
                    <span className="flex min-w-0 flex-1 flex-col justify-center">
                      <span className="flex items-baseline justify-between gap-1">
                        <span
                          className={`font-display leading-none tabular ${filled ? "text-[20px] lg:text-[26px]" : "text-[26px] lg:text-[36px]"} ${
                            big ? "text-gold" : "text-ink"
                          } ${filled ? "opacity-70" : ""}`}
                        >
                          {label}
                        </span>
                        {p && <span className="font-display text-[20px] leading-none text-pitch tabular lg:text-[28px]">+{fmt(p.points)}</span>}
                      </span>
                      {pv && <span className="line-clamp-2 text-[11px] leading-tight font-bold lg:text-sm">{pv.short}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </div>
  );
}

function ProgressBar({ progress, hit }: { progress: number; hit: boolean }) {
  return (
    <>
      <div className="relative h-2.5 flex-1 border border-line">
        <div
          className={`absolute inset-y-0 left-0 transition-[width] duration-500 ease-out ${hit ? "bg-gold" : "bg-pitch"}`}
          style={{ width: `${progress * 100}%` }}
        />
        <div
          className="absolute inset-0"
          style={{ backgroundImage: "repeating-linear-gradient(to right, transparent 0 calc(10% - 2px), var(--bg) calc(10% - 2px) 10%)" }}
        />
      </div>
      <span className="w-9 text-right text-xs text-ink-dim tabular">{Math.round(progress * 100)}%</span>
    </>
  );
}
