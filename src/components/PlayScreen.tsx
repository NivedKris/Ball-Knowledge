"use client";

import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { loadDB } from "@/data/db";
import { useSearchParams } from "next/navigation";
import {
  dailyNumber,
  dailySeed,
  isValidSeed,
  newFreePlaySeed,
  utcDateKey,
} from "@/engine/seed";
import { GAMES } from "@/games/registry";
import {
  MODES_BY_ID,
  PLAYABLE,
  displayTitle,
  variantsOf,
} from "@/modes/catalogue";
import type { RunResult } from "@/modes/types";
import { dailyKey, useProgress } from "@/lib/progress";
import { Button, LinkButton } from "./Button";
import { Intro } from "./Intro";
import { ResultScreen } from "./ResultScreen";
import { meme } from "@/lib/meme";

type Phase =
  | { kind: "intro" }
  | { kind: "play"; seed: string; daily: string | null; run: number }
  | {
      kind: "result";
      result: RunResult;
      seed: string;
      daily: string | null;
      fresh: boolean;
    };

/** Waits for the full player database (falls back to the curated set offline). */
function WithDB({ children }: { children: ReactNode }) {
  use(loadDB());
  return children;
}

function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center text-sm tracking-[0.14em] text-ink-dim">
      <span className="animate-blink">LOADING…</span>
    </div>
  );
}

export function PlayScreen({ modeId: initialId }: { modeId: string }) {
  const params = useSearchParams();
  const [modeId, setModeId] = useState(initialId);
  const mode = MODES_BY_ID[modeId];
  const Game = GAMES[modeId];
  const playable = PLAYABLE.has(modeId) && !!Game;
  const title = displayTitle(modeId);
  const variants = variantsOf(modeId);

  const [today] = useState(() => utcDateKey(Date.now()));
  const [isDaily] = useState(() => params.get("daily") === "1");
  const [urlSeed] = useState(() =>
    isValidSeed(params.get("seed")) ? params.get("seed")!.toLowerCase() : null,
  );

  const dailies = useProgress((s) => s.dailies);
  const finishRun = useProgress((s) => s.finishRun);
  const dailyRecord = dailies[dailyKey(today, modeId)];

  const [phase, setPhase] = useState<Phase>(() =>
    isDaily && dailyRecord
      ? {
          kind: "result",
          result: dailyRecord.result,
          seed: dailyRecord.seed,
          daily: today,
          fresh: false,
        }
      : { kind: "intro" },
  );

  const start = useCallback(() => {
    window.scrollTo({ top: 0 });
    const daily = isDaily ? today : null;
    const seed = daily
      ? dailySeed(today, modeId)
      : (urlSeed ?? newFreePlaySeed());
    if (!daily)
      window.history.replaceState(null, "", `/play/${modeId}?seed=${seed}`);
    setPhase({ kind: "play", seed, daily, run: Date.now() });
    meme.preloadResults();
  }, [isDaily, modeId, today, urlSeed]);

  const onFinish = useCallback(
    (result: RunResult) => {
      if (phase.kind !== "play") return;
      finishRun({
        modeId,
        seed: phase.seed,
        daily: phase.daily,
        finishedAt: Date.now(),
        result,
      });
      setPhase({
        kind: "result",
        result,
        seed: phase.seed,
        daily: phase.daily,
        fresh: true,
      });
      window.scrollTo({ top: 0 });
    },
    [finishRun, modeId, phase],
  );

  // Enter starts from the intro (desktop).
  useEffect(() => {
    if (phase.kind !== "intro" || !playable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement))
        start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, playable, start]);

  const playAgain = useCallback(() => {
    const seed = newFreePlaySeed();
    window.history.replaceState(null, "", `/play/${modeId}?seed=${seed}`);
    setPhase({ kind: "play", seed, daily: null, run: Date.now() });
    window.scrollTo({ top: 0 });
  }, [modeId]);

  if (phase.kind === "play" && Game) {
    return (
      <Suspense fallback={<Loading />}>
        <WithDB>
          <Game
            key={phase.run}
            modeId={modeId}
            seed={phase.seed}
            daily={phase.daily}
            onFinish={onFinish}
            onQuit={() => {
              setPhase({ kind: "intro" });
              window.scrollTo({ top: 0 });
            }}
          />
        </WithDB>
      </Suspense>
    );
  }

  if (phase.kind === "result") {
    return (
      <ResultScreen
        modeId={modeId}
        title={title}
        result={phase.result}
        seed={phase.seed}
        daily={phase.daily}
        fresh={phase.fresh}
        onPlayAgain={playAgain}
      />
    );
  }

  return (
    <Intro
      title={title}
      tagline={mode.tagline}
      rules={mode.rules}
      badge={
        isDaily ? (
          <span className="border border-pitch px-2 py-1 text-[11px] tracking-[0.14em] text-pitch">
            DAILY #{String(dailyNumber(today)).padStart(3, "0")}
          </span>
        ) : undefined
      }
      variants={isDaily ? undefined : variants}
      selected={modeId}
      onSelect={(id) => {
        setModeId(id);
        window.history.replaceState(null, "", `/play/${id}`);
      }}
      action={
        !playable ? (
          <LinkButton href="/" block className="min-h-14">
            ◀ BACK
          </LinkButton>
        ) : (
          <Button
            variant="primary"
            block
            kbd="ENTER"
            className="min-h-16 text-lg"
            onClick={start}
          >
            ▶ PLAY
          </Button>
        )
      }
    />
  );
}
