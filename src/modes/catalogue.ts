/**
 * Every mode. Only modes in PLAYABLE appear in the app; the rest are the
 * roadmap. Keep text short: a tagline is one breath, rules are ≤ 3 lines of
 * a few words each.
 */

export type Shelf = "live" | "spin" | "know" | "build" | "duel" | "fun";
export type Release = "v1" | "v1.1" | "v2";
export type Difficulty = "easy" | "medium" | "hard" | "insane";

export type ModeInfo = {
  id: string;
  title: string;
  /** One short line: what you do. */
  tagline: string;
  shelf: Shelf;
  release: Release;
  /** Up to three very short lines. */
  rules: string[];
  /** Modes in the same group share one tile; the intro picks the variant. */
  group?: string;
  /** Variant label inside its group, e.g. "100". */
  variantLabel?: string;
  difficulty?: Difficulty;
  /** Eligible for the daily. */
  daily?: boolean;
};

export const SHELVES: { id: Shelf; label: string }[] = [
  { id: "spin", label: "SPIN & STACK" },
  { id: "know", label: "KNOW BALL" },
  { id: "build", label: "BUILD A TEAM" },
  { id: "duel", label: "1V1 WITH A MATE" },
  { id: "fun", label: "JUST FOR FUN" },
  { id: "live", label: "LIVE FOOTBALL" },
];

export type Group = { id: string; title: string; tagline: string; shelf: Shelf };

export const GROUPS: Record<string, Group> = {
  "ballon-dor": {
    id: "ballon-dor",
    title: "Ballon d'Or Challenge",
    tagline: "Know your winners. Slot them. Hit the target.",
    shelf: "spin",
  },
  career: {
    id: "career",
    title: "My Football Career",
    tagline: "Academy to last dance. Where does your career go?",
    shelf: "fun",
  },
  trophies: { id: "trophies", title: "Trophy Challenge", tagline: "Know who won what. Slot them. Hit the target.", shelf: "spin" },
  ucl: { id: "ucl", title: "Champions League Challenge", tagline: "Who lifted the big ears? Slot them. Hit the target.", shelf: "spin" },
  caps: { id: "caps", title: "Caps Challenge", tagline: "Who played most for their country? Slot them.", shelf: "spin" },
  top: { id: "top", title: "Top 10", tagline: "Name the list: club legends, country records.", shelf: "know" },
  goals: {
    id: "goals",
    title: "Goals Challenge",
    tagline: "Know your scorers. Slot them. Hit the target.",
    shelf: "spin",
  },
};

type Opts = Partial<Pick<ModeInfo, "group" | "variantLabel" | "difficulty" | "daily">>;

const m = (
  id: string,
  title: string,
  shelf: Shelf,
  release: Release,
  tagline: string,
  rules: string[],
  opts: Opts = {},
): ModeInfo => ({ id, title, shelf, release, tagline, rules, ...opts });

const BDOR_RULES = ["Every spin is a Ballon d'Or winner.", "Slot him before his count is revealed.", "No moving. Winners can come up twice."];
const GOALS_RULES = ["Every spin is a player.", "Slot him before his goals are revealed.", "Career ×1 · Double ×2 · Triple ×3…"];

