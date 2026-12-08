# Ball Knowledge — Product & Build Scope (v1)

Dec 7, 2026 · @Nived krishna

## Overview

Ball Knowledge is a mobile-first PWA of short football challenge games: spin-and-stack, random XIs, pick-one duels, stat builders, grids, guess-the-player and more. It ships on Vercel as one Next.js app. Every game ends in a share card built for Instagram Stories and WhatsApp.

**Working name:** Ball Knowledge, BK for short (the phrase fans use to judge each other). Keep the name in one config constant (APP\_NAME) so a rename is a one-line change.

**Who it is for:** a private group of friends. Ball Knowledge is a personal, non-commercial fan project: no app store listing, no ads, no payments, not indexed by search engines, and shared only by invite link.

**Goals for v1**

- Turn the filter-challenge formats into real, replayable games with fair randomness and real data.
- Offer a daily set that is the same for everyone (seeded by date), plus unlimited free play.
- Make every result shareable in one tap: an image card and a short emoji or text grid.
- Install as an app (PWA), work offline for free play, and load fast on cheap Android phones over 4G.

**Non-goals for v1**

- No real-money features, betting or gambling mechanics.
- No user-generated player data. All data is curated by us.
- No app store listing and no public launch. The PWA is installed from an invite link.
- No live match data or scores.

**Design stance in one line:** a retro terminal with a football soul. Monospace type, box-drawing frames, pixel art and chunky tap targets, in the spirit of minimalist daily web games like Krillion, but with its own identity and none of its assets.

## Design principles

The app should feel like a 1990s terminal that runs football games: text first, almost no chrome, a few pixel-art sprites for delight, and instant feedback. Take inspiration from the *feel* of daily web games like Krillion (one screen, one question, a timer, a playful rarity ladder, a share card). Copy none of their names, sprites, fish mascots, copy or layouts.

### Principles

1. **Text is the interface.** Most UI is monospace text inside box-drawing frames (`┌─┐ │ └─┘`). Use images only for player faces, the logo and pixel sprites.
2. **One decision per screen.** Each step shows one spin, one choice or one question. No sidebars or dense dashboards.
3. **Thumb first.** Primary actions sit in the bottom 40% of the screen. Tap targets are at least 48 × 48 px.
4. **Feel every tap.** Every action gets a reaction within 100 ms: a character flicker, a short beep and a haptic pulse on Android (`navigator.vibrate`).
5. **Randomness must look honest.** Spins animate as a fast text roll (slot-machine style) for 600 to 1200 ms, then lock with a flash. The seed is shown on the result screen.
6. **Delight in small doses.** Pixel sprites mark rarity tiers and wins. Animations stay under 1.2 s and are skippable with a tap.
7. **Shareable by default.** Every mode ends on a 1080 × 1920 share card that looks good as a Story and spoils nothing in daily mode.

### Visual tokens

Define these as CSS custom properties in `globals.css` and as Tailwind theme values.

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `--bg` | #0B0F0C | #F3F1E7 | Page background (pitch-night / paper) |
| `--surface` | #121A14 | #FFFFFF | Frames and cards |
| `--ink` | #E8F5E9 | #111A13 | Primary text |
| `--ink-dim` | #7F9B86 | #5B6B5F | Secondary text, hints |
| `--pitch` | #39FF88 | #0E8F4A | Brand accent, primary buttons, cursor |
| `--gold` | #FFC940 | #B8860B | Ballon d'Or, wins, top rarity |
| `--red` | #FF5A5F | #C62828 | Wrong answers, bust, red card |
| `--blue` | #5AB8FF | #1565C0 | Info, links, selected state |
| `--line` | #24352A | #D6D2C2 | Frame lines and dividers |

Check every text and background pair against WCAG AA contrast (4.5:1 for body text).

### Type

- **UI and body:** JetBrains Mono (SIL OFL), weights 400 and 700, through `next/font`.
- **Display, numbers and scores:** VT323 (SIL OFL) for the big terminal numerals.
- **Pixel headings, used sparingly:** Press Start 2P (SIL OFL), titles only and never below 14 px.
- **Scale (px):** 12 / 14 / 16 / 20 / 28 / 40 / 64. Body is 16 on mobile.

### Frames, grid and spacing

- Spacing on an 8 px grid. Content column at most 480 px wide on desktop, centred, with an ASCII pitch pattern in the margins.
- Frames are 1 px `--line` borders with 0 radius, or a 2 px radius at most. A focused or selected frame gets a `--pitch` border and a blinking `▌` cursor.
- Use real box-drawing characters for decorative headers, for example `╔═ DAILY ═╗`. Render them in a component so they stretch to width.

### Motion

- **Text roll:** characters cycle through random glyphs before settling (a "decrypt" effect). Use it for spins and reveals.
- **Lock flash:** a 120 ms invert of the locked cell.
- **Scanline overlay:** an optional CRT effect at 4% opacity, off by default and toggled in settings.
- Respect `prefers-reduced-motion`: replace rolls with an instant swap and remove the flicker.

### Sound

- 8-bit bleeps generated with the Web Audio API (no audio files needed): tap, lock, correct, wrong, bust and win jingle.
- Sound is off until the user's first tap. A mute toggle lives in the header.

### Rarity ladder

Every mode with open answers uses a five-tier ladder, each with its own pixel sprite.

| Tier | Points | Sprite | Meaning |
| --- | --- | --- | --- |
| Sunday League | 10 | worn ball | More than 40% of players gave this answer |
| Squad Player | 30 | boot | 15 to 40% |
| Starter | 60 | shirt | 5 to 15% |
| Scout's Pick | 85 | golden boot | 1 to 5% |
| Hidden Gem | 100 | gem in a glove | Under 1%, or the rarest valid answer |

