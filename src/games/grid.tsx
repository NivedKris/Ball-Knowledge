"use client";
/* eslint-disable @next/next/no-img-element -- optimised crests and flags */

import { Fragment, useEffect, useMemo, useState } from "react";
import { clubInfo, clubLabel, nationInfo, nationLabel, playerById, type Player } from "@/data/db";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Sprite } from "@/components/Pixel";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { img } from "@/lib/img";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { GRID_GUESSES, cellAnswers, lineWinner, makeGrid, matches, rarityPoints, type Crit } from "@/modes/grid";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { lotDecoys, playerView } from "./view";
import type { SamplePlayer } from "@/data/players.sample";

const NAMES = ["P1", "P2"] as const;
const OWNER_BORDER = ["border-pitch", "border-gold"] as const;
const OWNER_TEXT = ["text-pitch", "text-gold"] as const;
const DUEL_TURN_CAP = 24;

type Filled = { player: Player; points: number; owner: 0 | 1 };

export const critLabel = (c: Crit): string =>
  c.kind === "club"
    ? clubLabel(c.id)
    : c.kind === "nation"
      ? nationLabel(c.code)
      : c.kind === "award"
        ? { bdo: "BALLON D'OR", ucl: "UCL WINNER", wc: "WORLD CUP" }[c.award]
        : c.kind === "mate"
          ? `PLAYED WITH ${playerView(c.id).short}`
          : c.kind === "era"
            ? `PLAYED IN THE ${c.decade}s`
            : `SURNAME: ${c.letter}…`;

