"use client";

/* eslint-disable @next/next/no-img-element -- local flag PNGs */
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { useLot } from "@/components/Lot";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { Hud } from "@/components/game/Hud";
import { Sprite } from "@/components/Pixel";
import { CountUp } from "@/components/Roll";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { POSITION_NAMES } from "@/modes/career";
import { duels, legendCareer, legendFor } from "@/modes/career-legend";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { TILE_BG } from "./career";
import { playerView } from "./view";
import { nationInfo, nationLabel } from "@/data/db";
import { img } from "@/lib/img";

/** Career vs a Legend: tap to reveal each head-to-head. Win the most categories. */
const LEGEND_FACTS: LotFact[] = ["nation", "club"];

export default function CareerLegend({ seed, onFinish, onQuit }: GameProps) {
  const legend = useMemo(() => legendFor(seed), [seed]);
  const career = useMemo(() => legendCareer(seed), [seed]);
  const rows = useMemo(() => duels(career, legend), [career, legend]);
  const [shown, setShown] = useState(0); // 0 = before the roll; 1 = career shown; then one row per tap
  const lv = playerView(legend.id);
  const revealedRows = Math.max(0, shown - 1);
  const mine = rows.slice(0, revealedRows).filter((r) => r.mine > r.theirs).length;
  const theirs = rows.slice(0, revealedRows).filter((r) => r.theirs > r.mine).length;
  const done = revealedRows >= rows.length;
  // The legend lands first; when you roll, your four clubs land one by one.
  const [legendStage, landLegend] = useLot(lotSteps(LEGEND_FACTS), seed, { first: 400, gap: 420 });
  const [clubStage, landClubs] = useLot(career.stages.length, "career", { first: 250, gap: 420, active: shown > 0 });
  const busy = legendStage < lotSteps(LEGEND_FACTS) || (shown > 0 && clubStage < career.stages.length);

  const next = () => {
    if (busy) {
      landLegend();
      if (shown > 0) landClubs();
      return;
    }
    sfx.unlock();
    const n = shown + 1;
    setShown(n);
    const row = rows[n - 2];
    if (!row) {
      sfx.lock();
      haptics.lock();
      return;
    }
    if (row.mine > row.theirs) {
      sfx.correct();
      haptics.success();
    } else if (row.mine < row.theirs) sfx.wrong();
    else sfx.lock();
    if (n - 1 === rows.length) {
      const w = rows.filter((r) => r.mine > r.theirs).length;
      const l = rows.filter((r) => r.theirs > r.mine).length;
      if (w > l) {
        sfx.roar();
        crowd("cheer");
      } else if (l > w) crowd("groan");
    }
  };

  // Space / Enter: next reveal, then full time.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      document.querySelector<HTMLButtonElement>("[data-next]")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const finish = () => {
    const w = rows.filter((r) => r.mine > r.theirs).length;
    const l = rows.filter((r) => r.theirs > r.mine).length;
    const cells: Cell[] = rows.map((r) => (r.mine > r.theirs ? "g" : r.mine < r.theirs ? "r" : "y"));
    const result: RunResult = {
      score: w,
      suffix: `–${l}`,
      win: w > l,
      headline: w > l ? "YOU WIN" : w === l ? "DRAW" : "LEGEND WINS",
      subline: `vs ${legend.name}`,
      cells,
      recap: rows.map((r) => ({ left: r.mine > r.theirs ? "✓" : r.mine < r.theirs ? "✗" : "=", mid: r.label, right: `${r.mine} – ${r.theirs}`, good: r.mine > r.theirs })),
      tierRatio: w / 4,
    };
    onFinish(result);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "YOU", value: mine, tone: "pitch" }} right={{ label: lv.short, value: theirs, tone: "red" }} onQuit={onQuit} />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-8">
        {/* Face-off */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="flex size-[84px] items-center justify-center rounded-full border-[3px] border-pitch bg-surface font-pixel text-[16px] text-pitch">YOU</span>
            <span className="flex items-center gap-1.5 text-xs text-ink-dim">
              {shown > 0 && nationInfo(career.nation)?.flag && <img src={img(nationInfo(career.nation)!.flag, 21)!} alt={nationLabel(career.nation)} width={21} height={14} />}
              {shown > 0 ? POSITION_NAMES[career.position] : "Your career"}
            </span>
          </div>
          <span className="font-display text-[34px] text-gold">VS</span>
          <div className="flex flex-col items-center gap-2 text-center">
            <LotCard view={lv} facts={LEGEND_FACTS} stage={legendStage} size={84} ring="red" className="flex-col! gap-2! text-center [&>div]:items-center" />
          </div>
        </div>

        {/* Your rolled career */}
        {shown > 0 && (
          <ol className="grid grid-cols-4 gap-1.5 animate-rise">
            {career.stages.map((s, i) => (
              <li
                key={s.key}
                className={`flex aspect-[4/3] flex-col items-center justify-center gap-1 ${clubStage > i ? `${TILE_BG[i % TILE_BG.length]} animate-land` : "border-2 border-line bg-surface"}`}
              >
                {clubStage > i ? <ClubBadge code={s.club} size={34} /> : <span className="font-display text-[22px] text-ink-dim">?</span>}
                <span className={`text-[8px] font-bold tracking-[0.08em] ${clubStage > i ? "text-on-accent" : "text-ink-dim"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        {/* Head to head */}
        <ol className="flex flex-col gap-1.5">
          {rows.map((r, i) => {
            const open = i < revealedRows;
            const win = r.mine > r.theirs;
            const lose = r.mine < r.theirs;
            return (
              <li key={r.key} className={`grid min-h-12 grid-cols-[1fr_auto_1fr] items-center gap-3 border-2 px-3 ${open ? "border-line bg-surface animate-rise" : "border-dashed border-line/50"}`}>
                <span className={`font-display text-[30px] leading-none tabular ${open ? (win ? "text-pitch" : "text-ink-dim") : "text-line"}`}>
                  {open ? <CountUp to={r.mine} duration={500} /> : "?"}
                </span>
                <span className="flex items-center gap-2 text-[10px] tracking-[0.12em] text-ink-dim">
                  <Sprite name={r.sprite} scale={1.25} />
                  {r.label}
                </span>
                <span className={`text-right font-display text-[30px] leading-none tabular ${open ? (lose ? "text-red" : "text-ink-dim") : "text-line"}`}>
                  {open ? r.theirs : "?"}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-auto">
          {done ? (
            <Button variant="primary" block data-next className="min-h-16 text-lg" onClick={finish}>
              FULL TIME ▶
            </Button>
          ) : (
            <Button variant="gold" block data-next className="min-h-16 text-lg" onClick={next}>
              {shown === 0 ? "ROLL MY CAREER ▶" : `${rows[revealedRows].label} ▶`}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
