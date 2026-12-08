<div align="center">

<img src="public/icons/icon-512.png" alt="Ball Knowledge logo" width="120" />

# Ball Knowledge

**71 football challenge games for you and your mates. One phone, no sign-up, no ads.**

Spin for Ballon d'Or winners, fill the grid, take the penalties, pull a walkout, call tonight's scores.
The viral football challenges from TikTok and Instagram, made playable.

`Next.js 16` · `React 19` · `Tailwind v4` · `TypeScript` · installable PWA · works offline

</div>

<p align="center">
  <img src="docs/screenshots/splash.png" alt="Loading screen" width="19%" />
  <img src="docs/screenshots/home.png" alt="Home" width="19%" />
  <img src="docs/screenshots/ballon-dor.png" alt="100 Ballon d'Ors" width="19%" />
  <img src="docs/screenshots/easy-grid.png" alt="Easy Grid" width="19%" />
  <img src="docs/screenshots/penalties.png" alt="Penalty Shootout" width="19%" />
</p>

---

## What it is

A private, mobile-first web app built for a group of friends. Every game is quick, looks like a retro football game, and ends on a share card made for the group chat.

- **No accounts, no backend, no leaderboards.** Everything runs and saves on your phone.
- **A daily challenge.** The same puzzle for everyone each day, so you can compare.
- **Real players.** About 17,000 players, with photos, flags and club crests; you can search 72,000 names.
- **Things land one by one.** Countries, clubs and positions spin like a slot machine and land in turn.
- **Meme sounds.** Over 100 football meme clips play on big moments: SIUUU, AGÜEROOOO, "he's bloody missed it", and more.
- **Background.** A looping video, a pixel stadium crowd, or nothing.
- **Installable.** Add it to your home screen and it works offline.

## The games

| Shelf               | Games                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Spin & Stack**    | Ballon d'Or 50 / 100 / 500 / 1000 · Goals 5K / 10K / 50K · Trophies · Champions Leagues · Caps · Goals to 2000 · Stat King · Football Bingo                                                                                                                                                                                                         |
| **Know Ball**       | Higher or Lower · Who Are Ya · Career Path · BK Grid · Easy Grid · Spin Grid · Played for Both · Football Wordle · Connections · Timeline · Odd One Out · Blind Rank · Top 5 / Top 10 · Name 5 · A to Z · Pixel Face · Badge Guess · Emoji Player · Link Chain · Guess the Manager · Manager Higher or Lower · Club Higher or Lower · Stadium Guess |
| **Build a Team**    | Chaos XI · Blind Draft · Keep or Ditch · Worst XI · Tallest XI · Beat the GOAT · Combined XI · World's Best XI · Club XI · Nation XI · Era XI · One-letter XI · Retired XI · Season Sim · Derby Day                                                                                                                                                 |
| **1v1 With a Mate** | 5-a-side Duel · Grid Tic-Tac-Toe · Higher or Lower Shootout · Bidding War · Heads Up · Imposter Party                                                                                                                                                                                                                                               |
| **Just for Fun**    | My Football Career (classic / long) · Choose Your Path · Career vs a Legend · Manager Career · Penalty Shootout · Pack Opening · Your Card · Transfer Window · Trophy Cabinet · Ballon d'Or Night · Knockout Bracket · Tier List · Start, Bench, Sell · Would You Rather · Which Legend Are You?                                                    |
| **Live Football**   | Predict the Scores · Last Night's XI · Name the Squad · Classic Table                                                                                                                                                                                                                                                                               |

Counting difficulty variants, that's 84 playable modes. The slot games include one reroll and a mystery multiplier per run; free-play runs end with an optional **Double or Nothing** coin flip.

## Quick start

Requires **Node 22+**.

```bash
npm install
npm run dev          # http://localhost:3000
```

