# Contributing to Ball Knowledge

Thanks for wanting to add to it. The best contribution is **a new game**: a football challenge you've seen on TikTok or Instagram, or one you made up. Bug fixes, data fixes and design polish are welcome too.

## Setup

Requires **Node 22+**.

```bash
npm install
npm run dev        # http://localhost:3000
```

You don't need an API key to work on most games. Only the **Live Football** shelf uses one (see the README).

Before opening a pull request, run all four checks. CI runs the same ones.

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## Add your own game

A game is two files plus a few lines of registration. It doesn't need any changes to the shared app.

### 1. The rules: `src/modes/<your-game>.ts`

Pure functions only: no React and no `window`. Every random choice comes from the seed, so a daily is the same for everyone and any run can be replayed.

```ts
import { pool, type Player } from "@/data/db";
import { createRng } from "@/engine/prng";

export const ROUNDS = 5;

/** Three famous strikers for round n. */
export function strikerRound(seed: string, n: number): Player[] {
  const rng = createRng(`${seed}:my-game:${n}`);
  return rng.sample(
    pool().filter((p) => p.pos === "ST"),
    3,
  );
}
```

Useful building blocks you can import:

| From              | What                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `@/engine/prng`   | `createRng(seed)`: `next()`, `int()`, `pick()`, `sample()`, `shuffle()`, `weightedPick()`                                  |
| `@/data/db`       | `pool()` (famous players, or everyone if the setting is off), `fullPool()`, `playerById()`, `clubLabel()`, `nationLabel()` |
| `@/modes/grid`    | `matches(player, crit)` for clubs, countries, awards, team-mates, decades and letters; `gridClubs()`, `gridNations()`      |
| `@/engine/team`   | `FORMATIONS`, `positionPenalty()`, `teamRating()`                                                                          |
| `@/modes/best-xi` | `ratingOf(player)`                                                                                                         |

### 2. The screen: `src/games/<your-game>.tsx`

A client component that receives `GameProps` and calls `onFinish` once, with a `RunResult`. The shared shell handles the intro, the daily vs free play, the result screen, the share card and stats.

```tsx
"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { Hud } from "@/components/game/Hud";
import { sfx } from "@/lib/sfx";
import { ROUNDS, strikerRound } from "@/modes/my-game";
import type { GameProps } from "@/modes/types";
import { playerView } from "./view";

export default function MyGame({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const options = useMemo(() => strikerRound(seed, n), [seed, n]);

  const pick = (i: number) => {
    sfx.tap();
    const next = score + i; // your rule here
    if (n + 1 < ROUNDS) {
      setScore(next);
      setN(n + 1);
    } else
      onFinish({
        score: next,
        suffix: " PTS",
        win: next >= 5,
        headline: "NICE ONE", // pixel font, keep it to about 10 characters
        subline: "My game",
        cells: [],
      });
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "ROUND", value: `${n + 1}/${ROUNDS}` }}
        onQuit={onQuit}
      />
      <div className="grid grid-cols-3 gap-2 p-4">
        {options.map((p, i) => (
          <Button key={p.id} onClick={() => pick(i)}>
            <EntityImage view={playerView(p.id)} size={56} />
          </Button>
        ))}
      </div>
    </div>
  );
}
```

Components most games use:

| Component                      | For                                            |
| ------------------------------ | ---------------------------------------------- |
| `Hud`                          | The top bar: a stat on each side, quit         |
| `PlayerSearch`                 | Type a name, pick from suggestions             |
| `EntityImage`, `NationClub`    | Player photo, flag and crest                   |
| `useLot`, `LotReel`, `LotCard` | Things that spin and land one by one           |
| `Pitch`                        | A pitch with slots for XI games                |
| `useCountdown`                 | Timers                                         |
| `sfx`, `crowd`, `meme`         | 8-bit sounds, the stadium reacting, meme clips |

### 3. Register it

1. **`src/modes/catalogue.ts`:** add an entry to `MODES` with id, title, shelf, release, a one-line tagline and up to three short rules. Then add the id to `PLAYABLE`.
   ```ts
   m("my-game", "My Game", "know", "v1", "One short line.", ["Rule one.", "Rule two."], { daily: true }),
   ```
2. **`src/games/registry.ts`:** add a lazy import, `"my-game": lazy(() => import("./my-game"))`.
3. **`app/page.tsx`:** pick a home-page icon in the `ICON` map (sprites live in `src/assets/pixels.ts`).

### 4. Test it: `tests/<your-game>.test.ts`

Every scoring rule needs a test, and every game needs a full run with a fixed seed. To test against the real dataset rather than the built-in 138 players, load it first:

```ts
import { beforeAll, describe, expect, it } from "vitest";
import { strikerRound } from "@/modes/my-game";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("my game", () => {
  it("is seeded", () => {
    expect(strikerRound("s", 0)).toEqual(strikerRound("s", 0));
  });
});
```

## House rules

- **Rules and randomness live in `src/engine` and `src/modes`.** Screens never decide outcomes, and never call `Math.random()`. Purely decorative effects (a spinning reel, a scramble) are the only exception.
- **Design tokens only:** `bg-bg`, `bg-surface`, `text-ink`, `text-ink-dim`, `text-pitch`, `text-gold`, `text-red`, `border-line`… No hard-coded colours, rounded cards or drop shadows. `npm test` checks the colours' contrast.
- **Phone first:** check at 360 × 740, then desktop. Tap targets are at least 48 px.
- **One obvious action per screen, very little text.** Taglines are one line; rules are at most three short lines.
- **Anything that reads `localStorage`, the clock or the URL** renders inside `<ClientOnly>` (game screens already do).
- **Never commit `.env` or any API key.**

## Data fixes

Player data is generated by `scripts/data/build-dataset.ts` from Wikidata, EA FC and Wikipedia. To fix a wrong goal tally, a missing player or a mismatched photo, look for the override and title lists in `scripts/data/` and `src/data/overrides.ts`. Then rebuild (see the README) and mention the source in your pull request.

## Pull requests

- Keep them focused: one game or one fix.
- Add a screenshot at 360 × 740 for anything visual.
- Fill in the checklist in the pull request template.

Be kind in issues and reviews. It's a game about football.
