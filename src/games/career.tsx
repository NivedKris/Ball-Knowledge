"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SpriteName } from "@/assets/pixels";
import { ClubBadge } from "@/components/ClubBadge";
import { Button } from "@/components/Button";
import { Sprite } from "@/components/Pixel";
import { CountUp, Roll } from "@/components/Roll";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { sfx } from "@/lib/sfx";
import { CAREER_CLUBS, POSITION_NAMES, legacyHeadline, rollCareer, type Career, type Tier } from "@/modes/career";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { clubLabel, nationInfo, nationLabel } from "@/data/db";
import { LotReel } from "@/components/Lot";
import { lotDecoys } from "./view";

export const TILE_BG = ["bg-red", "bg-gold", "bg-blue", "bg-pitch"];
const ALL_CLUBS = Object.values(CAREER_CLUBS).flat();
const TIER_CELL: Record<Tier, Cell> = { elite: "y", big: "g", mid: "k", exotic: "k" };

/** Each step rolls, then waits for the player to tap for the next one. */
type Phase =
  | { step: "nation"; rolling: boolean }
  | { step: "position"; rolling: boolean }
  | { step: "stage"; i: number; rolling: boolean }
  | { step: "stats" }
  | { step: "done" };

const POS_POOL = Object.values(POSITION_NAMES).map((s) => s.toUpperCase());

export function toResult(c: Career): RunResult {
  return {
    score: c.legacy,
    suffix: "/100",
    win: c.legacy >= 60,
    headline: legacyHeadline(c.legacy),
    subline: `${POSITION_NAMES[c.position]} · ${c.apps} apps · ${c.goals} goals`,
    cells: c.stages.map((s) => TIER_CELL[s.tier]),
    recap: c.stages.map((s) => ({
      left: `${s.from}–${s.to}`,
      mid: `${s.label}: ${clubLabel(s.club)}`,
      right: `${s.apps}/${s.goals}`,
      good: s.tier === "elite",
    })),
    tierRatio: c.legacy / 60,
  };
}

