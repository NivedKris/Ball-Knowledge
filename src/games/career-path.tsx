"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { Button } from "@/components/Button";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { CAREER_GUESSES, careerPoints, careerTarget } from "@/modes/career-path";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";
import { clubLabel } from "@/data/db";

/** Career Path: clubs reveal one at a time; every wrong guess (or skip) reveals the next. */
export default function CareerPath({ seed, onFinish, onQuit }: GameProps) {
  const target = useMemo(() => careerTarget(seed), [seed]);
  useEffect(() => meme.preloadPlayer(target.name), [target.name]);
  const stints = target.career;
  const [wrong, setWrong] = useState<SamplePlayer[]>([]);
  const [skips, setSkips] = useState(0);
  const [over, setOver] = useState<null | "won" | "lost">(null);
  const misses = wrong.length + skips;
  const shown = over ? stints.length : Math.min(stints.length, 1 + misses);
  const exclude = useMemo(() => new Set(wrong.map((w) => w.id)), [wrong]);

  const miss = useCallback(() => {
    if (misses + 1 >= CAREER_GUESSES) {
      sfx.bust();
      haptics.error();
      crowd("groan");
      setOver("lost");
    } else {
      sfx.wrong();
      haptics.tap();
    }
  }, [misses]);

  const guess = useCallback(
    (p: SamplePlayer) => {
      if (over) return;
      if (p.id === target.id) {
        if (!meme.player(target.name)) sfx.win();
        sfx.roar();
        haptics.win();
        crowd("cheer");
        setOver("won");
        return;
      }
      setWrong((w) => [...w, p]);
      miss();
    },
    [miss, over, target.id, target.name],
  );

  const finish = () => {
    const solved = over === "won";
    const points = careerPoints(misses, solved);
    const cells: Cell[] = [...Array.from({ length: misses }, () => "r" as Cell), ...(solved ? (["g"] as Cell[]) : [])];
    const result: RunResult = {
      score: points,
      suffix: `/${CAREER_GUESSES}`,
      win: solved,
      headline: !solved ? "NOT TODAY" : points >= 5 ? "WORLD CLASS" : points >= 3 ? "DECENT" : "SCRAPED IT",
      subline: `It was ${target.name}`,
      cells,
      recap: stints.map((s) => ({ left: `${s.from}`, mid: `${clubLabel(s.club)}${s.loan ? " (loan)" : ""}`, right: s.to ? `${s.to}` : "now" })),
      tierRatio: points / 5,
    };
    onFinish(result);
  };

  const tv = playerView(target.id);

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "POINTS", value: over === "lost" ? 0 : CAREER_GUESSES - misses, tone: "gold" }} right={{ label: "CLUBS", value: `${shown}/${stints.length}` }} onQuit={onQuit} />

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-4 lg:pt-8">
        <div className={`flex items-center gap-4 border-2 bg-surface p-3 ${over === "won" ? "border-pitch" : over === "lost" ? "border-red" : "border-line"}`}>
          {over ? (
            <EntityImage view={tv} size={64} ring={over === "won" ? "pitch" : "red"} />
          ) : (
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full border-[3px] border-line bg-bg font-display text-[34px] text-ink-dim">?</span>
          )}
          <span className="flex flex-col gap-1">
            <span className="text-[11px] tracking-[0.16em] text-ink-dim">{over ? (over === "won" ? "GOT HIM" : "IT WAS") : "WHOSE CAREER?"}</span>
            <span className="text-lg font-bold tracking-[0.04em]">{over ? tv.short : `${target.pos === "GK" ? "Goalkeeper" : "Outfield"} · born ${target.born}`}</span>
          </span>
        </div>

        <ol className="flex flex-col gap-1.5" aria-label="Career">
          {stints.map((s, i) => {
            const open = i < shown;
            return (
              <li
                key={`${s.club}-${i}`}
                className={`flex min-h-14 items-center gap-3 border-2 px-3 ${open ? "border-line bg-surface animate-rise" : "border-dashed border-line/60"}`}
              >
                <span className="w-[86px] shrink-0 font-display text-[22px] leading-none text-ink-dim tabular">
                  {open ? `${s.from}–${s.to ? String(s.to).slice(2) : "  "}` : "····"}
                </span>
                {open ? (
                  <>
                    <ClubBadge code={s.club} size={34} />
                    <span className="min-w-0 flex-1 truncate font-bold">{clubLabel(s.club)}</span>
                    {s.loan && <span className="border border-gold px-1.5 py-0.5 text-[10px] tracking-[0.12em] text-gold">LOAN</span>}
                  </>
                ) : (
                  <span className="font-display text-[24px] text-line">?</span>
                )}
              </li>
            );
          })}
        </ol>

      </div>

      <div className="sticky bottom-0 border-t border-line bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {over ? (
            <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
              FULL TIME ▶
            </Button>
          ) : (
            <>
              {wrong.length > 0 && (
                <p className="truncate text-xs text-ink-dim">
                  Not: <span className="text-red">{wrong.map((w) => playerView(w.id).short).join(" · ")}</span>
                </p>
              )}
              <PlayerSearch onPick={guess} exclude={exclude} placeholder="Whose career is it?" />
              <Button
                variant="ghost"
                block
                onClick={() => {
                  setSkips((n) => n + 1);
                  miss();
                }}
              >
                SKIP · SHOW NEXT CLUB (−1)
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
