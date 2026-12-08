"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EntityImage, NationClub } from "@/components/EntityImage";
import { Hud } from "@/components/game/Hud";
import { CountUp, Roll } from "@/components/Roll";
import { useLot } from "@/components/Lot";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { sfx } from "@/lib/sfx";
import { hlRound, hlWinner, type HLRound } from "@/modes/higher-lower";
import type { Cell, GameProps, RecapRow, RunResult } from "@/modes/types";
import { lotDecoys, playerView } from "./view";
import { shootout } from "@/modes/duel";

const DUEL_NAMES = ["P1", "P2"] as const;

/** A shootout tally: ✓ / ✗ for each of one side's rounds. */
function ShotDots({ results, side }: { results: boolean[]; side: 0 | 1 }) {
  const mine = results.filter((_, i) => i % 2 === side).slice(-5);
  return (
    <span className="inline-flex gap-1 text-[18px]">
      {mine.length === 0 ? "–" : mine.map((ok, i) => <span key={i} className={ok ? "text-pitch" : "text-red"}>{ok ? "●" : "✕"}</span>)}
    </span>
  );
}

function headline(streak: number) {
  if (streak >= 20) return "BALL GOD";
  if (streak >= 12) return "WORLD CLASS";
  if (streak >= 7) return "DECENT";
  if (streak >= 3) return "NOT BAD";
  return "PUB LEAGUE";
}

