"use client";

import { useCallback } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { optimalPlacement, slotLabel, slotVerdicts, type SlotsConfig, type SlotsState } from "@/engine/slots";
import { SlotsGame } from "@/layouts/SlotsGame";
import { BALLON_DOR_VARIANTS } from "@/modes/ballon-dor";
import { GOALS_VARIANTS } from "@/modes/goals";
import { STAT_SLOT_VARIANTS } from "@/modes/stat-slots";
import { headlineFor } from "@/modes/result-copy";
import type { GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";

const VARIANTS: Record<string, { cfg: SlotsConfig<SamplePlayer>; unit: [string, string]; bigStat: number }> = {
  ...Object.fromEntries(Object.entries(BALLON_DOR_VARIANTS).map(([id, v]) => [id, { cfg: v.cfg, unit: ["WIN", "WINS"] as [string, string], bigStat: 3 }])),
  ...Object.fromEntries(Object.entries(GOALS_VARIANTS).map(([id, v]) => [id, { cfg: v.cfg, unit: ["GOAL", "GOALS"] as [string, string], bigStat: 500 }])),
  ...Object.fromEntries(Object.entries(STAT_SLOT_VARIANTS).map(([id, v]) => [id, { cfg: v.cfg, unit: v.unit, bigStat: v.bigStat }])),
};

const fmt = (n: number) => n.toLocaleString("en-GB");

/** Spin-and-place challenges: Ballon d'Ors, career goals… */
export default function SlotsChallenge({ modeId, seed, onFinish, onQuit }: GameProps) {
  const { cfg, unit, bigStat } = VARIANTS[modeId];

  const finish = useCallback(
    (state: SlotsState) => {
      const optimal = optimalPlacement(state, cfg.slots);
      const verdicts = slotVerdicts(state, cfg.slots);
      const order = cfg.slots.map((m, i) => ({ m, i })).sort((a, b) => b.m - a.m || a.i - b.i);
      const result: RunResult = {
        score: state.total,
        suffix: `/${fmt(cfg.target)}`,
        win: state.total >= cfg.target,
        headline: headlineFor(state.total, cfg.target),
        subline: optimal.score > state.total ? `${fmt(optimal.score)} was possible` : "Perfect placement",
        cells: order.map(({ i }) => (verdicts[i] ? "g" : "k")),
        recap: order.map(({ m, i }) => {
          const p = state.placements[i]!;
          return { left: slotLabel(cfg, m), mid: `${playerView(p.entityId).short} (${fmt(p.stat)})`, right: `+${fmt(p.points)}`, good: verdicts[i] };
        }),
        tierRatio: state.total / cfg.target,
      };
      onFinish(result);
    },
    [cfg, onFinish],
  );

  return (
    <SlotsGame
      cfg={cfg}
      seed={seed}
      initialActions={[]}
      view={playerView}
      unit={unit}
      bigStat={bigStat}
      onProgress={() => {}}
      onFinish={finish}
      onQuit={onQuit}
    />
  );
}
