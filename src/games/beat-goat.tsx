"use client";

import { useMemo, useState } from "react";
import type { Attrs } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { useLot } from "@/components/Lot";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { Hud } from "@/components/game/Hud";
import { CountUp } from "@/components/Roll";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { ATTRS, attrTotal, goatSetup } from "@/modes/builder";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";

const FACTS: LotFact[] = ["nation", "club"];

/** Beat the GOAT: take exactly one stat from each of six players. Their numbers stay hidden until you take one. */
export default function BeatGoat({ seed, onFinish, onQuit }: GameProps) {
  const { goat, donors } = useMemo(() => goatSetup(seed), [seed]);
  const [taken, setTaken] = useState<Partial<Record<keyof Attrs, { value: number; from: string }>>>({});
  const step = Object.keys(taken).length;
  const donor = donors[step];
  const target = attrTotal(goat.attrs);
  const built = Object.values(taken).reduce((s, t) => s + (t?.value ?? 0), 0);
  const done = step >= 6;
  const gv = playerView(goat.id);
  // The GOAT lands (country, club, him), then his six stats one by one; then each donor lands.
  const GOAT_STEPS = lotSteps(FACTS);
  const [goatStage, landGoat] = useLot(GOAT_STEPS + 6, seed, { first: 450, gap: 420 });
  const goatReady = goatStage >= GOAT_STEPS + 6;
  const [donorStage, landDonor] = useLot(lotSteps(FACTS), step, { first: 300, gap: 380, active: goatReady && !done });
  const donorIn = donorStage >= lotSteps(FACTS);

  const take = (key: keyof Attrs) => {
    if (!donor || taken[key] || !donorIn) return;
    sfx.unlock();
    const value = donor.attrs[key];
    if (value >= 85) {
      sfx.correct();
      haptics.success();
    } else if (value < 60) {
      sfx.wrong();
      haptics.error();
    } else sfx.lock();
    const next = { ...taken, [key]: { value, from: donor.id } };
    setTaken(next);
    if (Object.keys(next).length === 6) {
      const total = Object.values(next).reduce((s, t) => s + (t?.value ?? 0), 0);
      window.setTimeout(() => {
        if (total > target) {
          sfx.roar();
          crowd("cheer");
        } else crowd("groan");
      }, 500);
    }
  };

  const finish = () => {
    const win = built > target;
    const cells: Cell[] = ATTRS.map(({ key }) => ((taken[key]?.value ?? 0) >= goat.attrs[key] ? "g" : "r"));
    const result: RunResult = {
      score: built,
      suffix: `/${target}`,
      win,
      headline: win ? (built - target >= 30 ? "NEW GOAT" : "BEAT HIM") : built >= target - 15 ? "SO CLOSE" : "NOT TODAY",
      subline: `vs ${goat.name}'s total stats`,
      cells,
      recap: ATTRS.map(({ key, label }) => ({
        left: label,
        mid: taken[key] ? playerView(taken[key]!.from).short : "",
        right: `${taken[key]?.value ?? 0} vs ${goat.attrs[key]}`,
        good: (taken[key]?.value ?? 0) >= goat.attrs[key],
      })),
      tierRatio: built / target,
    };
    onFinish(result);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "YOURS", value: <CountUp key={built} to={built} duration={400} />, tone: built > target ? "gold" : undefined }}
        right={{ label: "TO BEAT", value: goatReady ? target : "??", tone: "red" }}
        onQuit={onQuit}
      />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-8">
        {/* The GOAT */}
        <div className="flex flex-col gap-2 border-2 border-red bg-surface p-3" onPointerDown={() => !goatReady && landGoat()}>
          <span className="text-[11px] tracking-[0.16em] text-red">BEAT THE GOAT</span>
          <LotCard view={gv} facts={FACTS} stage={goatStage} size={64} ring="red" />
        </div>

        {/* Stat board: theirs vs yours */}
        <div className="grid grid-cols-6 gap-1.5">
          {ATTRS.map(({ key, label }, i) => {
            const t = taken[key];
            const shown = goatStage > GOAT_STEPS + i;
            const beat = t && t.value >= goat.attrs[key];
            return (
              <div key={key} className="flex flex-col items-center gap-1">
                <span className="text-[10px] tracking-[0.12em] text-ink-dim">{label}</span>
                <span key={shown ? "v" : "q"} className={`font-display text-[20px] leading-none tabular ${shown ? "text-red animate-land" : "text-line"}`}>
                  {shown ? goat.attrs[key] : "–"}
                </span>
                <span
                  className={`flex h-12 w-full items-center justify-center border-2 font-display text-[28px] leading-none tabular ${
                    t ? (beat ? "animate-flash border-pitch bg-pitch text-on-accent" : "animate-flash border-red text-red") : "border-dashed border-line text-line"
                  }`}
                >
                  {t ? t.value : "?"}
                </span>
              </div>
            );
          })}
        </div>

        {/* Current donor */}
        {!goatReady ? (
          <p className="text-center text-xs tracking-[0.14em] text-ink-dim">THE GOAT IS WARMING UP…</p>
        ) : !done && donor ? (
          <section key={donor.id} className="flex flex-col gap-3 animate-rise" aria-label="Take one stat">
            <div className={`flex flex-col gap-2 border-2 bg-surface p-3 ${donorIn ? "border-pitch" : "border-line"}`} onPointerDown={() => !donorIn && landDonor()}>
              <span className="text-[11px] tracking-[0.14em] text-ink-dim">PLAYER {step + 1} OF 6</span>
              <LotCard view={playerView(donor.id)} facts={FACTS} stage={donorStage} />
            </div>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">TAKE HIS BEST STAT. YOU WON&apos;T SEE IT FIRST.</p>
            <div className="grid grid-cols-3 gap-2">
              {ATTRS.map(({ key, label }) => (
                <Button key={key} variant={taken[key] ? "ghost" : "secondary"} disabled={!!taken[key] || !donorIn} className="min-h-14 text-base" onClick={() => take(key)}>
                  {label}
                </Button>
              ))}
            </div>
          </section>
        ) : (
          <Button variant="primary" block className="mt-auto min-h-16 text-lg" onClick={finish}>
            FULL TIME ▶
          </Button>
        )}
      </div>
    </div>
  );
}