The **Live Football** shelf needs a free [API-Football](https://www.api-football.com) key. Everything else works without it. Put the key in `.env`, which git ignores:

```bash
API_FOOTBALL_KEY=your-key-here
```

The key is only ever used on the server. Responses are cached and shared, so the free plan's 100 requests a day go a long way.

## Commands

| Command                              | What it does                                                           |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `npm run dev`                        | Dev server (service worker off)                                        |
| `npm run build` · `npm start`        | Production build and server                                            |
| `npm test`                           | Vitest: engines, every mode's seeded run, data checks, colour contrast |
| `npm run lint` · `npm run typecheck` | ESLint and TypeScript                                                  |
| `npm run icons`                      | Regenerate app icons from the pixel art                                |

## How it's built

```
app/                    Routes: home, /play/[id], settings, stats, share cards, /api/live/*
src/engine/             Pure game engines: seeded PRNG, slots, stack, team ratings
src/modes/              Every game's rules, seeded and pure (plus the catalogue)
src/games/              The game screens
src/components/         Shared UI: lot reels, pitch, search, result screen, splash…
src/data/               Runtime player database and meme clip list
src/server/             API-Football client (server only, cached)
scripts/data/           Dataset pipeline (Wikidata, EA FC, Wikipedia)
scripts/api/            One-off API-Football collectors (managers, stadiums)
public/data/            Generated data the app loads
tests/                  Vitest suites, many against the real dataset
docs/                   Product scope, research and build plan
```

A few rules keep it solid:

- **Rules and randomness live in `src/engine` and `src/modes`.** Screens never decide outcomes.
- **Everything is seeded** (`createRng(seed)`), never `Math.random()`. A daily is identical for everyone, and any run replays exactly from its seed.
- **Design tokens only** (`bg-bg`, `text-ink`, `text-pitch`…), with a test that checks every colour pair for contrast in both themes.
- **Phone first.** Designed at 360 × 740, then desktop; tap targets are at least 48 px.

## The data

The app loads compact JSON from `public/data/`. It starts with a hand-checked core of 138 legends and swaps in the full set after loading.

| Source            | What it gives                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------- |
| **Wikidata**      | 62,724 players: careers with dates, nationality, positions, heights, Ballon d'Ors             |
| **EA FC ratings** | 16,228 current players: ratings, attributes, portraits, club crests                           |
| **Wikipedia**     | Verified career goals and caps; World Cup and Champions League winners                        |
| **API-Football**  | Live fixtures, line-ups, squads, past tables; famous managers' careers and trophies; stadiums |

**Famous players only** (on by default in Settings) keeps the random draws to about 560 players every fan knows. Switch it off for deep cuts.

Rebuild the dataset:

```bash
npx tsx scripts/data/wikidata.ts               # which players to fetch (Wikidata)
npx tsx scripts/data/wd-entities.ts players   # their full entries (cached)
npx tsx scripts/data/ea-snapshot.ts            # EA FC ratings snapshot
npx tsx scripts/data/award-cats.ts             # World Cup / UCL winners
npx tsx scripts/data/build-dataset.ts          # → public/data/*.json
```

Top up managers and stadiums (the collector stays within the free plan and skips what it already has):

```bash
node --env-file=.env scripts/api/collect.mjs
node scripts/api/clean-managers.mjs
```

## Install and offline

In production, a service worker in `public/sw.js` stores the app code, player data, photos and sounds after the first visit, so games work with no signal. Live football always goes to the network.

- **Android and desktop Chrome:** _Settings → App → Install_.
- **iPhone:** _Share → Add to Home Screen_.

## Deploy

Made for [Vercel](https://vercel.com):

1. Import the repository.
2. Add `API_FOOTBALL_KEY` under **Settings → Environment Variables**.
3. Deploy.

## Credits

Player data from Wikidata and Wikipedia (CC BY-SA), ratings and portraits from EA SPORTS FC, live data from API-Football. Meme clips belong to their creators. This is a private, non-commercial project for friends, not affiliated with any club, league or company named in it.