/** Higher or Lower: tap the player with more. One miss ends the run. */
export default function HigherLower({ seed, modeId, onFinish, onQuit }: GameProps) {
  const duel = modeId === "hl-duel";
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [history, setHistory] = useState<{ round: HLRound; correct: boolean }[]>([]);
  const round = useMemo(() => hlRound(seed, n), [seed, n]);
  const winner = hlWinner(round);
  const streak = history.filter((h) => h.correct).length;
  const turn = (n % 2) as 0 | 1;
  const shot = shootout(history.map((h) => h.correct));
  // Each round, the two players land one after the other.
  const [landed, landAll] = useLot(2, n, { first: 300, gap: 480 });
  const ready = landed >= 2;
  const names = lotDecoys().names;

  const finish = useCallback(
    (all: { round: HLRound; correct: boolean }[]) => {
      const s = all.filter((h) => h.correct).length;
      const cells: Cell[] = all.map((h) => (h.correct ? "g" : "r"));
      const recap: RecapRow[] = all.slice(-10).map((h) => {
        const w = hlWinner(h.round);
        const p = w === "a" ? h.round.a : h.round.b;
        return { left: h.correct ? "✓" : "✗", mid: `${playerView(p.id).short}: ${h.round.stat.value(p)} ${h.round.stat.unit}`, right: "", good: h.correct };
      });
      const result: RunResult = {
        score: s,
        suffix: " IN A ROW",
        win: s >= 7,
        headline: headline(s),
        subline: s === 0 ? "First one's always the hardest" : `${s} right before the slip`,
        cells,
        recap,
        tierRatio: s / 10,
      };
      onFinish(result);
    },
    [onFinish],
  );

  const finishDuel = useCallback(
    (all: { round: HLRound; correct: boolean }[]) => {
      const r = shootout(all.map((h) => h.correct));
      const result: RunResult = {
        score: r.winner === null ? r.scores[0] : r.scores[r.winner],
        suffix: " RIGHT",
        win: r.winner !== null,
        headline: r.winner === null ? "DRAW" : `${DUEL_NAMES[r.winner]} WINS`,
        subline: `Shootout: ${DUEL_NAMES[0]} ${r.scores[0]} · ${DUEL_NAMES[1]} ${r.scores[1]}`,
        cells: all.map((h) => (h.correct ? "g" : "r")),
        recap: all.slice(-12).map((h, i, arr) => {
          const w = hlWinner(h.round);
          const p = w === "a" ? h.round.a : h.round.b;
          const idx = all.length - arr.length + i;
          return { left: DUEL_NAMES[idx % 2], mid: `${playerView(p.id).short}: ${h.round.stat.value(p)} ${h.round.stat.unit}`, right: h.correct ? "✓" : "✗", good: h.correct };
        }),
      };
      onFinish(result);
    },
    [onFinish],
  );

  const choose = useCallback(
    (side: "a" | "b") => {
      if (picked || !ready) return;
      sfx.unlock();
      setPicked(side);
      const correct = side === winner;
      const next = [...history, { round, correct }];
      setHistory(next);
      if (duel) {
        if (correct) {
          sfx.correct();
          haptics.success();
        } else {
          sfx.wrong();
          haptics.error();
        }
        const r = shootout(next.map((h) => h.correct));
        if (r.over) {
          window.setTimeout(() => {
            sfx.roar();
            crowd(r.winner === null ? "groan" : "cheer");
          }, 500);
          window.setTimeout(() => finishDuel(next), reduced ? 1000 : 2200);
        } else
          window.setTimeout(
            () => {
              setPicked(null);
              setN((x) => x + 1);
            },
            reduced ? 600 : 1500,
          );
        return;
      }
      if (correct) {
        sfx.correct();
        haptics.success();
        if ((streak + 1) % 5 === 0) {
          sfx.roar();
          crowd("cheer");
        }
        window.setTimeout(
          () => {
            setPicked(null);
            setN((x) => x + 1);
          },
          reduced ? 500 : 1300,
        );
      } else {
        sfx.wrong();
        haptics.error();
        crowd("groan");
        window.setTimeout(() => finish(next), reduced ? 900 : 1900);
      }
    },
    [duel, finish, finishDuel, history, picked, ready, reduced, round, streak, winner],
  );

  // Keyboard: ← / → or 1 / 2.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "1") choose("a");
      else if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "2") choose("b");
      else if (e.key === "Escape") onQuit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, onQuit]);

  return (
    <div className="flex flex-1 flex-col">
      {duel ? (
        <Hud
          left={{ label: DUEL_NAMES[0], value: <ShotDots results={history.map((h) => h.correct)} side={0} />, tone: "pitch" }}
          right={{ label: DUEL_NAMES[1], value: <ShotDots results={history.map((h) => h.correct)} side={1} />, tone: "gold" }}
          onQuit={onQuit}
        />
      ) : (
        <Hud left={{ label: "STREAK", value: streak, tone: streak >= 5 ? "gold" : undefined }} right={{ label: "ROUND", value: n + 1 }} onQuit={onQuit} />
      )}

      <div
        key={n}
        className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] animate-rise lg:pt-10"
        onPointerDown={() => !ready && landAll()}
      >
        {duel && (
          <p className={`text-center text-xs font-bold tracking-[0.16em] ${turn === 0 ? "text-pitch" : "text-gold"}`}>
            {DUEL_NAMES[turn]}&apos;S TURN{turn === 1 && history.length > 0 && !history[history.length - 1].correct ? " · SCORE TO STAY ALIVE" : turn === 1 && history.length > 0 ? " · MATCH IT" : ""}
          </p>
        )}
        <h2 className="text-center font-pixel text-[15px] leading-relaxed text-pitch lg:text-[22px]">{round.stat.question}</h2>

        <div className="relative grid flex-1 gap-3 lg:grid-cols-2 lg:gap-6">
          {(["a", "b"] as const).map((side) => {
            const p = side === "a" ? round.a : round.b;
            const v = playerView(p.id);
            const value = round.stat.value(p);
            const isWinner = side === winner;
            const state = !picked ? "idle" : isWinner ? "win" : picked === side ? "lose" : "dim";
            const here = landed > (side === "a" ? 0 : 1);
            return (
              <button
                key={side}
                type="button"
                onClick={() => choose(side)}
                disabled={!!picked}
                aria-label={`${v.name}${picked ? `: ${value} ${round.stat.unit}` : ""}`}
                className={`flex items-center gap-4 border-2 bg-surface p-4 text-left transition-[border-color,transform,opacity] duration-150 active:translate-y-px disabled:cursor-default lg:flex-col lg:justify-center lg:gap-5 lg:p-8 lg:text-center ${
                  state === "idle"
                    ? "border-line hover:border-pitch"
                    : state === "win"
                      ? "border-pitch"
                      : state === "lose"
                        ? "animate-shake border-red"
                        : "border-line opacity-60"
                }`}
              >
                <span key={here ? "in" : "q"} className={`lg:hidden ${here ? "animate-land" : ""}`}>
                  {here ? (
                    <EntityImage view={v} size={88} ring={state === "win" ? "pitch" : state === "lose" ? "red" : "line"} />
                  ) : (
                    <span className="flex size-[88px] items-center justify-center rounded-full border-2 border-line font-display text-[36px] text-ink-dim">?</span>
                  )}
                </span>
                <span key={here ? "in-lg" : "q-lg"} className={`hidden lg:block ${here ? "animate-land" : ""}`}>
                  {here ? (
                    <EntityImage view={v} size={160} ring={state === "win" ? "pitch" : state === "lose" ? "red" : "line"} />
                  ) : (
                    <span className="flex size-[160px] items-center justify-center rounded-full border-[3px] border-line font-display text-[64px] text-ink-dim">?</span>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 lg:flex-none lg:items-center">
                  <Roll
                    value={v.short}
                    rolling={!here}
                    pool={names}
                    onTick={landed === (side === "a" ? 0 : 1) ? sfx.tick : undefined}
                    className={`line-clamp-2 text-lg leading-tight font-bold tracking-[0.02em] lg:text-2xl ${here ? "text-ink" : "text-ink-dim"}`}
                  />
                  <NationClub view={v} size={16} className={`text-xs text-ink-dim lg:justify-center lg:text-sm ${here ? "animate-rise" : "invisible"}`} />
                  <span className="mt-1 font-display text-[44px] leading-none tabular lg:text-[64px]">
                    {picked ? (
                      <span className={isWinner ? "text-pitch" : "text-ink-dim"}>
                        <CountUp to={value} duration={700} onTick={sfx.count} />
                        <span className="ml-2 text-[16px] tracking-[0.1em] lg:text-[20px]">{round.stat.unit}</span>
                      </span>
                    ) : (
                      <span className="text-line">?</span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 flex size-12 -translate-1/2 items-center justify-center border-2 border-gold bg-bg font-display text-[24px] leading-none text-gold"
          >
            VS
          </span>
        </div>

        <p className="text-center text-xs tracking-[0.14em] text-ink-dim">
          {picked ? (picked === winner ? "✓ CORRECT" : "✗ WRONG") : duel && shot.over ? "" : "TAP THE ONE WITH MORE"}
        </p>
      </div>
    </div>
  );
}