### Share cards

- **Image:** 1080 × 1920 PNG generated at the edge with `next/og` (Satori), in the dark theme, with the logo, mode, date or seed, score, a tier strip and the `ball-knowledge.vercel.app` URL.
- **Text:** an emoji or ASCII grid, for example `BALL KNOWLEDGE #142 ⚽⚽🥅⚽🏆 412/500`.
- Daily mode never shows player names on the card.

## Challenge catalogue

The catalogue has 51 modes in 10 families. v1 ships 13 of them (marked **v1**). The rest are built on the same engine in later releases. Each mode has a stable `id` that is used in routes (`/play/[id]`), analytics and share cards. Release key: **v1** = launch, **v1.1** = first update (about 4 weeks after launch), **v2** = later.

### A. Spin and stack (randomiser plus a running total)

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `bdor-1000` | 1000 Ballon d'Ors | 10 rounds. Each round spins 3 players with their Ballon d'Or count and a random multiplier (x5, x10, x20, x50, x100). Pick one per round. A player can only be used once. | Reach 1000 or more. The score is the final total. The daily version has a fixed seed. | Ballon d'Or wins | **v1** |
| `goals-target` | Goals to 2000 | Same loop with career goals. Going over the target busts the run (blackjack rule). | Closest to 2000 without busting. | Career goals | **v1** |
| `trophy-bank` | Trophy Bank | Spin a club or a player and bank its major trophy count. 8 spins. | Highest total. Two rerolls allowed. | Trophy counts | v1.1 |
| `value-billion` | Billion Squad | 5 picks from random players with their market value to reach €1bn. | Hit the target in the fewest picks. Over by 10% or more is a bust. | Market value band | v1.1 |
| `stat-king` | Stat King | Rotating stat (assists, clean sheets, appearances, hat-tricks) with the same loop. | Reach the stat's target. | Career stats | v2 |
| `double-nothing` | Double or Nothing | After any stack game, gamble the total on one coin-flip spin. | 2x or 0. Cosmetic only, never money. | None | v2 |

### B. Random XI and squad builders

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `chaos-xi` | Chaos XI | A formation is spun, then a random player is spun for each slot. Players can land out of position (a striker in goal). One reroll per slot, max 3 rerolls. | Team rating = average of position-adjusted ratings (out-of-position penalty table in the Core engine section). | Ratings, positions | **v1** |
| `club-slot-xi` | One Club per Slot | Each slot spins a club. You type or pick the best player you know from that club for that position. | Rating of the XI; invalid picks score 0. | Club histories, positions | v1.1 |
| `nation-xi` | Nation XI | Slots are locked to spun nations. | Team rating. | Nationality | v1.1 |
| `era-xi` | Era XI | Each slot is locked to a decade (1990s, 2000s, 2010s, 2020s). | Team rating with era-peak ratings. | Peak rating per decade | v2 |
| `budget-xi` | Budget XI | Every player has a price. Build an XI under a budget. | Rating per budget spent. | Price tier | v2 |
| `blind-draft` | Blind Draft | Players arrive one at a time and must be placed straight away. No moves later. | Team rating. | Ratings, positions | **v1** |
| `worst-xi` | Worst XI | Build the lowest-rated valid XI from spins. | Lowest rating wins. | Ratings | v2 |
| `draft-duel` | Draft Duel | Two people on one phone (pass and play) pick alternately from the same pool. | Side-by-side ratings; a shareable "who won?" card for followers to vote on. | Ratings | v1.1 |

### C. Pick one (left or right)

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `keep-ditch` | Keep or Ditch | Two players appear. Keep one; the other is gone for good. Repeat until 11 are kept. Swipe left or right, tap, or press arrow keys. | Team rating of the kept 11. | Ratings | **v1** |
| `would-rather` | Would You Rather | Two scenarios, for example "2012 Messi for 1 season or prime Ronaldo for 3". | No score. Shows the percentage of players who chose each side (needs backend). | Curated prompts | v1.1 |
| `bracket` | Knockout Bracket | 16 or 32 players in a bracket. Pick the winner of each tie. | Your champion and the community's most picked champion. | Player list | v1.1 |
| `start-bench-sell` | Start, Bench, Sell | Three slots per round, three random players. Each must go into a different slot. | No score, just the reveal and share. | Player list | v1.1 |
| `blind-rank` | Blind Rank 1–10 | 10 players arrive one by one. Assign each to a rank 1 to 10 with no changes. | Compared with the community average ranking (distance score). | Player list | **v1** |
| `tier-list` | Tier List | Drag random players into S, A, B, C and D tiers. | Share only. | Player list | v2 |

### D. Stat builder

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `beat-the-goat` | Beat {Player} | A target player and their overall are shown. Then 6 players appear one by one. From each, take exactly one attribute (PAC, SHO, PAS, DRI, DEF, PHY). Each attribute can only be filled once. | Built overall vs target. Win if higher. | Six attributes per player | **v1** |
| `locked-attr` | Locked Attribute | Same, but the spin decides which attribute each player gives. You only choose which of 2 players. | Built overall vs target. | Attributes | v1.1 |
| `perfect-role` | Perfect Striker or Keeper | Build an ideal player for one role from 10 random players. Role weights apply. | Role-weighted overall. | Attributes | v1.1 |
| `card-upgrade` | Card Upgrade | Start from a random low-rated card. Each spin offers +stat options. | Final overall after 8 spins. | Attributes | v2 |