export default function CareerGame({ modeId, seed, onFinish, onQuit }: GameProps) {
  const length = modeId === "career-long" ? "long" : "classic";
  const career = useMemo(() => rollCareer(seed, length), [seed, length]);
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>({ step: "nation", rolling: true });
  const timer = useRef<number | null>(null);

  const later = useCallback((ms: number, fn: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, reduced ? Math.min(ms, 150) : ms);
  }, [reduced]);

  /** Stop a roll early (tap anywhere while it spins). */
  const lockNow = useCallback(() => {
    setPhase((p) => ("rolling" in p && p.rolling ? { ...p, rolling: false } : p));
  }, []);

  /** The player's tap: reveal the next step. */
  const next = useCallback(() => {
    sfx.unlock();
    sfx.tap();
    haptics.tap();
    setPhase((p) => {
      if ("rolling" in p && p.rolling) return { ...p, rolling: false };
      if (p.step === "nation") return { step: "position", rolling: true };
      if (p.step === "position") return { step: "stage", i: 0, rolling: true };
      if (p.step === "stage") return p.i + 1 < career.stages.length ? { step: "stage", i: p.i + 1, rolling: true } : { step: "stats" };
      return p;
    });
  }, [career.stages.length]);

  const rollingNow = "rolling" in phase && phase.rolling;

  // Rolls stop on their own; everything else waits for a tap.
  useEffect(() => {
    if (rollingNow) {
      later(phase.step === "nation" ? 1100 : phase.step === "position" ? 1000 : 950, lockNow);
      return () => {
        if (timer.current) clearTimeout(timer.current);
      };
    }
    if (phase.step === "nation") {
      // Country lands, then the position spins straight away.
      sfx.lock();
      haptics.lock();
      later(550, () => setPhase({ step: "position", rolling: true }));
    } else if (phase.step === "position") {
      sfx.lock();
      haptics.lock();
    } else if (phase.step === "stage") {
      const s = career.stages[phase.i];
      sfx.lock();
      haptics.lock();
      if (s.tier === "elite") {
        sfx.correct();
        crowd("cheer");
      }
    } else if (phase.step === "stats") {
      if (career.ballonDors > 0 || career.worldCups > 0) {
        sfx.roar();
        crowd("cheer");
      }
      later(1900, () => setPhase({ step: "done" }));
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const revealed = (i: number) => phase.step === "stats" || phase.step === "done" || (phase.step === "stage" && (i < phase.i || (i === phase.i && !phase.rolling)));
  const rollingAt = (i: number) => phase.step === "stage" && phase.i === i && phase.rolling;
  const showStats = phase.step === "stats" || phase.step === "done";
  const nextLabel =
    phase.step === "position" || phase.step === "nation"
      ? career.stages[0].label
      : phase.step === "stage" && phase.i + 1 < career.stages.length
        ? career.stages[phase.i + 1].label
        : "THE NUMBERS";

  // Space / Enter reveal the next step on desktop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (phase.step === "done") onFinish(toResult(career));
      else if (phase.step !== "stats") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [career, next, onFinish, phase.step]);
  const long = length === "long";

  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-10"
      onPointerDown={() => rollingNow && lockNow()}
    >
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <span className="text-[11px] tracking-[0.16em] text-ink-dim">MY FOOTBALL CAREER</span>
          <LotReel
            face={{ label: nationLabel(career.nation), img: nationInfo(career.nation)?.flag ?? null, kind: "flag" }}
            spinning={phase.step === "nation" && phase.rolling}
            decoys={lotDecoys().nations}
            size={22}
            className="text-sm font-bold lg:text-base"
          />
          <span className={phase.step === "nation" ? "invisible" : ""}>
            <Roll
              value={POSITION_NAMES[career.position].toUpperCase()}
              rolling={phase.step === "position" && phase.rolling}
              pool={POS_POOL}
              onTick={sfx.tick}
              className="font-pixel text-[15px] leading-tight text-pitch lg:text-[22px]"
            />
          </span>
        </div>
        <button type="button" onClick={onQuit} aria-label="Quit" className="-mr-2 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red">
          ✕
        </button>
      </div>

      {/* Stages */}
      <ol className="grid grid-cols-4 gap-2 lg:gap-3">
        {career.stages.map((s, i) => {
          const shown = revealed(i);
          const rolling = rollingAt(i);
          return (
            <li key={s.key} className="flex flex-col gap-1.5">
              <div
                className={`relative flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden border-2 pb-3 transition-colors ${
                  shown ? `${TILE_BG[i % TILE_BG.length]} border-transparent` : rolling ? "border-pitch bg-surface" : "border-dashed border-line bg-bg"
                } ${shown ? "animate-flash" : ""}`}
              >
                {shown ? (
                  <>
                    <span className="lg:hidden">
                      <ClubBadge code={s.club} size={long ? 40 : 52} className="shadow-[0_2px_0_rgb(0_0_0/0.25)]" />
                    </span>
                    <span className="hidden lg:block">
                      <ClubBadge code={s.club} size={long ? 64 : 88} className="shadow-[0_2px_0_rgb(0_0_0/0.25)]" />
                    </span>
                  </>
                ) : rolling ? (
                  <RollingBadge size={long ? 40 : 52} />
                ) : (
                  <span className="font-display text-[34px] text-line">?</span>
                )}
                <span
                  className={`absolute inset-x-1 bottom-1 text-center font-bold leading-tight tracking-[0.06em] ${long ? "text-[8px] lg:text-[11px]" : "text-[9px] lg:text-xs"} ${
                    shown ? "text-on-accent" : "text-ink-dim"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              <div className={`flex min-h-9 flex-col text-[10px] leading-tight lg:text-xs ${shown ? "animate-rise" : "invisible"}`}>
                <span className="truncate font-bold">{clubLabel(s.club)}</span>
                <span className="text-ink-dim">age {s.from}–{s.to}</span>
                {!long && (
                  <span className="text-ink-dim">
                    {s.apps} apps · {s.goals} g
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Stat line */}
      <div className={`grid grid-cols-4 gap-2 sm:grid-cols-7 ${showStats ? "" : "opacity-30"}`} aria-live="polite">
        <Stat sprite="boot" label="APPS" value={career.apps} show={showStats} delay={0} />
        <Stat sprite="ball" label="GOALS" value={career.goals} show={showStats} delay={1} />
        <Stat sprite="trophy" label="LEAGUES" value={career.leagues} show={showStats} delay={2} />
        <Stat sprite="europa" label="EUROPA" value={career.europa} show={showStats} delay={3} />
        <Stat sprite="ucl" label="UCL" value={career.ucl} show={showStats} delay={4} />
        <Stat sprite="worldcup" label="WORLD CUP" value={career.worldCups} show={showStats} delay={5} gold={career.worldCups > 0} />
        <Stat sprite="goldball" label="BALLON D'OR" value={career.ballonDors} show={showStats} delay={6} gold={career.ballonDors > 0} />
      </div>

      <div className="sticky bottom-0 -mx-4 mt-auto bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:bg-transparent lg:px-0">
        {phase.step === "done" ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={() => onFinish(toResult(career))}>
            FULL TIME ▶
          </Button>
        ) : phase.step === "stats" ? (
          <div className="min-h-16" />
        ) : (
          <Button variant="gold" block kbd="SPACE" className="min-h-16 text-lg" disabled={rollingNow} onClick={next}>
            {rollingNow ? "…" : nextLabel} ▶
          </Button>
        )}
      </div>
    </div>
  );
}

export function Stat({ sprite, label, value, show, delay, gold }: { sprite: SpriteName; label: string; value: number; show: boolean; delay: number; gold?: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!show) return;
    const t = window.setTimeout(() => setOn(true), delay * 220);
    return () => clearTimeout(t);
  }, [show, delay]);
  return (
    <div className="flex flex-col items-center gap-1">
      <Sprite name={sprite} scale={2} />
      <span
        className={`flex h-11 w-full items-center justify-center border-2 font-display text-[30px] leading-none tabular ${
          on ? (gold ? "animate-flash border-gold bg-gold text-on-accent" : "border-ink bg-ink text-bg") : "border-line text-line"
        }`}
      >
        {on ? <CountUp to={value} duration={600} onTick={sfx.count} /> : "–"}
      </span>
      <span className="text-[9px] tracking-[0.1em] text-ink-dim">{label}</span>
    </div>
  );
}

/** Crests flicking past like a slot machine (decorative). */
function RollingBadge({ size }: { size: number }) {
  const [code, setCode] = useState(ALL_CLUBS[0]);
  useEffect(() => {
    const id = window.setInterval(() => {
      setCode(ALL_CLUBS[Math.floor(Math.random() * ALL_CLUBS.length)]);
      sfx.tick();
    }, 80);
    return () => clearInterval(id);
  }, []);
  return <ClubBadge code={code} size={size} className="opacity-70" />;
}
