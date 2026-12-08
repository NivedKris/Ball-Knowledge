# Build plan

Every mode we intend to build, in order. The research behind it is in [challenge-research.md](challenge-research.md); the original product scope in [scope.md](scope.md).

**How we work:** build one mode at a time, top to bottom. Each mode is done when it:
- plays start to finish on a 360px phone and on desktop
- has a seeded daily, a result screen and a share card
- has unit tests for its rules and a fixed-seed full run
- has a screenshot pass

Tick it here when done.

**Data tags:** 🟢 data in hand · 🟡 needs a small hand-curated set · 🔴 needs a new data source

---

## Wave 0: foundations (done)

- [x] App shell, design tokens, pixel art, sounds, haptics, settings, stats
- [x] Seeded engine, daily rotation, local progress, share cards
- [x] Decluttered home (today card + shelves), intro, result screens
- [x] Real player photos with face-centred circular crops; flags; club crests
- [x] Goals and caps synced from Wikipedia (`scripts/data/wiki-sync.ts`)
- [x] Stadium background with crowd reactions
- [x] Ballon d'Or N: 50 / 100 / 500 / 1000 🟢
- [x] Goals N: 5K / 10K / 50K 🟢

## Wave 1: careers and quick wins

- [x] **My Football Career, Classic**: position, Academy → First transfer → Prime → Champions, then the stat line 🟢
- [x] **My Football Career, Long**: 8 stages, ages, per-stage stats 🟢
- [x] **Choose Your Path**: pick 1 of 3 clubs per stage; risk and reward 🟢
- [x] **Career vs a Legend**: your rolled career beside a real one 🟢
- [x] **Higher or Lower**: goals, caps, trophies, height, Ballon d'Ors, UCLs 🟢
- [x] **Who Are Ya** 🟢
- [x] **Career Path** 🟢
- [x] **Trophies N**: 25 / 50 / 100 🟢
- [x] **Champions League N**: 20 / 50 🟢
- [x] **Caps N**: 500 / 1000 🟢

## Wave 2: build a team and duels

- [x] **5-a-side Duel**: pass the phone; GK/DEF/DEF/MID/FWD; hidden ratings 🟢
- [x] **Chaos XI** 🟢
- [x] **Blind Draft** 🟢
- [x] **Keep or Ditch** 🟢
- [x] **Worst XI** 🟢
- [x] **Tallest / Shortest XI** 🟢
- [x] **Beat the GOAT**: one stat from each of 6 players 🟢
- [x] **Blind Rank 1–10** 🟢
- [x] **Higher or Lower Duel**: built as a penalty-style shootout (`hl-duel`) 🟢
- [x] **Your Card**: your own rolled player card 🟢
- [x] **Transfer Window**: spin the buyer and the fee 🟢
- [x] **Double or Nothing**: coin flip on the result screen after free-play spin runs 🟢

## Wave 3: grids, recall and party

- [x] **BK Grid** (3×3, typed answers, rarity) 🟢
- [x] **Spin Grid**: players land one by one, slot each where he fits (3 lives, 3 bins) 🟢
- [x] **Easy Grid**: tap a cell, pick 1 of 4 faces; big clubs and countries only 🟢
- [x] **Grid Tic-Tac-Toe** (duel) 🟢
- [x] **World's Best XI**: each slot spins a club / country / trophy / team-mate; name the best who fits; ratings + Ballon d'Ors at full time 🟢
- [x] **Football Bingo** and **Bingo Race** (duel) 🟢
- [x] **Played for Both** 🟢
- [x] **Connections** 🟢
- [x] **Imposter / Odd One Out** 🟢
- [x] **Football Wordle** (surname) 🟢
- [x] **Timeline**: put 5 career events in order 🟢
- [x] **Quick-fire "Name a…"** (15 seconds) 🟢
- [x] **Bidding War** ("I can name 9…") (duel) 🟢
- [x] **Imposter Party** (Spyfall-style, pass the phone) 🟢
- [x] **Heads Up** (phone on forehead) 🟢
- [x] **Silhouette / Pixel Face** (from our photos) 🟢
- [x] **Badge guess** (pixelated crests) 🟢
- [x] **Would You Rather** 🟡
- [x] **Knockout Bracket** 🟢
- [x] **Start, Bench, Sell** 🟢
- [x] **Tier List** 🟢
- [x] **Emoji Player** 🟡