### E. Grids and connections

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `grid` | BK Grid | 3x3 grid. Rows and columns are criteria (club, nation, trophy, teammate of X, manager). Fill each cell with a player who matches both. 9 guesses, and each player can be used once. | Cells filled plus a rarity score per cell from the ladder. Rarer correct answers score more. | Club histories, nations, trophies, teammates | **v1** |
| `grid-duel` | Grid Tic-Tac-Toe | Two players on one device take turns claiming cells. A wrong answer gives up the turn. | Three in a row wins. | Same as grid | v1.1 |
| `link-chain` | Link Chain | Connect player A to player B through teammates. | Fewest links wins; par is shown. | Teammate graph | v2 |
| `connections` | Football Connections | 16 players, 4 hidden groups of 4. | Groups found with 4 mistakes allowed. | Curated groups | v1.1 |
| `both-rivals` | Played for Both | Name a player who played for both clubs in a rivalry. 25-second timer per prompt. 7 prompts. | Rarity ladder points. | Club histories | **v1** |

### F. Guess the player

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `career-path` | Career Path | Clubs reveal one by one with years and loan markers. Each wrong guess reveals another step. | 6 guesses. Fewer guesses score more. | Club histories with years | **v1** |
| `trophy-trail` | Trophy Trail | Trophies reveal in the order they were won. | Same scoring. | Trophies with years | v1.1 |
| `who-are-ya` | Who Are Ya | Wordle-style. Each guess shows green, yellow or grey hints for nation, league, club, position, age and shirt number, with arrows for higher or lower. | 8 guesses. | Current-player attributes | **v1** |
| `pixel-face` | Pixel Face | A player's photo starts at 8 × 8 pixels and gets sharper with each wrong guess. | 6 guesses. | Licensed photos | v1.1 |
| `stat-line` | Guess the Stat Line | One season's line, for example 38 goals, 12 assists, Serie A, 2019/20. | 3 guesses. | Season stats | v2 |
| `emoji-player` | Emoji Player | 3 to 5 emoji clues. | 3 guesses. | Curated clues | v2 |
| `speed-3s` | 3-Second Round | Face or name clue with a 3-second timer, 20 rounds. | Correct answers in a streak. | Photos | v2 |
| `lineup-recall` | Name the XI | Name the 11 starters of a famous match. | Players named against the clock. | Curated lineups | v1.1 |
| `imposter` | Imposter | 4 players; one does not share the hidden link. | Streak. | Curated sets | v1.1 |

### G. Higher or lower

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `higher-lower` | Higher or Lower | Two players with one stat (career goals, caps, trophies, value band, height). Guess which is higher. | Streak until wrong. | Career stats | **v1** |
| `club-hl` | Club Higher or Lower | Same with clubs: league titles, stadium capacity, founding year. | Streak. | Club data | v1.1 |

### H. Lists and memory

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `top-ten` | Top 10 | A list title, for example "top 10 Premier League scorers". Name as many as you can in 90 seconds; 3 wrong answers allowed. | Each answer's position on the list adds points, and lower positions score more. | Curated lists | v1.1 |
| `name-five` | Name 5 in 15 | Name 5 players who fit a prompt in 15 seconds. | Rarity ladder points. | Club histories, nations, positions | v1.1 |
| `alphabet` | A to Z | One player per letter (surname). | Letters filled in 3 minutes. | Player names | v2 |
| `shirt-numbers` | Shirt Numbers | Name a famous wearer of each number 1 to 23 for a spun club. | Numbers filled. | Shirt-number history | v2 |

### I. Camera and fun spins (no knowledge needed)

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `my-career` | Your Career | Spins your first club, peak club, Ballon d'Ors, trophies and retirement club, with an ASCII montage. | Share card only. | Clubs | **v1** |
| `my-card` | Your Card | Generates your own player card with random position, overall and six attributes, and your initials as the face. | Share card only. | None | v1.1 |
| `club-above-head` | Club Above Your Head | Front-camera mode: a club name rolls above your head and locks. Uses `getUserMedia` with face detection to place the label. Record with the phone's screen recorder. | Share only. | Clubs | v2 |
| `transfer-window` | Transfer Window | Spins the club that buys you and the fee. | Share only. | Clubs | v1.1 |

### J. Simulation and what-ifs

| id | Mode | How it plays | Scoring and end | Data | Release |
| --- | --- | --- | --- | --- | --- |
| `season-sim` | Season Sim | Build an XI (any builder mode), then simulate 38 games with a seeded Poisson model based on team rating. | Points and final position. | Ratings | v2 |
| `shootout` | Penalty Shootout | Pick 5 takers from a random pool. Each kick succeeds based on the taker's penalty stat and the keeper's. | Goals scored. | Penalty and keeper attributes | v2 |
| `rebuild` | Rebuild a Club | A struggling club, a budget and 5 transfer spins. | Rating gain per €. | Ratings, prices | v2 |

### Modifiers

Modifiers can be stacked on any compatible mode. Daily mode picks 0 to 1 modifier per day.

| Modifier | Effect |
| --- | --- |
| Reroll tokens | 1 to 3 rerolls per run. |
| Curse card | One forced pick lands in a random slot. |
| Hidden values | Choose before the stat is revealed. |
| Shot clock | 3, 5 or 10 seconds per decision. |
| No duplicates | Each club, nation or league can only be used once. |
| Rival ban | In duels, each player bans one item from the other's pool. |
| Theme lock | Only one-club players, only flops, only players under 175 cm, and similar. |

### New-mode formula

Every new mode is a combination of **pool + spin + choice + constraint + score**. A mode is defined in a config file (see Core engine), so most new modes need no new UI code.

## Core engine

All modes run on one engine with five primitives: **pool, spin, choice, constraint and score**. A mode is a typed config object, not a new page. This keeps 51 modes buildable by one developer.

