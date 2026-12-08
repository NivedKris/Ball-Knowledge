"use client";

/* eslint-disable @next/next/no-img-element -- local flag PNGs */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { EntityImage } from "@/components/EntityImage";
import { ClubBadge } from "@/components/ClubBadge";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { Button } from "@/components/Button";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { MAX_GUESSES, cluesFor, mysteryPlayer, type Clue } from "@/modes/who-are-ya";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";
import { nationInfo } from "@/data/db";
import { img } from "@/lib/img";

const HINT_CLASS = {
  hit: "border-pitch bg-pitch text-on-accent",
  near: "border-gold bg-gold text-on-accent",
  miss: "border-line bg-surface text-ink",
} as const;

function headline(guesses: number, solved: boolean) {
  if (!solved) return "NOT TODAY";
  if (guesses === 1) return "PSYCHIC";
  if (guesses <= 3) return "WORLD CLASS";
  if (guesses <= 5) return "DECENT";
  return "SCRAPED IT";
}

function ClueChip({ clue }: { clue: Clue }) {
  return (
    <span
      className={`flex h-12 flex-col items-center justify-center gap-0.5 border-2 px-0.5 animate-flash ${HINT_CLASS[clue.hint]}`}
      title={clue.label}
    >
      {clue.key === "nat" && nationInfo(clue.value)?.flag ? (
        <img src={img(nationInfo(clue.value)!.flag, 27)!} alt={clue.value} width={27} height={18} className="border border-black/20" />
      ) : clue.key === "club" ? (
        <ClubBadge code={clue.value} size={26} />
      ) : (
        <span className="font-display text-[20px] leading-none tabular">
          {clue.value}
          {clue.arrow === "up" ? "▲" : clue.arrow === "down" ? "▼" : ""}
        </span>
      )}
    </span>
  );
}

/** Who Are Ya: guess the mystery player in 8; each guess returns colour-coded clues. */
export default function WhoAreYa({ seed, onFinish, onQuit }: GameProps) {
  const target = useMemo(() => mysteryPlayer(seed), [seed]);
  useEffect(() => meme.preloadPlayer(target.name), [target.name]);
  const [guesses, setGuesses] = useState<SamplePlayer[]>([]);
  const [over, setOver] = useState<null | "won" | "lost">(null);
  const guessed = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const finish = useCallback(
    (all: SamplePlayer[], solved: boolean) => {
      const cells: Cell[] = all.map((g) => {
        if (g.id === target.id) return "g";
        const hits = cluesFor(g, target).filter((c) => c.hint === "hit").length;
        return hits >= 3 ? "y" : "k";
      });
      const result: RunResult = {
        score: all.length,
        suffix: `/${MAX_GUESSES}`,
        win: solved,
        headline: headline(all.length, solved),
        subline: `It was ${target.name}`,
        cells,
        tierRatio: solved ? (MAX_GUESSES + 1 - all.length) / 5 : 0,
      };
      onFinish(result);
    },
    [onFinish, target],
  );

  const guess = useCallback(
    (p: SamplePlayer) => {
      if (over) return;
      const all = [...guesses, p];
      setGuesses(all);
      if (p.id === target.id) {
        if (!meme.player(target.name)) sfx.win();
        sfx.roar();
        haptics.win();
        crowd("cheer");
        setOver("won");
      } else if (all.length >= MAX_GUESSES) {
        sfx.bust();
        haptics.error();
        crowd("groan");
        setOver("lost");
      } else {
        sfx.wrong();
        haptics.tap();
      }
    },
    [guesses, over, target.id, target.name],
  );

  const tv = playerView(target.id);

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GUESS", value: `${Math.min(guesses.length + (over ? 0 : 1), MAX_GUESSES)}/${MAX_GUESSES}` }} onQuit={onQuit} />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-5 pb-4 lg:pt-8">
        {/* The mystery */}
        <div className={`flex items-center gap-4 border-2 bg-surface p-3 ${over === "won" ? "border-pitch" : over === "lost" ? "border-red" : "border-line"}`}>
          {over ? (
            <EntityImage view={tv} size={72} ring={over === "won" ? "pitch" : "red"} />
          ) : (
            <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full border-[3px] border-line bg-bg font-display text-[40px] text-ink-dim">?</span>
          )}
          <span className="flex flex-col gap-1">
            <span className="text-[11px] tracking-[0.16em] text-ink-dim">{over ? (over === "won" ? "GOT HIM" : "IT WAS") : "WHO ARE YA?"}</span>
            <span className="text-xl font-bold tracking-[0.04em]">{over ? tv.short : "MYSTERY PLAYER"}</span>
          </span>
        </div>

        {/* Clue grid */}
        <div className="grid grid-cols-[minmax(0,1fr)_repeat(5,44px)] items-center gap-1 text-[10px] tracking-[0.12em] text-ink-dim sm:grid-cols-[minmax(0,1fr)_repeat(5,56px)]">
          <span>PLAYER</span>
          {["NAT", "POS", "CLUB", "BORN", "NO."].map((h) => (
            <span key={h} className="text-center">
              {h}
            </span>
          ))}
        </div>
        <ol className="flex flex-col gap-1.5" aria-label="Your guesses">
          {guesses.map((g) => {
            const clues = cluesFor(g, target);
            const v = playerView(g.id);
            const right = g.id === target.id;
            return (
              <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_repeat(5,44px)] items-center gap-1 animate-rise sm:grid-cols-[minmax(0,1fr)_repeat(5,56px)]">
                <span className={`flex min-w-0 items-center gap-2 ${right ? "text-pitch" : ""}`}>
                  <EntityImage view={v} size={34} ring={right ? "pitch" : "line"} />
                  <span className="line-clamp-2 text-sm leading-tight font-bold">{v.short}</span>
                </span>
                {clues.map((c) => (
                  <ClueChip key={c.key} clue={c} />
                ))}
              </li>
            );
          })}
          {Array.from({ length: Math.max(0, MAX_GUESSES - guesses.length) }, (_, i) => (
            <li key={`e${i}`} className="h-12 border border-dashed border-line/60" />
          ))}
        </ol>
        <p className="text-center text-[11px] text-ink-dim">
          <span className="text-pitch">■</span> match · <span className="text-gold">■</span> close · ▲▼ higher / lower
        </p>
      </div>

      <div className="sticky bottom-0 border-t border-line bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          {over ? (
            <Button variant="primary" block className="min-h-14 text-base" onClick={() => finish(guesses, over === "won")}>
              FULL TIME ▶
            </Button>
          ) : (
            <PlayerSearch onPick={guess} exclude={guessed} placeholder="Guess a player…" />
          )}
        </div>
      </div>
    </div>
  );
}

