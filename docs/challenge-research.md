# Football challenge formats: research catalogue

Dec 7, 2026. Sources at the end. **Seen** = observed in the wild (Instagram/TikTok filters, daily web games, YouTube, Football Manager community). **Idea** = our own twist on a seen format.

## What makes these formats work

1. **One reveal at a time.** Every viral format is a sequence of small reveals (a spin, a club logo, a stat) with a reaction in between. The reveal is the content.
2. **Your call, then the truth.** The best ones make you commit before the number shows (slot a player, pick a club), so the reveal judges *you*.
3. **A big target or a big number.** "1000 Ballon d'Ors", "100,000 G/A", "486 apps · 572 goals · 5 Ballon d'Ors". Totals are what people screenshot.
4. **Fine-grained levels of the same format.** Creators run the same mechanic at 50 / 100 / 500 / 1000, or with Career / Double / Triple / ×50 slots. Variants are cheap content.
5. **Something to share or argue about.** A card at the end, or a choice that starts a debate ("would you start him?").
6. **Two people, one phone.** "My team vs your team" and tic-tac-toe grids turn a solo quiz into a duel.

## Catalogue

Status key: **Built** · **Engine** (our engine already runs it; needs a config + screen) · **New** (new mechanic) · **Data** (needs data we don't have yet).

### A. Spin & slot (multiplier challenges)

| Format | How it plays | Levels / variants | Status |
|---|---|---|---|
| Ballon d'Or N (seen) | Spin winners, slot each into ×1…×30 before the count shows | 50 / 100 / 500 / 1000 | **Built** |
| Goals N (seen) | Spin players, slot career goals into Career / Double / Triple / ×5… | 5K / 10K / 50K | **Built** |
| G/A N (seen) | Same, goals + assists ("100,000 G/A") | 10K / 50K / 100K | Engine · **Data** (assists) |
| Trophies N (idea) | Slot each player's major trophies | 25 / 50 / 100 | Engine |
| Caps N (idea) | Slot international caps | 500 / 1000 | Engine |
| Champions League N (idea) | Slot UCL titles (Modrić, Kroos, Benzema 5–6) | 20 / 50 | Engine |
| Transfer-fee €1bn (seen, "Billion Squad") | Slot transfer fees; going over busts | €500m / €1bn / €2bn | Engine · **Data** (fees) |
| Clean sheets N (idea) | Keepers only | 1000 / 2000 | Engine · **Data** |
| Club titles N (idea) | Spin clubs, slot league titles | 50 / 100 | Engine · **Data** (club honours) |
| Manager trophies N (idea) | Spin managers, slot trophies won | 50 / 100 | Engine · **Data** (managers) |
| Modifiers (idea) | Reroll tokens, a "×0 flop" slot, a mystery multiplier revealed after placing, a shot clock | Any of the above | Engine |

### B. Simulated careers ("My Football Career" filter family)

The screenshot format: a position is rolled, then four club stages reveal one by one (**Academy → First transfer → Prime → Champions/Final club**), then a stat line: **apps · goals · Europa · UCL · World Cup · Ballon d'Or**. Sources show many variants ("Football Career Filter V2", "no Ballon d'Or" editions, manager and NFL versions) and pros like Mac Allister posting their own.

| Format | How it plays | Levels / variants | Status |
|---|---|---|---|
| My Football Career (seen) | Pure spin: position, 4 club stages, then the stat line. Share card | Classic 4 stages | **New** (spin engine + career generator) |
| Career, fine-grained (seen V2 / idea) | 6–8 stages: Academy, Loan, First transfer, Breakout, Prime, Big move, Veteran, Retirement club. Each stage shows age and the stats for that stage | Short / Long / Every season | **New** |
| Choose your path (idea) | Each stage offers 3 clubs; bigger clubs pay off big but bench risk is higher. Your choices shape the stat line | Easy / Realistic | **New** |
| Wonderkid (idea) | Start at 16 with a rolled potential (hidden); training choices and luck reveal what you became | — | **New** |
| Manager career (seen) | First job → sacked/promoted → dream job → trophies, win % | — | **New** · **Data** |
| Rate my career (idea) | After a career, friends' runs on the same seed compare side by side | Daily seed | **New** |
| Career vs a legend (idea) | Your rolled career is shown next to a real one (e.g. Kaká): did you beat him? | — | **New** |

### C. Build a team

| Format | How it plays | Status |
|---|---|---|
| Chaos XI (seen) | Formation spins, then a player per slot; out-of-position penalties; 3 rerolls | Engine |
| Blind Draft (seen) | Players arrive one at a time; place each immediately | Engine |
| Keep or Ditch (seen) | Two players, keep one forever; 11 kept | Engine |
| 5-a-side duel (seen, "My team vs your team") | Pass the phone; alternate spins; place into GK / DEF / DEF / MID / FWD; ratings hidden till the end | Engine |
| Follower XI (seen) | Same duel, winner decided by total Instagram followers | Engine · **Data** (followers) |
| Budget XI (idea) | Every player has a price; best XI under budget | Engine · **Data** (values) |
| Era XI / Nation XI / Club-per-slot XI (seen) | Each slot spins a decade, nation or club; you name a player for it | Engine + search |
| Retired XI / Hometown XI / One-letter XI (idea) | XI from one constraint (all retired, all born in one country, surnames starting with "M") | Engine + search |
| Worst XI (seen) | Lowest rating wins | Engine |
| Tallest / Shortest XI (idea) | Height-based twist on Chaos XI | Engine |
| Combined XI (seen, debate format) | Two clubs (e.g. 2008 Utd vs 2009 Barça): pick who starts in each position | Engine · **Data** (squads) |
| Pack opening (idea, from FUT) | Open packs with a walkout animation; rarity tiers decide which card you get; build an XI from what you pulled | **New** |

### D. Know ball (guess and recall)

| Format | How it plays | Status |
|---|---|---|
| Who Are Ya (seen) | Guess the player; clues for nation, position, club, age, number | Engine |
| Career Path (seen) | Clubs reveal one by one | Engine |
| Football Wordle (seen) | Surname letter by letter, 6 tries | **New** (simple) |
| BK Grid / Tiki-Taka-Toe (seen) | 3×3 (or 4×4) criteria grid; rarer answers score more | Engine + search |
| Football Grid, spin edition (seen in your reels) | A spun player must be placed in a cell he qualifies for, against a clock | **New** (simple) |
| Football Bingo (seen) | Card of criteria; random players arrive; place or skip; first line wins | **New** |
| Connections (seen) | 16 players, 4 hidden groups | Engine |
| Top 10 / Tenaball (seen) | Name the list; deeper cuts score more | **New** · **Data** (curated lists) |
| Missing XI (seen) | Complete the starting XI of a famous match | **New** · **Data** (lineups) |
| Higher or Lower (seen) | Two players, one stat: goals, caps, trophies, fees, market value, height, followers, stadium capacity | Engine (fees, values and followers need **Data**) |
| Guess the manager by honours (seen) | Trophy cabinet reveals, name the manager | **New** · **Data** |
| Guess by transfer chain (seen) | Name the player from his transfers (with fees) | Engine (fees need **Data**) |
| Imposter / Odd one out (seen) | 4 players, one doesn't share the link | Engine |
| Badge / Kit / Stadium guess (seen) | Pixelated or old badge, kit colours, stadium photo | **New** · **Data** (crests in hand) |
| Timeline (idea) | Put 5 events in order (transfers, trophies, debuts) | **New** |
| Football geography (seen, "GeoFootballer") | Drop a pin where the club or stadium is | **New** · **Data** |
| Quick-fire "Name a…" (seen) | 15 seconds: name a player who… | Engine + search |
| Emoji / Silhouette / Pixel face (seen) | Visual clues | **New** (photos in hand) |
| Famous goal / scoreline (idea) | Describe a famous goal or final; guess the scorer or score | **New** · **Data** (curated) |

### E. Managers

| Format | How it plays | Status |
|---|---|---|
| Guess the manager (seen) | From honours, from clubs, or from a famous quote | **New** · **Data** |
| Manager career path (idea) | Clubs managed, one by one | Engine · **Data** |
| Manager higher or lower (idea) | Trophies, win %, games managed | Engine · **Data** |
| Journeyman spin (seen, FM community) | Start unemployed; spin your first job; each season spins an offer; the target is a top-5 league title | **New** |
| Pentagon spin (seen, FM) | Win a trophy on 5 continents; each run spins jobs per continent | **New** |
| Fallen giant rebuild (seen, FM) | Spin a fallen giant, a budget and 5 transfer spins; simulate the season | **New** |
| Hire or fire (idea) | Club situation + manager CV: hire him? The sim shows how it went | **New** |
| Manager's XI (idea) | Build the best XI from players one manager actually managed | Engine · **Data** |

### F. With a mate (pass the phone)

| Format | How it plays | Status |
|---|---|---|
| 5-a-side duel (seen) | See C | Engine |
| Grid tic-tac-toe (seen) | Claim cells; a wrong answer loses the turn | Engine + search |
| Higher or Lower duel (idea) | Alternate turns; first wrong answer loses | Engine |
| Bidding war (seen, "I can name…") | "I can name 8 French Arsenal players." "9." Prove it against the clock | **New** + search |
| Imposter party (idea, Spyfall-style) | Everyone sees the same player except one; describe in turn; vote out the imposter | **New** (no data needed) |
| Heads Up (seen, party classic) | Phone on your forehead; mates describe the player; tilt for next | **New** |
| Bingo race (idea) | Same card, same draws; first line wins | **New** |

### G. Luck & sims

| Format | How it plays | Status |
|---|---|---|
| Penalty shootout (seen) | Pick 5 takers; each kick is taker vs keeper | **New** |
| Season sim (idea) | Build an XI, simulate 38 games | **New** |
| Transfer window (seen) | Spin the club that buys you and the fee | Engine |
| Double or Nothing (idea) | After any run, gamble the total on a coin flip | Engine |
| Derby day (idea) | Spin two rivals' best XIs; the sim plays the derby with live text commentary | **New** |
| Ballon d'Or ceremony (seen filter) | Your name on a podium card, with the votes counting up | **New** (share card) |

### H. Camera / just for fun

| Format | How it plays | Status |
|---|---|---|
| Club above your head (seen) | Front camera; a club rolls above your head | **New** |
| Your card (seen) | Your own player card with rolled stats | Engine |
| Which legend are you (idea) | A short personality quiz maps to a legend | **New** |

## Data we have vs. need

- **Have:** ~130 players with photos, nations, flags, positions, height, Ballon d'Ors, career goals and caps (from Wikipedia), full club histories with years, UCL / World Cup / continental / league titles, BK ratings; ~200 clubs with names; 30 crests.
- **Needed for the next wave, in priority order:**
  1. More players (300–1,000), so grids and searches have depth.
  2. Assists, for G/A. Patchy on Wikipedia; Transfermarkt is the usual source.
  3. Transfer fees and market values.
  4. Managers: clubs, honours, games.
  5. Club honours, stadiums and capacities.
  6. Curated lists (top scorers, famous lineups).
  7. Instagram followers.

## Recommended build order

1. **My Football Career** (the screenshot format), with Classic (4 stages) and Long (8 stages) levels and the stat-line share card. Pure spin and very shareable; needs no new data.
2. **Higher or Lower** and **Who Are Ya** / **Career Path**: the engines and screens are mostly done.
3. **5-a-side duel**: the duel format you asked for; ratings in hand.
4. **Trophies N / UCL N / Caps N**: new slot challenges from data we already have, three variants each.
5. **Football Grid, spin edition** (from your reels) and **BK Grid**.
6. **Imposter party** and **Heads Up**: party modes with no data needed.
7. **Penalty shootout** and **Pack opening**: pure fun, mostly animation.
8. Then the data wave (assists, fees, managers) unlocks G/A, Billion Squad, the manager modes and Follower XI.

## Sources

- TikTok discovery pages for the career filter family: [Football Career Filter](https://www.tiktok.com/discover/football-career-filter), [Choosing a Football Career Filter](https://www.tiktok.com/discover/choosing-a-football-career-filter), [Instagram Football Career Filter](https://www.tiktok.com/discover/instagram-football-career-filter), [Football Career Filter V2](https://www.tiktok.com/discover/football-career-filter-v2-filter), [Simulating My Football Career](https://www.tiktok.com/discover/simulating-my-football-career?lang=en), [Football Career Filter 2 No Ballon d'Or](https://www.tiktok.com/discover/football-career-filter-2-no-balandor), [Football Challenge Filter](https://www.tiktok.com/discover/football-challenge-filter)
- Snapchat filter topics: [How to use football filter](https://www.snapchat.com/topic/how-to-use-football-filter)
- Daily web games: [playfootball.games](https://playfootball.games/), [Who Are Ya](https://playfootball.games/en-us/who-are-ya/big-4/), [Missing 11 guide](https://playfootball.games/guides/how-to-play-missing-11), [Missing 11 explained (NationalWorld)](https://www.nationalworld.com/culture/gaming/missing-11-wordle-football-game-team-lineup-puzzle-who-are-ya-explained-how-to-play-3613744), [Alldle football directory](https://www.alldle.net/universe/football), [Football Genius](https://footballgenius.app/game/guess-the-player/today/), [Futlio](https://www.futlio.app/), [Ball Boffin: best daily football games](https://ballboffin.com/blog/daily-football-games/), [GeoFootballer: best football quiz apps](https://geofootballer.com/guides/best-football-quiz-apps), [Renderfoot tic-tac-toe](https://www.renderfoot.com/games/tic-tac-toe/classic), [FootyPlay Games](https://footyplaygames.com/), [Mini Football Games](https://minifootballgames.com/), [Lineup Builder guess the player](https://www.lineup-builder.co.uk/quizzes/guess-the-player)
- Higher/lower, managers, transfers: [Planet Football higher or lower](https://www.planetfootball.com/quizzes/higher-or-lower-game-premier-league-market-values), [Squawka arcade](https://www.squawka.com/en/arcade/), [Football Park: guess the manager by honours](https://footballpark.com/football-blogs/how-to-play-guess-the-manager-by-their-honours), [Football Park: guess the player by transfers](https://footballpark.com/football-blogs/how-to-play-guess-the-player-by-their-transfer), [Who's the Manager app](https://apps.apple.com/lu/app/whos-the-manager-football-quiz/id952888619), [Football Transfers Trivia](https://www.producthunt.com/products/football-transfers-trivia/makers)
- Football Manager challenges: [footballmanager.com challenges](https://www.footballmanager.com/the-byline/challenges?page=1), [FM Blog: 75 FM27 challenges](https://www.footballmanagerblog.org/2026/11/fm27-challenges-save-ideas.html), [FMInside: Journeyman](https://fminside.net/journeyman/), [The Analyst: FM26 challenges](https://theanalyst.com/articles/football-manager-26-fm26-challenges)