### Primitives

| Primitive | What it does | Examples |
| --- | --- | --- |
| `Pool` | A filtered list of entities (players, clubs, nations, prompts). | Players with a Ballon d'Or; Premier League clubs since 2000 |
| `Spin` | Draws k items from a pool with a seeded PRNG and plays the roll animation. | 3 players + 1 multiplier |
| `Choice` | What the user does with a spin: pick one, place in a slot, type an answer, rank, swipe. | `pick`, `place`, `answer`, `rank`, `binary` |
| `Constraint` | Rules that reject a choice. | No reuse, must match row and column, budget cap |
| `Score` | Turns the run state into a number and an end condition. | Sum to target with bust; team rating; streak; rarity points |

### Mode config (TypeScript)

```ts
export type ModeConfig = {
  id: string;                 // 'bdor-1000'
  family: 'stack' | 'xi' | 'pick' | 'builder' | 'grid' | 'guess' | 'hilo' | 'list' | 'fun' | 'sim';
  title: string;
  rounds: number | 'until-end';
  pool: PoolQuery;            // declarative filter over the dataset
  spin: { count: number; extras?: SpinExtra[] };   // e.g. multiplier wheel
  choice: ChoiceKind;
  constraints: ConstraintKind[];
  score: ScoreKind;           // 'sum-target' | 'sum-bust' | 'team-rating' | 'streak' | 'rarity' | 'guesses'
  timerSec?: number;
  modifiers?: ModifierKind[];
  daily: boolean;             // eligible for the daily set
  share: ShareTemplate;
};
```

### Randomness and the daily set

- Use one seeded PRNG (`mulberry32` or `sfc32`) for every random draw. Never call `Math.random()` inside game logic.
- **Daily seed** = hash of `YYYY-MM-DD` in UTC + mode id. Everyone gets the same run on the same day. The daily resets at 00:00 UTC, and the countdown shows local time.
- **Free play** uses a random seed that is shown on the result card, so any run can be replayed from `/play/[id]?seed=abc123`.
- The **daily set** is 3 modes per day: one knowledge mode (grid, career path or both-rivals), one luck mode (stack or XI) and one rotating mode. The rotation is a fixed 90-day table in `data/daily-rotation.json`.
- Daily answers ship inside the static bundle in obfuscated form (base64 + XOR with the seed). This is not security, just spoiler protection.

### Team rating (used by XI modes)

- Team rating = mean of the 11 players' **position-adjusted** ratings, plus a +2 chemistry bonus when 3 or more players share a club or nation.
- Out-of-position penalty, applied to the player's base rating:

| Natural → played as | Penalty |
| --- | --- |
| Same position | 0 |
| Neighbouring role (CB↔FB, CM↔CDM, W↔ST) | −3 |
| Same line, different side (LB↔RB, LW↔RW) | −2 |
| Two lines away (CM→CB, W→CM) | −8 |
| Outfield → GK or GK → outfield | −35 |

### Answer matching (typed answers)

- An autocomplete search over all player names, built with a small fuzzy index (`fuse.js` or a custom trigram index) that runs fully on the device.
- Matching ignores accents, case and punctuation, and accepts known aliases ("Kaka", "Kaká", "Ricardo Kaká").
- The user must select a suggestion. Free text is never graded, which removes spelling disputes.

### Rarity scoring

- Each valid answer is counted per prompt per day in Redis (see Tech architecture). The tier comes from the answer's share of all valid answers to that prompt.
- Before 50 answers exist for a prompt, use a **prior**: a precomputed popularity score per player (from page-view counts or our own fame score in the dataset). This keeps scoring fair in the first minutes of a new daily.
- Offline runs are scored with the prior only and marked "offline" on the card.

### Run state and persistence

- A run is a pure reducer: `(state, action) → state`. This makes runs replayable, testable and resumable.
- Save in-progress runs in IndexedDB (through `idb-keyval`), so closing the app never loses a daily.
- Store stats (streaks, best scores, history) locally first. Sync to the backend only if the user opts into leaderboards.

## Data model and sources

All game data is a **static, versioned JSON dataset** built at build time by a script in `scripts/data/` and shipped with the app. This makes every mode work offline, keeps costs near zero on Vercel and keeps the daily the same for everyone. Target size for v1: about 3,000 players and 400 clubs, under 1.5 MB gzipped, split into chunks per mode.

### Sources

