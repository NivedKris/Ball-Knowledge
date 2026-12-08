"use client";

import { useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { Hud } from "@/components/game/Hud";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { rankPoints, rankSetup, trueRanks } from "@/modes/builder";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";

const FACTS: LotFact[] = ["nation", "club", "pos"];

/** Blind Rank: ten players, one at a time. Lock each into a rank 1–10. No changes. */
export default function BlindRank({ seed, onFinish, onQuit }: GameProps) {
  const players = useMemo(() => rankSetup(seed), [seed]);
  const truth = useMemo(() => trueRanks(players), [players]);
  const [ranks, setRanks] = useState<(SamplePlayer | null)[]>(() => Array(10).fill(null));
  const step = ranks.filter(Boolean).length;
  const current = players[step];
  const done = step >= 10;
  const points = ranks.reduce((s, p, i) => s + (p ? rankPoints(i + 1, truth.get(p.id)!) : 0), 0);

  const [arrival, land] = useLot(lotSteps(FACTS), step, { first: 300, gap: 380, active: !done });
  const arrived = arrival >= lotSteps(FACTS);

  const place = (i: number) => {
    if (!current || ranks[i] || !arrived) return;
    sfx.unlock();
    sfx.lock();
    haptics.lock();
    const next = ranks.map((p, j) => (j === i ? current : p));
    setRanks(next);
    if (next.every(Boolean)) {
      const total = next.reduce((s, p, j) => s + rankPoints(j + 1, truth.get(p!.id)!), 0);
      window.setTimeout(() => {
        sfx.roar();
        crowd(total >= 70 ? "cheer" : "groan");
      }, 400);
    }
  };

  const finish = () => {
    const cells: Cell[] = ranks.map((p, i) => {
      const d = Math.abs(i + 1 - truth.get(p!.id)!);
      return d === 0 ? "g" : d <= 2 ? "y" : "r";
    });
    const result: RunResult = {
      score: points,
      suffix: "/100",
      win: points >= 70,
      headline: points >= 90 ? "SCOUT" : points >= 70 ? "GOOD EYE" : points >= 50 ? "DECENT" : "HMM",
      subline: "Ranked against BK ratings",
      cells,
      recap: ranks.map((p, i) => ({ left: `#${i + 1}`, mid: playerView(p!.id).short, right: `#${truth.get(p!.id)}`, good: truth.get(p!.id) === i + 1 })),
      tierRatio: points / 70,
    };
    onFinish(result);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "PLAYER", value: `${Math.min(step + 1, 10)}/10` }} right={done ? { label: "POINTS", value: points, tone: "gold" } : undefined} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:pt-8">
        <div className="flex flex-col gap-3 lg:order-2">
          {!done && current ? (
            <div key={current.id} className={`border-2 bg-surface p-3 ${arrived ? "border-pitch" : "border-line"}`} onPointerDown={() => !arrived && land()}>
              <LotCard view={playerView(current.id)} pos={`${current.pos} · ${current.era}`} facts={FACTS} stage={arrival} />
            </div>
          ) : (
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
              FULL TIME ▶
            </Button>
          )}
          {!done && <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">BEST AT THE TOP. TAP A FREE RANK.</p>}
        </div>

        <ol className="flex flex-col gap-1.5 lg:order-1">
          {ranks.map((p, i) => {
            const t = p ? truth.get(p.id)! : 0;
            const d = p ? Math.abs(i + 1 - t) : 0;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!!p || done}
                  onClick={() => place(i)}
                  className={`flex min-h-12 w-full items-center gap-3 border-2 px-3 text-left transition-colors disabled:cursor-default ${
                    p ? "border-line bg-surface" : "border-dashed border-pitch/60 hover:border-pitch hover:bg-surface"
                  }`}
                >
                  <span className="w-8 font-display text-[26px] leading-none text-gold tabular">{i + 1}</span>
                  {p ? (
                    <>
                      <EntityImage view={playerView(p.id)} size={32} />
                      <span className="line-clamp-2 min-w-0 flex-1 leading-tight font-bold">{playerView(p.id).short}</span>
                      {done && (
                        <span className={`font-display text-[20px] leading-none ${d === 0 ? "text-pitch" : d <= 2 ? "text-gold" : "text-red"}`}>
                          {d === 0 ? "✓" : `was #${t}`}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-ink-dim">{current ? "tap to rank here" : ""}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
