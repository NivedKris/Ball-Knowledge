"use client";

import { useEffect, useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { adjustedRating, positionPenalty } from "@/engine/team";
import { Button } from "@/components/Button";
import { useLot } from "@/components/Lot";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { Hud } from "@/components/game/Hud";
import { Pitch, type PitchSlot } from "@/components/game/Pitch";
import { CountUp } from "@/components/Roll";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { DUEL_REROLLS, DUEL_SLOTS, DUEL_SPINS, duelRating, duelSpin, duelTurn, duelWinner, type DuelTeam } from "@/modes/duel";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";

const FACTS: LotFact[] = ["nation", "club", "pos"];
const STEPS = lotSteps(FACTS);
const NAMES = ["P1", "P2"] as const;
const TONE = ["text-pitch", "text-gold"] as const;
const BORDER = ["border-pitch", "border-gold"] as const;

const posLabel = (p: SamplePlayer) => (p.alt.length ? `${p.pos} · also ${p.alt.join("/")}` : p.pos);

/** 5-a-side Duel: pass the phone. Take turns spinning players into your five. Ratings stay hidden till full time. */
export default function DuelGame({ seed, onFinish, onQuit }: GameProps) {
  const [teams, setTeams] = useState<[DuelTeam, DuelTeam]>(() => [DUEL_SLOTS.map(() => null), DUEL_SLOTS.map(() => null)]);
  const [n, setN] = useState(0); // spins placed
  const [k, setK] = useState(0); // reroll count for this spin
  const [rerolls, setRerolls] = useState<[number, number]>([DUEL_REROLLS, DUEL_REROLLS]);
  const [spun, setSpun] = useState(false);
  const turn = duelTurn(n);
  const done = n >= DUEL_SPINS;

  const used = useMemo(() => new Set(teams.flat().filter(Boolean).map((p) => p!.id)), [teams]);
  // Spin n's player is fixed by the seed (and the reroll count), not by tap timing.
  const current = useMemo(() => (done ? null : duelSpin(seed, n, k, used)), [seed, n, k, done, used]);
  const [stage, land] = useLot(STEPS, `${n}:${k}`, { first: 300, gap: 420, active: spun && !done });
  const landed = spun && stage >= STEPS;

  // Full time: both ratings land, then the verdict.
  const [ft, landFt] = useLot(3, "ft", { first: 600, gap: 1100, active: done });
  const ra = duelRating(teams[0]);
  const rb = duelRating(teams[1]);
  const winner = duelWinner(teams[0], teams[1]);
  useEffect(() => {
    if (ft < 3) return;
    sfx.roar();
    haptics.win();
    crowd(winner === null ? "groan" : "cheer");
  }, [ft, winner]);

  const spin = () => {
    if (spun || done) return;
    sfx.unlock();
    sfx.tap();
    setSpun(true);
  };

  const reroll = () => {
    if (!landed || rerolls[turn] <= 0) return;
    sfx.tap();
    setRerolls((r) => (turn === 0 ? [r[0] - 1, r[1]] : [r[0], r[1] - 1]));
    setK((x) => x + 1);
  };

  const place = (side: 0 | 1, i: number) => {
    if (!landed || !current || side !== turn || teams[side][i]) return;
    sfx.lock();
    haptics.lock();
    setTeams((t) => {
      const next: [DuelTeam, DuelTeam] = [[...t[0]], [...t[1]]];
      next[side][i] = current;
      return next;
    });
    setN((x) => x + 1);
    setK(0);
    setSpun(false);
  };

  const finish = () => {
    const cellsOf = (team: DuelTeam): Cell[] =>
      team.map((p, i) => {
        if (!p) return "k";
        const pen = positionPenalty(p.pos, p.alt, DUEL_SLOTS[i].pos);
        return pen === 0 ? "g" : pen > -5 ? "y" : "r";
      });
    const result: RunResult = {
      score: winner === 1 ? rb : ra,
      suffix: " OVR",
      win: winner !== null,
      headline: winner === null ? "DRAW" : `${NAMES[winner]} WINS`,
      subline: `${NAMES[0]} ${ra} · ${NAMES[1]} ${rb}`,
      cells: [...cellsOf(teams[0]), ...cellsOf(teams[1])],
      recap: DUEL_SLOTS.map((slot, i) => {
        const a = teams[0][i];
        const b = teams[1][i];
        return {
          left: slot.label,
          mid: `${a ? playerView(a.id).short : "—"} v ${b ? playerView(b.id).short : "—"}`,
          right: `${a ? adjustedRating(a, slot.pos) : 0}–${b ? adjustedRating(b, slot.pos) : 0}`,
          good: !!a && !!b && adjustedRating(a, slot.pos) > adjustedRating(b, slot.pos),
        };
      }),
    };
    onFinish(result);
  };

  const pitchFor = (side: 0 | 1): PitchSlot[] =>
    DUEL_SLOTS.map((slot, i) => {
      const p = teams[side][i] ?? undefined;
      if (!p) return { slot };
      if (ft < side + 1) return { slot, player: p };
      const pen = positionPenalty(p.pos, p.alt, slot.pos);
      return { slot, player: p, value: adjustedRating(p, slot.pos), tone: pen === 0 ? "good" : pen <= -8 ? "bad" : "gold" };
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: done ? "FULL TIME" : `${NAMES[turn]} TO SPIN`, value: done ? "" : `${Math.floor(n / 2) + 1}/5`, tone: done ? undefined : turn === 0 ? "pitch" : "gold" }}
        right={{ label: "RATINGS", value: done && ft >= 2 ? `${ra}–${rb}` : "??" }}
        onQuit={onQuit}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8">
        {/* Both teams */}
        <div className="grid grid-cols-2 gap-2 lg:gap-4">
          {([0, 1] as const).map((side) => {
            const active = !done && side === turn;
            return (
              <div key={side} className={`flex flex-col gap-1.5 transition-opacity ${done || active ? "" : "opacity-50"}`}>
                <div className="flex items-baseline justify-between">
                  <span className={`font-pixel text-[13px] lg:text-[16px] ${TONE[side]}`}>{NAMES[side]}</span>
                  <span className="text-[10px] tracking-[0.12em] text-ink-dim">
                    {done ? (
                      ft >= side + 1 ? (
                        <span className={`font-display text-[22px] leading-none ${winner === side && ft >= 3 ? "text-gold" : "text-ink"}`}>
                          <CountUp to={side === 0 ? ra : rb} duration={700} onTick={sfx.count} />
                        </span>
                      ) : (
                        "??"
                      )
                    ) : (
                      `↻ ${rerolls[side]}`
                    )}
                  </span>
                </div>
                <div className={`border-2 ${active ? BORDER[side] : "border-transparent"}`}>
                  <Pitch
                    slots={pitchFor(side)}
                    onSlot={active && landed ? (i) => place(side, i) : undefined}
                    highlight={(i) => active && landed && !teams[side][i] && !!current && (current.pos === DUEL_SLOTS[i].pos || current.alt.includes(DUEL_SLOTS[i].pos))}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* The spin */}
        <div className="flex flex-col gap-3">
          {!done && current && (
            <>
              <p className={`text-center text-xs font-bold tracking-[0.14em] ${TONE[turn]}`}>
                {!spun ? `PASS TO ${NAMES[turn]}` : landed ? "TAP A SLOT IN YOUR FIVE" : "SPINNING…"}
              </p>
              <div
                className={`min-h-[112px] border-2 bg-surface p-3 ${landed ? BORDER[turn] : "border-line"}`}
                onPointerDown={() => spun && !landed && land()}
              >
                {spun ? (
                  <LotCard key={`${n}:${k}`} view={playerView(current.id)} pos={posLabel(current)} facts={FACTS} stage={stage} ring={turn === 0 ? "pitch" : "gold"} />
                ) : (
                  <div className="flex h-full min-h-[84px] items-center justify-center font-display text-[40px] text-line">?</div>
                )}
              </div>
              {!spun ? (
                <Button variant={turn === 0 ? "primary" : "gold"} block className="min-h-14 text-base" onClick={spin}>
                  {NAMES[turn]}: SPIN ▶
                </Button>
              ) : (
                <Button variant="ghost" block className="min-h-12" disabled={!landed || rerolls[turn] <= 0} onClick={reroll}>
                  REROLL ({rerolls[turn]} LEFT)
                </Button>
              )}
            </>
          )}

          {done && (
            <div className="flex flex-col items-center gap-4 border-2 border-line bg-surface p-5 text-center" onPointerDown={() => ft < 3 && landFt()}>
              <span className="text-xs tracking-[0.14em] text-ink-dim">FULL TIME</span>
              {ft >= 3 ? (
                <span className={`font-pixel text-[22px] leading-tight animate-land lg:text-[30px] ${winner === null ? "text-ink" : TONE[winner]}`}>
                  {winner === null ? "DRAW!" : `${NAMES[winner]} WINS`}
                </span>
              ) : (
                <span className="font-pixel text-[18px] text-ink-dim animate-pulse">RATING THE TEAMS…</span>
              )}
              {ft >= 3 && (
                <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                  RESULT ▶
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