| Need | Source | How |
| --- | --- | --- |
| Ratings (OVR), six face stats, positions, nation, club, league, card type | [EA SPORTS FC ratings site](https://www.ea.com/games/ea-sports-fc/ratings) | `scripts/data/ea-snapshot.ts` loads the public ratings pages, reads the JSON the page itself requests (find it in DevTools → Network → Fetch/XHR) and saves `data/ea/ratings-YYYY-MM-DD.json`. Throttle to 1 request per second. Run by hand, weekly in season. |
| Player faces, club crests, nation flags, league logos | Image URLs in the same ratings data | The same script downloads each image once into `public/ea/`. Never hotlink EA's CDN at runtime. |
| Crests for clubs missing from EA (lower leagues, defunct clubs, old badges) | The club's Wikipedia infobox logo | `scripts/data/wiki-crests.ts` downloads the infobox file for each missing club. |
| Club history with years and loans | Wikidata P54 with start and end qualifiers, corrected by hand for the top 1,000 players | Match EA players to Wikidata by name + birth date; keep a manual override file for misses. |
| Awards (Ballon d'Or, Golden Boot, World Cup and so on) | Wikidata P166 + a hand-checked `ballon-dor.json` |  |
| Career goals and appearances | Wikidata where present, otherwise hand-entered for the curated pool |  |
| Retired legends | EA Icons and Heroes ratings when present, otherwise hand-set ratings |  |
| Market value | Our own value bands, updated twice a season |  |

### Schema

```ts
type Player = {
  id: string;              // 'p_ronaldo_c' (stable slug), plus wikidataId: 'Q11571'
  wikidataId?: string;
  name: string;            // display name
  fullName: string;
  aliases: string[];       // for answer matching
  born: string;            // ISO date
  nations: string[];       // ISO 3166 alpha-3 + 'ENG','SCO','WAL','NIR'
  positions: Position[];   // first = natural position
  heightCm?: number;
  foot?: 'L' | 'R' | 'B';
  active: boolean;
  career: Stint[];
  awards: Award[];
  stats: { goals?: number; apps?: number; assists?: number; caps?: number; intlGoals?: number };
  rating: number;          // EA FC overall (OVR) from the latest snapshot
  peakByDecade?: Partial<Record<'1990s'|'2000s'|'2010s'|'2020s', number>>;
  attrs: { pac: number; sho: number; pas: number; dri: number; def: number; phy: number; gk?: GkAttrs };
  valueBand?: 0|1|2|3|4|5|6;
  fame: number;            // 0-1 popularity prior for rarity scoring
  photo?: PhotoRef;        // see Assets
  shirtNumbers?: { club: string; number: number; from: number; to?: number }[];
};

type Stint = { club: string; from: number; to?: number; loan?: boolean; apps?: number; goals?: number };
type Award = { kind: 'BALLON_DOR' | 'GOLDEN_BOOT' | 'UCL' | 'WORLD_CUP' | 'EURO' | 'COPA' | 'LEAGUE' | string; year: number; club?: string };

type Club = {
  id: string; name: string; short: string;   // 'MUN'
  country: string; league: string;
  colors: [string, string];                   // kit primary and secondary, hex
  founded?: number; stadium?: string; capacity?: number;
  honours: { league: number; ucl: number; domesticCup: number };
  rivals: string[];
};
```

### Derived indexes (built at build time)

- `teammates`: pairs of players who were at the same club in overlapping years. Used by the grid, link chain and "played with X" criteria.
- `gridCells`: for each candidate pair of criteria, the list of valid players. A grid is only published if every cell has at least 3 valid answers and at least one cell has 15 or fewer (so it is not too easy).
- `searchIndex`: normalised names and aliases for autocomplete.

### Data quality rules

- Every player in a daily puzzle must be in the hand-checked pool (`curated: true`).
- The build fails if a player has no natural position, no nation, or overlapping stints at two clubs that are not loans.
- A report page at `/dev/data` (dev builds only) lists players with missing fields.
- A "Report a mistake" button on every answer reveal opens a prefilled form (see Tech architecture).

## Assets

Claude Code generates every asset in code (SVG and generated PNGs) from the briefs below, apart from player faces, club crests and flags, which come from the EA ratings snapshot and Wikipedia (see Data model and sources). Everything lives in `public/` and `src/assets/`, and nothing depends on a design tool.

### Logo

- **Mark:** a pixel-art football on a 12 × 12 grid, inside square terminal brackets: `[●]`. The ball uses `--ink` and `--bg` pixels, and the brackets use `--pitch`. It must read at 16 px.
- **Wordmark:** "BALL KNOWLEDGE" drawn on a custom 5 × 7 pixel grid, on one line for wide spaces and stacked as BALL / KNOWLEDGE for narrow ones, plus a short "BK" version for the icon (draw the glyphs as SVG rects, not with a font file, so it is fully original). It ends in a blinking block cursor `█` in `--pitch`.
- **Lockup:** mark on the left, wordmark on the right, 1 grid unit gap. Make horizontal and stacked versions.
- **Files:** `logo-mark.svg`, `logo-wordmark.svg`, `logo-lockup.svg`, `logo-lockup-stacked.svg`, each in a dark and a light version.
- **Rules:** never use a club crest, the Ballon d'Or trophy shape, the Premier League lion, or EA FC card shapes in the logo.

### App icons and PWA images

Generate PNGs from the mark SVG at build time with `sharp` in a script (`scripts/icons.ts`).

| File | Size (px) | Notes |
| --- | --- | --- |
| `favicon.svg` | vector | Mark only, adapts to dark mode with a media query |
| `favicon.ico` | 32 / 16 | Fallback |
| `icon-192.png` | 192 × 192 | Manifest `purpose: any` |
| `icon-512.png` | 512 × 512 | Manifest `purpose: any` |
| `icon-maskable-512.png` | 512 × 512 | Mark inside the central 80% safe zone on a `--bg` square |
| `apple-touch-icon.png` | 180 × 180 | No transparency |
| `og.png` | 1200 × 630 | Lockup, tagline and an ASCII pitch, made with `next/og` |
| Splash screens (iOS) | per device | Generate with `pwa-asset-generator` or skip and use the manifest background colour |

### Rarity and UI sprites

Pixel-art SVGs on a 16 × 16 grid, 2 to 4 colours each from the token palette: worn ball, boot, shirt, golden boot, gem in a glove (the five rarity tiers), plus trophy, red card, yellow card, whistle, stopwatch, dice, lock and flame (streak). Store each as a small array of pixel rows in `src/assets/sprites.ts` and render with one `<Sprite>` component, so colours follow the theme.

### Player faces

Faces come from the EA ratings snapshot. Players who are not in the game (most retired players) fall back to their Wikipedia photo, then to a generated avatar.

1. **Download:** the snapshot script saves faces to `public/ea/faces/` as 256 × 256 WebP, keyed by EA player id.
2. **Missing faces:** `scripts/data/wiki-photos.ts` downloads the player's Wikipedia infobox photo, face-cropped to 256 × 256.
3. **Style:** show faces as-is on cards. A settings toggle adds a pixel or dither filter for the full terminal look.
4. **Fallback avatar:** a generated pixel silhouette in the club's kit colours with initials and shirt number.
5. **Caching:** faces are precached for the daily set and cache-first for everything else (see Tech architecture).

The Pixel Face mode (`pixel-face`) works for every player with a downloaded face.

### Clubs, nations and kits

- **Club crests** come from the EA snapshot, with Wikipedia infobox logos for clubs EA doesn't have. Show them at 24 to 48 px on cards and chips. The kit-colour chip with a 3-letter code is the fallback.
- **Nation flags** come from the EA snapshot, with emoji flags as the fallback.
- **Footer on every page:** "Private fan project. Not endorsed by or affiliated with EA or its licensors." EA's fan content policy asks for this line.

### Fonts and sound

- JetBrains Mono, VT323 and Press Start 2P, all under the SIL Open Font License, self-hosted through `next/font/google`.
- All sound is generated in code with the Web Audio API (`src/lib/sfx.ts`), so there are no audio files or licences to track.

## Tech architecture

Ball Knowledge is one Next.js App Router project on Vercel. Almost everything is static and runs on the device. A thin set of serverless routes backed by Upstash Redis handles rarity counts, community stats and optional leaderboards.

### Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict | Current stable line; static generation plus edge routes on Vercel |
| Styling | Tailwind CSS v4 + CSS custom properties for tokens | Fast to build with, and the theme switches by swapping variables |
| State | Zustand for UI state; pure reducers for game runs | Small and simple to test |
| PWA | Serwist (`@serwist/next`) + `app/manifest.ts` | Serwist is the maintained successor to next-pwa and is referenced in the Next.js PWA guide ([Next.js docs](https://nextjs.org/docs/app/guides/progressive-web-apps), [Serwist](https://serwist.pages.dev/docs/next/getting-started)) |
| Local storage | IndexedDB via `idb-keyval` | Runs, stats and settings survive offline |
| Backend store | Upstash Redis from the Vercel Marketplace (`@upstash/redis`) | Vercel KV is no longer offered, and Upstash Redis is its replacement ([Vercel docs](https://vercel.com/docs/storage/vercel-kv/redis-compatibility)) |
| Images | `next/og` for share cards; Vercel Blob or `public/` for faces | Cards render at the edge |
| Analytics | Vercel Web Analytics + a few custom events | No cookies, so no consent banner is needed for analytics |
| Testing | Vitest for engine and reducers; Playwright for 5 key flows on mobile viewports |  |
| Quality | ESLint, Prettier, `tsc --noEmit` and tests in GitHub Actions; Vercel preview deploys per PR |  |

### PWA requirements

- `app/manifest.ts` with name, short name, `display: "standalone"`, `start_url: "/?source=pwa"`, theme colour `#0B0F0C`, background colour `#0B0F0C`, portrait orientation, and the icons from the Assets section, including a maskable one.
- **Precache:** the app shell, fonts, sprites, the dataset chunks and every mode route, so free play works fully offline after the first visit.
- **Runtime caching:** faces are cache-first with a 30-day expiry and a 300-entry limit. API routes are network-first with a 3-second timeout and an offline fallback.
- **Offline page** at `/offline` with a list of the modes that work offline.
- **Update flow:** when a new service worker is waiting, show a terminal-style toast `> update ready [RELOAD]`. Never reload in the middle of a run.
- **Install prompt:** capture `beforeinstallprompt` on Android and show our own `[INSTALL]` button after the second completed run. On iOS, show a one-time hint explaining Share → Add to Home Screen.
- **Target:** Lighthouse 95+ for performance, accessibility, best practices and SEO on a mid-range Android phone profile.

### API routes (edge runtime)

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/answer` | POST | Record a valid answer for a daily prompt; returns its current share and tier. Body: `{ date, modeId, promptId, playerId, clientId }`. |
| `/api/prompt-stats` | GET | Tier thresholds and the top 10 answers for a prompt, shown after a run. |
| `/api/vote` | POST | Would You Rather and Draft Duel votes. |
| `/api/rank` | POST | Blind Rank submissions, for the community average. |
| `/api/score` | POST | Daily score for leaderboards (opt-in). |
| `/api/leaderboard` | GET | Friends board for a date and mode. |
| `/api/report` | POST | "Report a mistake" submissions, stored in a Redis list for review. |
| `/api/og` | GET | Share-card image (`next/og`). |

### Redis key design

- `ans:{date}:{mode}:{prompt}` → sorted set of playerId → count. `ans:…:total` → counter. 14-day expiry.
- `seen:{date}:{mode}:{clientId}` → set flag so one device counts once per prompt. 2-day expiry.
- `lb:{date}:{mode}` → sorted set of score → handle. 30-day expiry.
- `friends:{code}` → set of handles for a private board, created from a share link.

### Identity, privacy and abuse

- **No accounts in v1.** Each device gets a random `clientId` (UUID) in IndexedDB. A user can pick a handle for leaderboards. Handles go through a profanity filter.
- **Rate limiting** with `@upstash/ratelimit`: 60 answer posts per minute per IP and client.
- **Score checks:** the server replays daily runs from the seed and the submitted action list before accepting a leaderboard score. Scores that cannot be replayed are rejected.
- **Privacy:** store no personal data beyond the handle. Publish a short privacy page. The camera mode processes video only on the device and never uploads it.

### Performance budgets

- First load JS under 150 KB gzipped for the home page. Each mode is code-split.
- Largest Contentful Paint under 2.0 s on a 4G mid-range phone. Interaction to Next Paint under 150 ms.
- The dataset loads in chunks per mode family, and only the autocomplete index (about 200 KB) is shared.

### Environments

- `main` deploys to production, and every PR gets a preview URL.
- Environment variables: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `NEXT_PUBLIC_SITE_URL`, `DAILY_SALT`.
- The daily rotation and dataset version are pinned in the repo, so a deploy never changes today's puzzle. Data changes take effect from the next UTC day.

### Keeping it private

- **Access:** a shared-passcode screen. Middleware checks a signed cookie, set after the passcode from the `GROUP_PASSCODE` env variable is entered. The cookie lasts 1 year, so the installed PWA works offline after the first unlock. Vercel Deployment Protection is an alternative.
- **No indexing:** `robots: { index: false, follow: false }` in the root metadata and a `robots.txt` that disallows everything.
- **Leaderboards** are friends-only; drop the global top 100.
- **No ads, payments or paywalls**, which keeps the app within EA's fan content policy.

## Screens and UX flows

The app has 9 screens. Every mode reuses the same three in-game layouts (Spin, Answer, Board), so new modes need no new screens.

### Screen list

| Route | Screen | What it shows |
| --- | --- | --- |
| `/` | Home | Logo, today's 3 dailies with done or not-done state, a countdown to the next daily, streak flame, and a `[FREE PLAY]` button |
| `/modes` | Mode browser | All modes grouped by family as terminal list items (`> 1000 BALLON D'ORS ........ STACK`), filters by family and by "works offline" |
| `/play/[id]` | Mode intro | Rules in 3 lines, an example, `[START]`, and a daily or free-play toggle |
| `/play/[id]` (running) | In-game | One of three layouts: **Spin** (rolling cards and a pick), **Answer** (prompt, timer and autocomplete), **Board** (XI pitch, grid or bracket) |
| `/play/[id]/result` | Result | Score with a count-up animation, tier strip, community stats, `[SHARE]`, `[PLAY AGAIN]` and `[NEXT DAILY]` |
| `/stats` | Stats | Streaks, games played, best scores per mode and a calendar heatmap made of ASCII blocks |
| `/leaderboard` | Leaderboards | Today's global top 100 and private friends boards (opt-in) |
| `/settings` | Settings | Theme, sound, haptics, CRT scanlines, reduced motion, handle, and export or reset data |
| `/about`, `/credits`, `/privacy` | Info | How it works, photo credits and licences, privacy notice and the not-affiliated disclaimer |

### In-game layouts

- **Spin layout:** the header shows the round (`RND 03/10`) and the running total. The middle shows 1 to 3 cards that roll and then lock. The bottom has the action buttons. Cards show the face or avatar, name, kit chip, flag and the relevant stat in VT323.
- **Answer layout:** the prompt at the top in a box frame, a countdown bar made of block characters (`██████░░░░ 14s`), an input with autocomplete suggestions above the keyboard, and the guess history below.
- **Board layout:** an ASCII-style pitch drawn with CSS grid and box characters for XI modes; a 3 × 3 grid for grid modes; a scrollable bracket for knockouts. Tap a slot to select, tap a card to place.

### Example: 1000 Ballon d'Ors flow

1. Home → tap today's `1000 BALLON D'ORS`.
2. Intro: "10 rounds. Pick one player each round. Ballon d'Ors × multiplier. Reach 1000." → `[START]`.
3. Round 1: three cards roll for 900 ms and lock. A multiplier wheel rolls and lands on x20.
4. Tap a card → the lock flash plays, the total counts up and the card moves to the "used" strip.
5. Rounds 2 to 10 repeat. Round 10 is followed by a 1.2 s pause before the result.
6. Result: `TOTAL 1140 / 1000 ✓`, the share card and the community average.

### Responsive rules

- **Mobile (under 640 px):** single column, actions pinned to the bottom with the safe-area inset (`env(safe-area-inset-bottom)`).
- **Tablet (640 to 1024 px):** same column at 560 px, with larger cards.
- **Desktop (over 1024 px):** a 480 to 560 px centred column with the ASCII pitch pattern in the margins. Full keyboard control: arrow keys for left or right, number keys 1 to 3 to pick a card, Enter to confirm, R to reroll and Esc to quit.
- Use `dvh` units for full-height screens so mobile browser bars do not cut off buttons.
- Never require landscape. The camera mode works in portrait.

### Accessibility

- Meet WCAG 2.2 AA: contrast, visible focus (the `--pitch` border and cursor), and every control reachable by keyboard.
- Rolling text is decorative. The final value is announced in an `aria-live="polite"` region. Box-drawing decorations are `aria-hidden`.
- Timers can be extended to 2× or turned off in settings ("Relaxed timers"). Timed modes then do not count for leaderboards.
- Rarity and correctness never rely on colour alone: each also has a sprite, a symbol (✓ ✗ ▲ ▼) and text.
- Minimum text size is 14 px, and the layout survives 200% zoom.

### Empty, error and edge states

- **Offline:** online-only features (rarity, leaderboards and votes) show `[OFFLINE — SCORED LOCALLY]` and queue submissions to sync later.
- **Daily already played:** the result screen with your answers, plus a free-play button.
- **New day during a run:** the run finishes on its original seed and counts for the day it started.
- **API error:** retry once, then fall back to prior-based scoring with a small notice.

## Build plan

Build in 6 milestones. Each one ends with a working Vercel preview deploy. Engine and data come before UI polish, because 51 modes depend on them.

### Milestones

| # | Milestone | Delivers | Done when |
| --- | --- | --- | --- |
| M0 | Skeleton | Next.js 16 app, Tailwind v4, tokens, fonts, layout shell, header, theme toggle, CI, Vercel project | Preview deploy loads; Lighthouse 95+ on the empty shell |
| M1 | Brand and PWA | Logo SVGs, icon generation script, manifest, Serwist service worker, offline page, install prompt, sprites, `sfx.ts` | App installs on Android and iOS; works offline; icons pass the maskable check |
| M2 | Data pipeline | Wikidata scripts, curated seed of 300 players and 80 clubs, schema validation with Zod, derived indexes, EA ratings snapshot script with face, crest and flag downloads, Wikipedia fallbacks, `/credits` | `pnpm data:build` produces valid chunks; the build fails on bad data |
| M3 | Engine | PRNG, daily seed, mode config types, primitives, reducers, scoring, team rating, answer matching, IndexedDB persistence, with unit tests | 90%+ test coverage on `src/engine`; any run replays exactly from its seed |
| M4 | v1 modes | The 13 v1 modes, the three in-game layouts, home, mode browser, intro and result screens, share text and the `next/og` share card | Each v1 mode is playable start to finish on a 360 px wide phone and with a keyboard on desktop |
| M5 | Online features and launch | API routes, Upstash Redis, rarity counts, community stats, opt-in leaderboards, rate limits, report form, analytics, privacy and about pages; grow the dataset to about 3,000 players | Launch checklist below is complete |

After launch, ship the v1.1 modes in batches of 3 to 4 a week, then v2.

### Repo structure

```
ball-knowledge/
├─ app/
│  ├─ (marketing)/about, credits, privacy
│  ├─ play/[id]/page.tsx, result/page.tsx
│  ├─ modes/, stats/, leaderboard/, settings/, offline/
│  ├─ api/answer, prompt-stats, vote, rank, score, leaderboard, report, og
│  ├─ manifest.ts, sw.ts, layout.tsx, page.tsx, globals.css
├─ src/
│  ├─ engine/        # prng, seed, primitives, reducers, scoring, rating, matching
│  ├─ modes/         # one config file per mode: bdor-1000.ts, grid.ts …
│  ├─ components/    # Frame, BoxTitle, Card, Pitch, Grid, Bracket, Timer, Autocomplete, Sprite, Avatar, Roll
│  ├─ layouts/       # SpinLayout, AnswerLayout, BoardLayout
│  ├─ lib/           # sfx, haptics, storage, share, analytics, redis
│  ├─ assets/        # sprites.ts, logo components
│  └─ data/          # generated dataset chunks (gitignored) + loaders
├─ data/              # curated sources: players.curated.json, clubs.json, ballon-dor.json, lists/, daily-rotation.json
├─ scripts/
│  ├─ data/          # wikidata.ts, merge.ts, validate.ts, indexes.ts, photos.ts
│  └─ icons.ts
├─ public/            # icons, faces/, og fallback
├─ tests/             # vitest + playwright
└─ CLAUDE.md          # short project rules for Claude Code (see below)
```

### Rules for Claude Code

Put these in `CLAUDE.md` at the repo root.

1. Read this scope document before starting any milestone. Build milestones in order and stop for review at the end of each.
2. Game logic lives only in `src/engine` and `src/modes`. Components never contain rules or randomness.
3. Never use `Math.random()` in game code. Always use the seeded PRNG.
4. Every new mode is a config file plus, at most, one small custom component. If a mode needs a new layout, propose it first.
5. Use design tokens only. No hard-coded colours, and no rounded "app-like" cards with shadows.
6. Load EA ratings, faces, crests and flags only from the local snapshot through \`src/lib/assets.ts\`. Never hotlink EA's or Wikipedia's servers at runtime.
7. Every player shown in a daily must have `curated: true`.
8. Write unit tests for every scoring rule and constraint. Test each mode's full run with a fixed seed.
9. Keep the first-load JS budget. Check the bundle size in CI and fail above the limit.
10. Test on a 360 × 740 viewport first, then desktop.

### Launch checklist

- [ ] All 13 v1 modes playable online and offline, with daily and free play
- [ ] Daily rotation filled for the first 90 days, and every daily grid checked by a person
- [ ] Share card and share text work on Instagram Stories, WhatsApp and X
- [ ] PWA installs on Android Chrome and iOS Safari; the update toast works
- [ ] Lighthouse 95+ on all four scores; WCAG AA check passes
- [ ] EA disclaimer in the footer; passcode screen and noindex live
- [ ] Privacy page, not-affiliated disclaimer and report-a-mistake form live
- [ ] Rate limits and score replay checks are on in production
- [ ] Invite link and passcode shared with the group

### Open questions

- Whether to keep the free Vercel URL (ball-knowledge.vercel.app) or buy a custom domain.
- Whether leaderboards ship at launch or in v1.1.
- How often to refresh the EA ratings snapshot. Suggested: weekly during the season, plus after each promo.
- Monetisation: none. The app stays a free, private fan project.

## Sources

- [Next.js — Progressive Web Apps guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Serwist — Getting started with Next.js](https://serwist.pages.dev/docs/next/getting-started)
- [Vercel — Redis on Vercel (Vercel KV replaced by Upstash Redis)](https://vercel.com/docs/storage/vercel-kv/redis-compatibility)
- [Futbol Grid rules](https://futbol11.netlify.app/futbol-grid) and [Football Genius career path rules](https://footballgenius.app/game/career/rules/), for reference on existing game formats
- [MobileSyrup on Krillion](https://mobilesyrup.com/2026/11/30/trivia-game-krillion-dive-deep-rare-answers), for the design reference