## Wave 4: sims and spectacle

- [x] **Pack Opening**: rarity reveal with a walkout animation; build an XI from your pulls 🟢
- [x] **Penalty Shootout** 🟢
- [x] **Season Sim** 🟢
- [x] **Derby Day**: two XIs, simulated with live text commentary 🟢
- [x] **Ballon d'Or Ceremony card** (your name on the podium) 🟢
- [x] **Which Legend Are You** (personality quiz) 🟢
- [x] **Goals to 2000** (pick 1 of 3, bust rule) 🟢
- [x] **Stat King** (rotating stat) 🟢

## Wave 5: data expansion (unblocks wave 6)

- [x] Dataset: 62,724 Wikidata players + 16,228 EA FC, one-to-one matched; famous-only pool (~560) by default 🔴
- [x] Managers: 27 famous managers, careers and trophies (API-Football, cleaned) 🔴
- [x] Stadiums, capacities, founding years for 23 big clubs 🔴

## Wave 6: data-hungry modes

- [x] **Club Higher or Lower**: stadium size, founding year
- [x] **Nation XI / Club XI / Era XI / Retired XI / One-letter XI** (Hometown XI dropped: no birthplace data)
- [x] **Combined XI**: two rival clubs, best of both at every position
- [x] **Guess by Transfer Chain** (Career Path covers it; fees dropped)
- [x] **Top 5 / Top 10**: club league goals and games, country caps and goals (clean sheets need keeper data)
- [x] **Name 5**, **A to Z**
- [x] **Link Chain** (teammates graph)
- [x] **Stadium Guess**

## Wave 7: managers

- [x] **Guess the Manager** (by clubs)
- [x] **Manager Higher or Lower** (trophies)
- [x] **Trophy Cabinet** (managers' trophies to 60)
- [x] **Manager Career** (first job → sacked → dream job)

## Wave 8: live (API-Football, free plan, after the games)

Cached server route on Vercel holding the key; one request serves everyone. Free plan: today's fixtures, live scores, lineups and current squads work; current-season tables and top scorers don't (2022–2024 seasons do).

- [x] Cached API route (`/api/live/*`), key server-side only
- [x] **Predict the Scores** (today's big matches; points table among friends)
- [x] **Name the XI from last night** (fixture lineups)
- [x] **Name the Squad** (current squads, with photos)
- [x] **Classic Table** (2022–24 standings; the API's top-scorer lists looked wrong, so not used)

## Cross-cutting, any time

- [x] Lot reveals: facts land one at a time (country → club → position → player; formation first in XI modes) via `useLot` / `LotReel` / `LotCard`

- [ ] Offline play and install (Serwist service worker), install prompt
- [x] Slot modifiers: one reroll per run, a mystery slot (×0 flop and shot clock dropped)
- [ ] Deploy to Vercel

## Dropped (no data on the free API plan)

- **Club Above Your Head** (front camera) 🟢
- Assists (for G/A) 🔴
- Transfer fees and market values 🔴
- Instagram followers 🔴
- Crests for every club; kits 🔴
- Curated lists (top scorers, famous lineups, famous goals) 🟡
- **G/A N**: 10K / 50K / 100K
- **Billion Squad**: transfer-fee slots, bust over budget
- **Clean Sheets N** (keepers)
- **Follower XI** (duel)
- **Budget XI**
- **Missing XI** (famous lineups)
- **Famous goal / scoreline**
- **Shirt Numbers**
- Club Titles, Trophy Trail (no club honours / player-id mapping today)
- Manager Career Path (same as Guess the Manager), Journeyman and Pentagon spins, Fallen Giant rebuild, Hire or Fire, Manager's XI
- Hometown XI, Club Above Your Head