export const MODES: ModeInfo[] = [
  // ── Spin & stack
  m("bdor-50", "50 Ballon d'Ors", "spin", "v1", GROUPS["ballon-dor"].tagline, BDOR_RULES, {
    group: "ballon-dor", variantLabel: "50", difficulty: "easy", daily: true,
  }),
  m("bdor-100", "100 Ballon d'Ors", "spin", "v1", GROUPS["ballon-dor"].tagline, BDOR_RULES, {
    group: "ballon-dor", variantLabel: "100", difficulty: "medium", daily: true,
  }),
  m("bdor-500", "500 Ballon d'Ors", "spin", "v1", GROUPS["ballon-dor"].tagline, BDOR_RULES, {
    group: "ballon-dor", variantLabel: "500", difficulty: "hard", daily: true,
  }),
  m("bdor-1000", "1000 Ballon d'Ors", "spin", "v1", GROUPS["ballon-dor"].tagline, BDOR_RULES, {
    group: "ballon-dor", variantLabel: "1000", difficulty: "insane",
  }),
  m("goals-5k", "5,000 Goals", "spin", "v1", GROUPS.goals.tagline, GOALS_RULES, {
    group: "goals", variantLabel: "5K", difficulty: "easy", daily: true,
  }),
  m("goals-10k", "10,000 Goals", "spin", "v1", GROUPS.goals.tagline, GOALS_RULES, {
    group: "goals", variantLabel: "10K", difficulty: "medium", daily: true,
  }),
  m("goals-50k", "50,000 Goals", "spin", "v1", GROUPS.goals.tagline, GOALS_RULES, {
    group: "goals", variantLabel: "50K", difficulty: "hard",
  }),
  ...([
    ["trophies-200", "200 Trophies", "200", "easy"], ["trophies-250", "250 Trophies", "250", "medium"], ["trophies-300", "300 Trophies", "300", "hard"],
  ] as const).map(([id, title, label, difficulty]) =>
    m(id, title, "spin", "v1", GROUPS.trophies.tagline, ["Leagues, Champions Leagues, World Cups, Euros, Copas.", "Slot him before his count is revealed.", "No moving. Players can come up twice."], { group: "trophies", variantLabel: label, difficulty, daily: difficulty !== "hard" }),
  ),
  ...([
    ["ucl-50", "50 Champions Leagues", "50", "easy"], ["ucl-70", "70 Champions Leagues", "70", "medium"], ["ucl-85", "85 Champions Leagues", "85", "hard"],
  ] as const).map(([id, title, label, difficulty]) =>
    m(id, title, "spin", "v1", GROUPS.ucl.tagline, ["Every spin is a Champions League winner.", "Slot him before his count is revealed.", "No moving. Players can come up twice."], { group: "ucl", variantLabel: label, difficulty, daily: difficulty !== "hard" }),
  ),
  ...([
    ["caps-2500", "2,500 Caps", "2.5K", "easy"], ["caps-3000", "3,000 Caps", "3K", "medium"], ["caps-3300", "3,300 Caps", "3.3K", "hard"],
  ] as const).map(([id, title, label, difficulty]) =>
    m(id, title, "spin", "v1", GROUPS.caps.tagline, ["International caps.", "Slot him before his caps are revealed.", "No moving. Players can come up twice."], { group: "caps", variantLabel: label, difficulty, daily: difficulty !== "hard" }),
  ),
  m("goals-target", "Goals to 2000", "spin", "v1", "Stack career goals. Don't go bust.", [
    "Pick 1 of 3 players.", "Their goals add up.", "Over 2000 and you bust.",
  ], { daily: true }),
  m("trophy-bank", "Trophy Bank", "spin", "v1.1", "Bank trophies. Reroll the duds.", [
    "8 spins. Bank each player's trophies.", "2 rerolls.",
  ]),
  m("stat-king", "Stat King", "spin", "v1", "One stat. Six picks. Beat the target.", ["A random stat each run.", "Pick 1 of 3. Numbers stay hidden."], { daily: true }),
  m("value-billion", "Billion Squad", "spin", "v1.1", "Spend a billion. Exactly.", ["Buy players to hit €1bn.", "10% over is a bust."]),
  m("double-nothing", "Double or Nothing", "spin", "v2", "Flip a coin on your total.", ["Heads doubles it. Tails is zero."]),

  // ── Live (API-Football)
  m("predict", "Predict the Scores", "live", "v1", "Today's big games. Call the scores.", ["3 points for the exact score, 1 for the result.", "Picks lock at kick-off."]),
  m("last-night-xi", "Last Night's XI", "live", "v1", "Name the starting XI from a game that just happened.", ["Pick a team from the last day's big games.", "Type surnames."]),
  m("name-squad", "Name the Squad", "live", "v1", "Name a club's current squad.", ["Faces are blurred until you name them."]),
  m("classic-table", "Classic Table", "live", "v1", "Put a recent season's top six in order.", ["Top five leagues, 2022 to 2024."], { daily: true }),

  // ── Know ball
  m("higher-lower", "Higher or Lower", "know", "v1", "Who has more? Keep the streak.", ["Two players, one stat.", "Tap the higher one.", "One miss ends it."], { daily: true }),
  m("who-are-ya", "Who Are Ya", "know", "v1", "Guess the mystery player.", ["8 guesses.", "Each guess gives clues."], { daily: true }),
  m("career-path", "Career Path", "know", "v1", "Name him from his clubs.", ["Clubs reveal one by one.", "Fewer clubs, more points."], { daily: true }),
  m("grid-easy", "Easy Grid", "know", "v1", "Tap a cell. Pick who fits from four faces.", ["Big clubs and countries only.", "Four faces per cell, one fits.", "No typing."], { daily: true, difficulty: "easy" }),
  m("grid-spin", "Spin Grid", "know", "v1", "Players land one by one. Slot each where he fits.", ["Tap a cell he played for.", "Wrong cell costs a life. 3 lives.", "3 bins for players who fit nowhere."], { daily: true, difficulty: "medium" }),
  m("grid", "BK Grid", "know", "v1", "Fill the grid. Rarer is better.", ["Name a player who fits the row and the column.", "9 guesses for 9 cells.", "Rarer players score more."], { daily: true }),
  m("both-rivals", "Played for Both", "know", "v1", "Two clubs. Name someone who played for both.", ["Five rounds, 25 seconds each.", "Rarer answers score more."], { daily: true }),
  m("wordle", "Football Wordle", "know", "v1", "Guess the famous surname in six.", ["Green: right spot. Yellow: wrong spot.", "Hints arrive as you go."], { daily: true }),
  m("timeline", "Timeline", "know", "v1", "Put his clubs in order.", ["Five players.", "Tap clubs first to last."], { daily: true }),
  m("blind-rank", "Blind Rank", "know", "v1", "Rank 10 players. No take-backs.", ["Players arrive one at a time.", "Lock each into a rank."], { daily: true }),
  m("connections", "Connections", "know", "v1", "16 players. 4 hidden groups.", ["Find the four groups of four.", "Same club or same country.", "4 mistakes allowed."], { daily: true }),
  m("odd-one-out", "Odd One Out", "know", "v1", "Three share a club or country. Spot the imposter.", ["Four players. Tap the one who doesn't belong.", "One miss ends it."], { daily: true, difficulty: "easy" }),
  m("emoji-player", "Emoji Player", "know", "v1", "Guess the player from emojis.", ["Six players.", "Three guesses each."], { difficulty: "easy" }),
  m("speed-3s", "3-Second Round", "know", "v2", "Quick. Who is it?", ["3 seconds per player.", "Build a streak."]),
  m("top-5", "Top 5", "know", "v1", "Name the list.", ["Club league goals and games, country caps and goals.", "Name everyone on the list.", "3 wrong answers and it's over."], { group: "top", variantLabel: "TOP 5", difficulty: "easy", daily: true }),
  m("top-10", "Top 10", "know", "v1", "Name the list.", ["Club league goals and games, country caps and goals.", "Name everyone on the list.", "3 wrong answers and it's over."], { group: "top", variantLabel: "TOP 10", difficulty: "hard", daily: true }),
  m("name-five", "Name 5", "know", "v1", "A club or country. Name five, fast.", ["45 seconds.", "Wrong names don't cost you."], { difficulty: "easy" }),
  m("alphabet", "A to Z", "know", "v1", "One player for every letter. Three minutes.", ["Surname counts.", "The clock starts on your first name."]),
  m("lineup-recall", "Name the XI", "know", "v1.1", "Name the starting XI.", ["A famous match.", "Beat the clock."]),
  m("trophy-trail", "Trophy Trail", "know", "v1.1", "Name him from his trophies.", ["Trophies reveal one by one."]),
  m("pixel-face", "Pixel Face", "know", "v1", "The face sharpens. Guess fast.", ["6 guesses.", "Every guess sharpens the photo."], { daily: true }),
  m("badge-guess", "Badge Guess", "know", "v1", "Pixelated crests. Name the club.", ["Ten badges.", "Four options each."], { difficulty: "easy" }),
  m("link-chain", "Link Chain", "know", "v1", "Connect two players through team-mates.", ["Club or country team-mates count.", "Fewest links wins."]),
  m("stat-line", "Guess the Stat Line", "know", "v2", "Whose season was this?", ["3 guesses."]),
  m("shirt-numbers", "Shirt Numbers", "know", "v2", "Name a famous wearer of each number.", ["1 to 23. One club."]),

  m("guess-manager", "Guess the Manager", "know", "v1", "His clubs land one by one. Who's the gaffer?", ["Five managers. Pick from four faces.", "Fewer clubs, more points."], { daily: true }),
  m("manager-hl", "Manager Higher or Lower", "know", "v1", "Who won more trophies?", ["Two managers.", "One miss ends it."]),
  m("club-hl", "Club Higher or Lower", "know", "v1", "Bigger stadium? Founded first?", ["Two clubs.", "One miss ends it."]),
  m("stadium-guess", "Stadium Guess", "know", "v1", "Name the club from its stadium.", ["Eight grounds.", "Four options each."], { difficulty: "easy" }),

  // ── Build a team
  m("chaos-xi", "Chaos XI", "build", "v1", "Random formation. Random players.", ["Every slot spins a player.", "3 rerolls."], { daily: true }),
  m("blind-draft", "Blind Draft", "build", "v1", "Place each player blind.", ["One at a time.", "No moving them later."], { daily: true }),
  m("keep-ditch", "Keep or Ditch", "build", "v1", "Keep one. Lose the other forever.", ["Two players at a time.", "Keep 11."], { daily: true }),
  m("beat-the-goat", "Beat the GOAT", "build", "v1", "Build a player who beats the GOAT.", ["Six players. Take one stat from each.", "Their numbers stay hidden until you take one.", "Beat the GOAT's total."], { daily: true }),
  m("worst-xi", "Worst XI", "build", "v1", "Build the worst team possible.", ["Players arrive one at a time.", "Put them where they'll be worst.", "Lowest rating wins."]),
  m("tallest-xi", "Tallest XI", "build", "v1", "Keep the taller one. Heights are hidden.", ["Two players at a time.", "Keep the one you think is taller.", "Tallest average wins."]),
  m("combined-xi", "Combined XI", "build", "v1", "Two rival clubs. One XI. Pick from the best of both.", ["Two clubs land. Respin if you like.", "Pick a player for every position.", "Ratings at full time."]),
  m("best-xi", "World's Best XI", "build", "v1", "Spin a club or country. Name the best who fits.", ["Every slot spins a club, country or trophy.", "Name the best player who fits it.", "Ratings and Ballon d'Ors at full time."], { daily: true }),
  m("budget-xi", "Budget XI", "build", "v2", "Best XI on a budget.", ["Every player has a price."]),
  m("locked-attr", "Locked Attribute", "build", "v1.1", "The spin picks the stat.", ["Pick 1 of 2 players.", "Beat the target."]),
  m("perfect-role", "Perfect Striker", "build", "v1.1", "Build the perfect striker.", ["10 players. Take their best bits."]),
  m("card-upgrade", "Card Upgrade", "build", "v2", "Upgrade a bronze card.", ["8 spins of upgrades."]),
  m("season-sim", "Season Sim", "build", "v1", "Draft an XI. Play 38 games.", ["Pick 1 of 3 for every position.", "Then a season against all-time club XIs."]),
  m("era-xi", "Era XI", "build", "v1", "Each slot spins a decade. Name its best.", ["11 spins, 2 respins.", "Ratings at full time."]),
  m("letter-xi", "One-letter XI", "build", "v1", "Each slot spins a letter. Best surname wins.", ["11 spins, 2 respins.", "Ratings at full time."]),
  m("retired-xi", "Retired XI", "build", "v1", "Each slot spins a club. Retired legends only.", ["11 spins, 2 respins.", "Anyone still playing doesn't count."]),
  m("shootout", "Penalty Shootout", "fun", "v1", "Pick your takers. Pick your spot. Win it.", ["Choose a keeper, then a taker for each kick.", "Pick a corner to shoot. Pick a side to dive.", "Sudden death if it's level."], { daily: true }),
  m("pack-opening", "Pack Opening", "fun", "v1", "Eleven packs. Pray for a walkout.", ["Country, position, club… then the card.", "Rares get a walkout. Icons are rare."]),
  m("rebuild", "Rebuild a Club", "build", "v2", "Fix a struggling club.", ["A budget and 5 signings."]),
  m("club-slot-xi", "Club XI", "build", "v1", "Each slot spins a club. Name the best who played there.", ["11 spins, 2 respins.", "Ratings at full time."]),
  m("nation-xi", "Nation XI", "build", "v1", "Each slot spins a country. Name its best.", ["11 spins, 2 respins.", "Ratings at full time."]),
  m("derby-day", "Derby Day", "build", "v1", "All-time XIs of two rivals. Watch it play out.", ["Back a side.", "90 minutes of live text."]),

  // ── 1v1 with a mate
  m("draft-duel", "5-a-side Duel", "duel", "v1", "Draft 5-a-side against a mate.", ["Pass the phone. Take turns spinning.", "Place each player in your five.", "Ratings stay hidden till full time."]),
  m("hl-duel", "Higher or Lower Shootout", "duel", "v1", "Higher or Lower, penalty-shootout style.", ["Pass the phone. One question each.", "Score when they miss and you win.", "Both miss? Go again."]),
  m("bingo", "Football Bingo", "spin", "v1", "Players land. Mark squares. Get a line.", ["4×4 card of clubs, countries, trophies.", "24 spins. Tap a square he fits."], { daily: true }),
  m("bidding-war", "Bidding War", "duel", "v1", "\"I can name 9…\" Prove it.", ["Pass the phone. Raise or call.", "The bidder has 60 seconds to name them."]),
  m("heads-up", "Heads Up", "duel", "v1", "Phone on your forehead. Mates describe.", ["60 seconds.", "As many as you can."]),
  m("imposter-party", "Imposter Party", "duel", "v1", "Everyone knows the player. Except one.", ["3 to 10 players, one phone.", "One clue each. Find the imposter."]),
  m("grid-duel", "Grid Tic-Tac-Toe", "duel", "v1", "Claim cells. Get three in a row.", ["Pass the phone. Name a player to claim a cell.", "Wrong answer loses the turn.", "Three in a row wins."]),

  // ── Just for fun
  m("career-classic", "My Football Career", "fun", "v1", "Academy to last dance. Where does your career go?", [
    "Your position, then four clubs.", "Then the numbers: goals, trophies, Ballon d'Ors.", "Tap to speed it up.",
  ], { group: "career", variantLabel: "CLASSIC" }),
  m("career-long", "My Football Career: Long", "fun", "v1", "Academy to last dance. Where does your career go?", [
    "Eight stages, from academy to last dance.", "Loans, big moves, veteran years.", "Tap to speed it up.",
  ], { group: "career", variantLabel: "LONG" }),
  m("career-legend", "Career vs a Legend", "fun", "v1", "Your rolled career against a real legend. Who wins?", [
    "A legend is drawn. Your career rolls.", "Goals, caps, leagues, UCLs, World Cups, Ballon d'Ors.", "Win the most categories.",
  ]),
  m("career-choice", "Choose Your Path", "fun", "v1", "Pick your club at every stage. Giants win more, if you get a game.", [
    "Three offers at every stage.", "Giants win trophies. Benches are real.", "Your choices write the stat line.",
  ]),
  m("trophy-cabinet", "Trophy Cabinet", "fun", "v1", "Stack managers' trophies to 60. Don't go over.", ["Pick 1 of 3 managers.", "Bank whenever you like."]),
  m("manager-career", "Manager Career", "fun", "v1", "First job to last dance. Trophies or the sack?", ["Tap for each job.", "Win and you move up. Lose and you're out."]),
  m("ceremony", "Ballon d'Or Night", "fun", "v1", "Your name. The podium. The envelope.", ["Type your name.", "And the winner is…"]),
  m("my-card", "Your Card", "fun", "v1", "Spin your own player card.", ["Country, position, club.", "Then six stats and your overall."]),
  m("transfer-window", "Transfer Window", "fun", "v1", "Who's buying you, and for how much?", ["Spin the club, the fee, the contract.", "Share the announcement."]),
  m("would-rather", "Would You Rather", "fun", "v1", "Impossible football choices.", ["Eight dilemmas.", "See how the group split."]),
  m("which-legend", "Which Legend Are You?", "fun", "v1", "Six questions. One legend.", ["No wrong answers.", "Share who you got."]),
  m("bracket", "Knockout Bracket", "fun", "v1", "16 legends. One champion.", ["Pick the winner of each tie.", "Crown your GOAT."]),
  m("start-bench-sell", "Start, Bench, Sell", "fun", "v1", "Three players. Three fates.", ["Five rounds.", "Start the best, sell the worst."]),
  m("tier-list", "Tier List", "fun", "v1", "Rank them S to D.", ["Ten players, one at a time.", "Scored against BK ratings."]),
];

