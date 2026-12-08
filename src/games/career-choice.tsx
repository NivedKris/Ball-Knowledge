"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { Hud } from "@/components/game/Hud";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { POSITION_NAMES, type StageResult, type Tier } from "@/modes/career";
import { CHOICE_STAGES, benchRisk, choiceSetup, finishChoiceCareer, playStage, potentialStars, stageOffers } from "@/modes/career-choice";
import type { GameProps } from "@/modes/types";
import { Stat, TILE_BG, toResult } from "./career";
import { clubLabel, nationInfo, nationLabel } from "@/data/db";
import { LotReel, useLot } from "@/components/Lot";
import { Roll } from "@/components/Roll";
import { lotDecoys } from "./view";

const TAG: Record<Tier, { label: string; className: string }> = {
  elite: { label: "GIANT", className: "border-gold text-gold" },
  big: { label: "BIG CLUB", className: "border-blue text-blue" },
  mid: { label: "SAFE", className: "border-pitch text-pitch" },
  exotic: { label: "ADVENTURE", className: "border-red text-red" },
};
const RISK = { high: "text-red", some: "text-gold", low: "text-ink-dim" } as const;

/** Choose Your Path: pick your club at every stage. Giants win more, but you might not play. */
export default function CareerChoice({ seed, onFinish, onQuit }: GameProps) {
  const setup = useMemo(() => choiceSetup(seed), [seed]);
  const [stages, setStages] = useState<StageResult[]>(() => [playStage(seed, 0, setup.academy, setup)]);
  const [justPlayed, setJustPlayed] = useState<number | null>(null);
  const stage = stages.length; // index of the stage being decided
  const done = stage >= CHOICE_STAGES.length;
  const offers = useMemo(() => (done ? [] : stageOffers(seed, stage, stages.map((s) => s.club))), [done, seed, stage, stages]);
  const career = useMemo(() => (done ? finishChoiceCareer(seed, setup, stages) : null), [done, seed, setup, stages]);
  const stars = potentialStars(setup.talent);
  // Who you are lands one fact at a time: country, position, potential, academy.
  const [intro, landIntro] = useLot(4, seed, { first: 500, gap: 650 });
  const ready = intro >= 4;
  // Each stage's three offers land one by one.
  const [offerStage, landOffers] = useLot(3, stage, { first: 300, gap: 380, active: ready && !done });
  const offersIn = offerStage >= 3;
  const POS_POOL = useMemo(() => Object.values(POSITION_NAMES).map((n) => n.toUpperCase()), []);

  const pick = (club: string) => {
    if (!offersIn) return;
    sfx.unlock();
    sfx.lock();
    haptics.lock();
    const played = playStage(seed, stage, club, setup);
    if (played.ucl > 0 || played.leagues > 1) {
      sfx.correct();
      crowd("cheer");
    }
    setJustPlayed(stage);
    setStages((s) => [...s, played]);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "STAGE", value: `${Math.min(stage + 1, CHOICE_STAGES.length)}/${CHOICE_STAGES.length}` }} onQuit={onQuit} />

      <div
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-8"
        onPointerDown={() => (!ready ? landIntro() : !offersIn && !done ? landOffers() : undefined)}
      >
        {/* Who you are */}
        <div className="flex flex-wrap items-center gap-3">
          <LotReel
            face={{ label: nationLabel(setup.nation.code), img: nationInfo(setup.nation.code)?.flag ?? null, kind: "flag" }}
            spinning={intro < 1}
            decoys={lotDecoys().nations}
            size={22}
            className="text-sm font-bold"
          />
          <span className={intro < 1 ? "invisible" : ""}>
            <Roll
              value={POSITION_NAMES[setup.position].toUpperCase()}
              rolling={intro < 2}
              pool={POS_POOL}
              onTick={intro === 1 ? sfx.tick : undefined}
              className="font-pixel text-[14px] leading-tight text-pitch lg:text-[20px]"
            />
          </span>
          <span className={`ml-auto flex items-center gap-1 text-xs text-ink-dim ${intro < 2 ? "invisible" : intro === 2 ? "animate-pulse" : "animate-land"}`} aria-label={`Potential ${stars} of 5`}>
            POTENTIAL <span className="text-gold">{"★".repeat(intro < 3 ? 0 : stars)}</span>
            <span className="text-line">{"★".repeat(intro < 3 ? 5 : 5 - stars)}</span>
          </span>
        </div>

        {/* Your path so far */}
        <ol className="grid grid-cols-6 gap-1.5">
          {CHOICE_STAGES.map((def, i) => {
            const s = i === 0 && !ready ? undefined : stages[i];
            return (
              <li key={def.key} className="flex flex-col gap-1">
                <div
                  className={`relative flex aspect-square items-center justify-center border-2 ${
                    s ? `${TILE_BG[i % TILE_BG.length]} border-transparent ${justPlayed === i ? "animate-flash" : ""}` : i === stage ? "border-pitch bg-surface" : "border-dashed border-line"
                  }`}
                >
                  {s ? (
                    <>
                      <span className="lg:hidden">
                        <ClubBadge code={s.club} size={34} />
                      </span>
                      <span className="hidden lg:block">
                        <ClubBadge code={s.club} size={64} />
                      </span>
                    </>
                  ) : (
                    <span className="font-display text-[22px] text-line">?</span>
                  )}
                </div>
                <span className="truncate text-center text-[8px] tracking-[0.08em] text-ink-dim lg:text-[10px]">{def.label}</span>
              </li>
            );
          })}
        </ol>

        {justPlayed !== null && stages[justPlayed] && !done && (
          <p key={justPlayed} className="text-center text-sm animate-rise">
            <span className="font-bold">{clubLabel(stages[justPlayed].club)}</span>
            <span className="text-ink-dim">
              {" "}
              · {stages[justPlayed].apps} apps · {stages[justPlayed].goals} goals
              {stages[justPlayed].leagues > 0 && ` · ${stages[justPlayed].leagues} league${stages[justPlayed].leagues > 1 ? "s" : ""}`}
              {stages[justPlayed].ucl > 0 && ` · ${stages[justPlayed].ucl} UCL`}
            </span>
          </p>
        )}

        {/* Offers */}
        {!ready ? (
          <p className="text-center text-xs tracking-[0.14em] text-ink-dim">{intro < 3 ? "WHO ARE YOU…" : "YOUR ACADEMY…"}</p>
        ) : !done ? (
          <section key={stage} className="flex flex-col gap-2 animate-rise" aria-label="Offers">
            <h2 className="text-center text-xs font-bold tracking-[0.16em] text-ink-dim">
              {CHOICE_STAGES[stage].label} · AGE {CHOICE_STAGES[stage].ageFrom} · PICK YOUR CLUB
            </h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {offers.map((o, i) => {
                const risk = benchRisk(o.tier, setup.talent);
                if (offerStage <= i)
                  return (
                    <div key={o.club} className="flex min-h-[86px] items-center gap-3 border-2 border-line bg-surface p-3 sm:min-h-[190px] sm:flex-col sm:justify-center sm:p-5">
                      <span className="inline-flex size-14 shrink-0 items-center justify-center font-display text-[28px] text-line">?</span>
                      <LotReel face={{ label: "" }} spinning decoys={lotDecoys().clubs} size={18} tick={offerStage === i} className="text-sm" />
                    </div>
                  );
                return (
                  <button
                    key={o.club}
                    type="button"
                    onClick={() => pick(o.club)}
                    className="group flex animate-land items-center gap-3 border-2 border-line bg-surface p-3 text-left transition-colors hover:border-pitch active:translate-y-px sm:flex-col sm:p-5 sm:text-center"
                  >
                    <ClubBadge code={o.club} size={56} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:items-center">
                      <span className="truncate font-bold group-hover:text-pitch">{clubLabel(o.club)}</span>
                      <span className={`w-fit border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${TAG[o.tier].className}`}>{TAG[o.tier].label}</span>
                      <span className={`text-[11px] ${RISK[risk]}`}>Bench risk: {risk}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          career && (
            <>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                <Stat sprite="boot" label="APPS" value={career.apps} show delay={0} />
                <Stat sprite="ball" label="GOALS" value={career.goals} show delay={1} />
                <Stat sprite="trophy" label="LEAGUES" value={career.leagues} show delay={2} />
                <Stat sprite="europa" label="EUROPA" value={career.europa} show delay={3} />
                <Stat sprite="ucl" label="UCL" value={career.ucl} show delay={4} />
                <Stat sprite="worldcup" label="WORLD CUP" value={career.worldCups} show delay={5} gold={career.worldCups > 0} />
                <Stat sprite="goldball" label="BALLON D'OR" value={career.ballonDors} show delay={6} gold={career.ballonDors > 0} />
              </div>
              <Button variant="primary" block className="mt-auto min-h-16 text-lg" onClick={() => onFinish(toResult(career))}>
                FULL TIME ▶
              </Button>
            </>
          )
        )}
      </div>
    </div>
  );
}