/** BK Grid (solo, 9 guesses, rarer = more points) and Grid Tic-Tac-Toe (pass the phone). */
export default function GridGame({ modeId, seed, onFinish, onQuit }: GameProps) {
  const duel = modeId === "grid-duel";
  const grid = useMemo(() => makeGrid(seed), [seed]);
  const [filled, setFilled] = useState<(Filled | null)[]>(() => Array(9).fill(null));
  const [guesses, setGuesses] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrong, setWrong] = useState<{ cell: number; n: number } | null>(null);
  const [turn, setTurn] = useState<0 | 1>(0);
  // Headers land one by one: three columns, then three rows.
  const [landed, landAll] = useLot(6, seed, { first: 450, gap: 380 });
  const ready = landed >= 6;

  const owners = filled.map((f) => (f ? f.owner : null));
  const winner = duel ? lineWinner(owners) : null;
  const allFilled = filled.every(Boolean);
  const done = duel ? winner !== null || allFilled || guesses >= DUEL_TURN_CAP : allFilled || guesses >= GRID_GUESSES;
  const used = useMemo(() => new Set(filled.filter(Boolean).map((f) => f!.player.id)), [filled]);
  const score = filled.reduce((s, f) => s + (f ? f.points : 0), 0);

  useEffect(() => {
    if (!done) return;
    const good = duel ? winner !== null : filled.filter(Boolean).length >= 7;
    sfx.roar();
    crowd(good ? "cheer" : "groan");
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const guess = (p: SamplePlayer) => {
    if (selected === null || done) return;
    const row = grid.rows[Math.floor(selected / 3)];
    const col = grid.cols[selected % 3];
    const full = (playerById(p.id) ?? p) as Player;
    setGuesses((g) => g + 1);
    if (matches(full, row) && matches(full, col)) {
      const points = rarityPoints(full);
      setFilled((f) => f.map((x, i) => (i === selected ? { player: full, points, owner: turn } : x)));
      sfx.correct();
      haptics.success();
      if (points >= 80) crowd("cheer");
      meme.player(full.name);
    } else {
      setWrong((w) => ({ cell: selected, n: (w?.n ?? 0) + 1 }));
      sfx.wrong();
      haptics.error();
    }
    setSelected(null);
    if (duel) setTurn((t) => (t === 0 ? 1 : 0));
  };

  const finish = () => {
    const count = filled.filter(Boolean).length;
    const cells: Cell[] = filled.map((f) => (f ? (duel ? (f.owner === 0 ? "g" : "y") : f.points >= 70 ? "y" : "g") : "k"));
    const recap = filled.map((f, i) => {
      const row = grid.rows[Math.floor(i / 3)];
      const col = grid.cols[i % 3];
      const best = f ? null : cellAnswers(row, col).sort((a, b) => b.fame - a.fame)[0];
      return {
        left: `${"ABC"[Math.floor(i / 3)]}${(i % 3) + 1}`,
        mid: f ? playerView(f.player.id).short : best ? `→ ${playerView(best.id).short}` : "—",
        right: f ? (duel ? NAMES[f.owner] : `+${f.points}`) : "",
        good: !!f,
      };
    });
    const result: RunResult = duel
      ? {
          score: winner === null ? count : owners.filter((o) => o === winner).length,
          suffix: " CELLS",
          win: winner !== null,
          headline: winner === null ? "DRAW" : `${NAMES[winner]} WINS`,
          subline: winner === null ? "Nobody got three in a row" : "Three in a row",
          cells,
          recap,
        }
      : {
          score,
          suffix: "/900",
          win: count >= 7,
          headline: count === 9 ? "IMMACULATE" : count >= 7 ? "BALL KNOWER" : count >= 4 ? "NOT BAD" : "CASUAL",
          subline: `${count}/9 cells · rarer answers score more`,
          cells,
          recap,
          tierRatio: count / 7,
        };
    onFinish(result);
  };

  const selRow = selected !== null ? grid.rows[Math.floor(selected / 3)] : null;
  const selCol = selected !== null ? grid.cols[selected % 3] : null;

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={
          duel
            ? { label: done ? "FULL TIME" : `${NAMES[turn]}'S TURN`, value: done ? "" : "▶", tone: turn === 0 ? "pitch" : "gold" }
            : { label: "GUESSES", value: `${GRID_GUESSES - guesses}`, tone: GRID_GUESSES - guesses <= 2 ? "red" : undefined }
        }
        right={duel ? { label: "CELLS", value: `${owners.filter((o) => o === 0).length}–${owners.filter((o) => o === 1).length}` } : { label: "POINTS", value: score, tone: "gold" }}
        onQuit={onQuit}
      />

      <div
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8"
        onPointerDown={() => !ready && landAll()}
      >
        {/* The grid */}
        <div className="grid grid-cols-4 gap-1 lg:gap-1.5">
          <div className="flex aspect-square flex-col items-center justify-center border-2 border-line bg-bg p-1 text-center">
            {duel ? (
              <span className={`font-pixel text-[11px] leading-tight lg:text-[14px] ${OWNER_TEXT[turn]}`}>{done ? "FT" : `${NAMES[turn]}`}</span>
            ) : (
              <span className="font-pixel text-[11px] leading-tight text-pitch lg:text-[14px]">BK<br />GRID</span>
            )}
          </div>
          {grid.cols.map((c, i) => (
            <HeaderTile key={`c${i}`} crit={c} spinning={landed <= i} />
          ))}
          {grid.rows.map((r, ri) => (
            <Fragment key={`r${ri}`}>
              <HeaderTile crit={r} spinning={landed <= 3 + ri} />
              {grid.cols.map((_, ci) => {
                const i = ri * 3 + ci;
                const f = filled[i];
                const isSel = selected === i;
                const shake = wrong?.cell === i;
                return (
                  <button
                    key={`${i}-${shake ? wrong!.n : 0}`}
                    type="button"
                    disabled={!ready || !!f || done}
                    onClick={() => {
                      sfx.unlock();
                      sfx.tap();
                      setSelected(isSel ? null : i);
                    }}
                    aria-label={f ? `${critLabel(r)} and ${critLabel(grid.cols[ci])}: ${f.player.name}` : `${critLabel(r)} and ${critLabel(grid.cols[ci])}, empty`}
                    className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 overflow-hidden border-2 p-1 transition-colors ${
                      f
                        ? `${duel ? OWNER_BORDER[f.owner] : "border-pitch"} bg-surface animate-land`
                        : isSel
                          ? "border-gold bg-surface"
                          : shake
                            ? "animate-shake border-red bg-surface"
                            : "border-line bg-surface hover:border-pitch"
                    } ${!ready ? "opacity-40" : ""}`}
                  >
                    {f ? (
                      <>
                        <span className="lg:hidden">
                          <EntityImage view={playerView(f.player.id)} size={46} ring={duel ? (f.owner === 0 ? "pitch" : "gold") : "pitch"} />
                        </span>
                        <span className="hidden lg:block">
                          <EntityImage view={playerView(f.player.id)} size={84} ring={duel ? (f.owner === 0 ? "pitch" : "gold") : "pitch"} />
                        </span>
                        <span className="line-clamp-2 w-full text-center text-[8px] leading-tight font-bold break-words lg:text-xs">{playerView(f.player.id).short}</span>
                        {!duel && <span className={`absolute top-0.5 right-1 font-display text-[14px] leading-none lg:text-[18px] ${f.points >= 70 ? "text-gold" : "text-pitch"}`}>{f.points}</span>}
                      </>
                    ) : (
                      <span className={`font-display text-[28px] lg:text-[40px] ${isSel ? "text-gold" : "text-line"}`}>{isSel ? "?" : "+"}</span>
                    )}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>

        {/* Guess panel */}
        <div className="flex flex-col gap-3">
          {!ready ? (
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">DRAWING THE GRID…</p>
          ) : done ? (
            <div className="flex flex-col items-center gap-3 border-2 border-line bg-surface p-5 text-center">
              <span className={`font-pixel text-[20px] leading-tight animate-land ${duel ? (winner === null ? "text-ink" : OWNER_TEXT[winner]) : "text-gold"}`}>
                {duel ? (winner === null ? "DRAW!" : `${NAMES[winner]} WINS!`) : `${filled.filter(Boolean).length}/9`}
              </span>
              <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                RESULT ▶
              </Button>
            </div>
          ) : selected !== null && selRow && selCol ? (
            <div className="flex flex-col gap-2 border-2 border-gold bg-surface p-3">
              <p className="text-center text-xs font-bold tracking-[0.1em]">
                <span className="text-gold">{critLabel(selRow)}</span>
                <span className="text-ink-dim"> × </span>
                <span className="text-gold">{critLabel(selCol)}</span>
              </p>
              <PlayerSearch onPick={guess} exclude={used} placeholder={duel ? `${NAMES[turn]}: name a player…` : "Name a player…"} />
            </div>
          ) : (
            <p className={`text-center text-xs font-bold tracking-[0.14em] ${duel ? OWNER_TEXT[turn] : "text-pitch"}`}>
              {duel ? `${NAMES[turn]}: PICK A CELL · THREE IN A ROW WINS` : "TAP A CELL · RARER PLAYERS SCORE MORE"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** A row or column header: crest, flag, trophy or face. Spins through decoys until it lands. */
export function HeaderTile({ crit, spinning }: { crit: Crit; spinning: boolean }) {
  const d = lotDecoys();
  const [decoy, setDecoy] = useState<string | null>(null);
  useEffect(() => {
    if (!spinning) return;
    const faces = [...d.clubs, ...d.nations].filter((f) => f.img);
    const id = window.setInterval(() => {
      // Decorative only.
      setDecoy(faces.length ? faces[Math.floor(Math.random() * faces.length)].img! : null);
      sfx.tick();
    }, 90);
    return () => clearInterval(id);
  }, [spinning, d]);

  const label = critLabel(crit);
  if (spinning) {
    return (
      <div className="flex aspect-square items-center justify-center border-2 border-line bg-surface p-2 opacity-60">
        {decoy ? <img src={img(decoy, 48)!} alt="" width={48} height={48} className="size-[60%] object-contain" /> : <span className="font-display text-[28px] text-line">?</span>}
      </div>
    );
  }
  return (
    <div className="flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden border-2 border-ink-dim bg-bg p-1 text-center animate-land" title={label}>
      {crit.kind === "club" && clubInfo(crit.id)?.crest && (
        <span className="flex size-[58%] items-center justify-center bg-[#E8F5E9] p-1">
          <img src={img(clubInfo(crit.id)!.crest, 64)!} alt="" width={64} height={64} className="size-full object-contain" />
        </span>
      )}
      {crit.kind === "nation" && nationInfo(crit.code)?.flag && (
        <img src={img(nationInfo(crit.code)!.flag, 72)!} alt="" width={72} height={48} className="w-[64%] border border-line object-cover" />
      )}
      {crit.kind === "award" && <Sprite name={crit.award === "bdo" ? "goldball" : crit.award === "ucl" ? "ucl" : "worldcup"} scale={2.5} />}
      {crit.kind === "mate" && <EntityImage view={playerView(crit.id)} size={40} ring="gold" />}
      {crit.kind === "era" && <span className="font-display text-[34px] leading-none text-gold lg:text-[48px]">{`'${String(crit.decade).slice(2)}s`}</span>}
      {crit.kind === "letter" && <span className="font-display text-[44px] leading-none text-gold lg:text-[64px]">{crit.letter}</span>}
      <span className="line-clamp-2 w-full text-[8px] leading-tight font-bold tracking-[0.04em] uppercase lg:text-[11px]">{label}</span>
    </div>
  );
}