export const MODES_BY_ID: Record<string, ModeInfo> = Object.fromEntries(MODES.map((x) => [x.id, x]));

/** Modes that are built and playable. Only these appear in the app. */
export const PLAYABLE = new Set<string>([
  "bdor-50", "bdor-100", "bdor-500", "bdor-1000",
  "goals-5k", "goals-10k", "goals-50k",
  "career-classic", "career-long",
  "trophies-200", "trophies-250", "trophies-300",
  "ucl-50", "ucl-70", "ucl-85",
  "caps-2500", "caps-3000", "caps-3300",
  "higher-lower", "who-are-ya", "career-path", "career-choice", "career-legend",
  "chaos-xi", "blind-draft", "keep-ditch", "worst-xi", "tallest-xi",
  "beat-the-goat", "blind-rank",
  "draft-duel", "hl-duel", "my-card", "transfer-window",
  "grid", "grid-duel", "best-xi", "grid-easy", "grid-spin", "odd-one-out",
  "combined-xi", "top-5", "top-10",
  "both-rivals", "wordle", "connections", "timeline", "name-five",
  "shootout", "pack-opening", "goals-target", "bracket", "tier-list", "start-bench-sell",
  "predict", "last-night-xi", "name-squad", "classic-table",
  "guess-manager", "manager-hl", "club-hl", "stadium-guess", "trophy-cabinet", "manager-career",
  "stat-king", "alphabet", "emoji-player", "season-sim", "era-xi", "letter-xi", "retired-xi", "would-rather", "which-legend",
  "pixel-face", "badge-guess", "link-chain", "club-slot-xi", "nation-xi", "derby-day", "bingo", "bidding-war", "heads-up", "imposter-party", "ceremony",
]);

