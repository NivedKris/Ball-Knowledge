"use client";

import { useEffect, useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { TOP_STRIKES, topList } from "@/modes/top-list";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { HeaderTile } from "./grid";
import { playerView } from "./view";

/** Top 5 / Top 10: name everyone on the list. Three wrong answers and it's over. */
export default function TopListGame({ modeId, seed, onFinish, onQuit }: GameProps) {
  const n = modeId === "top-5" ? 5 : 10;
  const list = useMemo(() => topList(seed, n), [seed, n]);
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [strikes, setStrikes] = useState(0);
  const [wrong, setWrong] = useState<{ name: string; k: number } | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [title, landTitle] = useLot(1, seed, { first: 1100 });
  const ready = title >= 1;
  const done = found.size === n || strikes >= TOP_STRIKES || gaveUp;
  // At the end, the ones you missed land one by one.
  const [reveal, landReveal] = useLot(n, `end:${done}`, { first: 300, gap: 280, active: done });
  const exclude = useMemo(() => new Set(found), [found]);

  useEffect(() => {
    if (!done) return;
    sfx.roar();
    crowd(found.size >= Math.ceil(n * 0.6) ? "cheer" : "groan");
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const guess = (p: SamplePlayer) => {
    if (done) return;
    const hit = list.entries.find((e) => e.player.id === p.id);
    if (hit) {
      setFound((f) => new Set(f).add(p.id));
      sfx.correct();
      haptics.success();
      meme.player(p.name);
    } else {
      setStrikes((s) => s + 1);
      setWrong((w) => ({ name: playerView(p.id).short, k: (w?.k ?? 0) + 1 }));
      sfx.wrong();
      haptics.error();
    }
  };

  const finish = () => {
    const cells: Cell[] = list.entries.map((e) => (found.has(e.player.id) ? "g" : "r"));
    const result: RunResult = {
      score: found.size,
      suffix: `/${n}`,
      win: found.size >= Math.ceil(n * 0.6),
      headline: found.size === n ? "FULL HOUSE" : found.size >= Math.ceil(n * 0.6) ? "BALL KNOWER" : found.size >= Math.ceil(n * 0.3) ? "HALF DECENT" : "NO IDEA",
      subline: list.title,
      cells,
      recap: list.entries.map((e, i) => ({ left: `#${i + 1}`, mid: playerView(e.player.id).short, right: `${e.value}`, good: found.has(e.player.id) })),
      tierRatio: found.size / Math.ceil(n * 0.6),
    };
    onFinish(result);
  };

  const crit = list.kind.startsWith("club") ? ({ kind: "club", id: list.subject } as const) : ({ kind: "nation", code: list.subject } as const);
  let missedIndex = 0;

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "FOUND", value: `${found.size}/${n}`, tone: "pitch" }}
        right={{ label: "STRIKES", value: "✕".repeat(strikes) + "·".repeat(Math.max(0, TOP_STRIKES - strikes)), tone: "red" }}
        onQuit={onQuit}
      />
      <div
        className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-8"
        onPointerDown={() => (!ready ? landTitle() : done && reveal < n ? landReveal() : undefined)}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-4 border-2 border-line bg-surface p-3">
            <div className="w-20 shrink-0">
              <HeaderTile crit={crit} spinning={!ready} />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[10px] tracking-[0.14em] text-ink-dim">TOP {n}</span>
              <span className={`font-bold uppercase ${ready ? "animate-land" : "text-ink-dim"}`}>{ready ? list.title : "Spinning…"}</span>
              <span className="text-[10px] text-ink-dim">League numbers for clubs. Name them all.</span>
            </div>
          </div>

        <div className="flex flex-col gap-2">
            {!ready ? null : !done ? (
              <>
                <PlayerSearch onPick={guess} exclude={exclude} placeholder="Name someone on the list…" />
                {wrong && (
                  <p key={wrong.k} className="text-center text-xs text-red animate-shake">
                    {wrong.name} isn&apos;t on the list.
                  </p>
                )}
                <Button variant="ghost" className="min-h-11" onClick={() => setGaveUp(true)}>
                  GIVE UP · SHOW THE LIST
                </Button>
              </>
            ) : (
              <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                RESULT ▶
              </Button>
            )}
          </div>
          <ol className="flex flex-col gap-1">
            {list.entries.map((e, i) => {
              const got = found.has(e.player.id);
              const missedShown = !got && done && reveal > missedIndex++;
              const v = playerView(e.player.id);
              return (
                <li
                  key={e.player.id}
                  className={`flex min-h-12 items-center gap-3 border-2 px-3 ${got ? "border-pitch bg-surface" : missedShown ? "border-red/60 bg-surface" : "border-dashed border-line"}`}
                >
                  <span className="w-7 font-display text-[22px] leading-none text-ink-dim">{i + 1}</span>
                  {got || missedShown ? (
                    <span className="flex min-w-0 flex-1 items-center gap-2 animate-land">
                      <EntityImage view={v} size={32} ring={got ? "pitch" : "red"} />
                      <span className={`line-clamp-2 text-sm leading-tight font-bold ${got ? "" : "text-red"}`}>{v.short}</span>
                    </span>
                  ) : (
                    <span className="flex-1 text-line">· · ·</span>
                  )}
                  <span className={`font-display text-[20px] leading-none tabular ${got ? "text-pitch" : "text-line"}`}>{got || missedShown ? e.value : "?"}</span>
                </li>
              );
            })}
          </ol>
        </div>

      </div>
    </div>
  );
}