/** One tile per group (or per ungrouped mode), playable only, in catalogue order. */
export type Tile = { id: string; href: string; title: string; tagline: string; shelf: Shelf; variants?: ModeInfo[] };

export function tiles(): Tile[] {
  const out: Tile[] = [];
  const seen = new Set<string>();
  for (const mode of MODES) {
    if (!PLAYABLE.has(mode.id)) continue;
    if (mode.group) {
      if (seen.has(mode.group)) continue;
      seen.add(mode.group);
      const g = GROUPS[mode.group];
      const variants = MODES.filter((x) => x.group === mode.group && PLAYABLE.has(x.id));
      // Default to the medium variant when there is one.
      const first = variants.find((v) => v.difficulty === "medium") ?? variants[0];
      out.push({ id: g.id, href: `/play/${first.id}`, title: g.title, tagline: g.tagline, shelf: g.shelf, variants });
    } else {
      out.push({ id: mode.id, href: `/play/${mode.id}`, title: mode.title, tagline: mode.tagline, shelf: mode.shelf });
    }
  }
  return out;
}

/** Sibling variants of a mode (same group), playable only. */
export function variantsOf(modeId: string): ModeInfo[] {
  const g = MODES_BY_ID[modeId]?.group;
  return g ? MODES.filter((x) => x.group === g && PLAYABLE.has(x.id)) : [];
}

/** Display title: the group's title for grouped modes. */
export function displayTitle(modeId: string): string {
  const mode = MODES_BY_ID[modeId];
  return mode?.group ? GROUPS[mode.group].title : (mode?.title ?? modeId);
}

/** Today's daily: one mode, rotating through the playable daily-eligible modes. */
export function dailyMode(dateKey: string): string {
  const pool = MODES.filter((x) => x.daily && PLAYABLE.has(x.id)).map((x) => x.id);
  const day = Math.floor(Date.parse(dateKey) / 86_400_000);
  return pool[day % pool.length];
}
