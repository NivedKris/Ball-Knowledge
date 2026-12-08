/**
 * Meme clips in public/audio/memes/<slug>.mp3, sorted by when they fit.
 * Edit freely: a clip can sit in several lists, and a slug that is in no list never plays.
 */

/** A result moment. */
/** A result moment, or a quick in-game moment (hype / oops: short clips only). */
export type Mood = "win" | "legend" | "close" | "lose" | "hype" | "oops";

export const MOOD_CLIPS: Record<Mood, string[]> = {
  /** Hit the target. */
  win: [
    "aubameyang",
    "aguerooooo",
    "gooooooooooooolll",
    "how-good-is-he",
    "what-a-hit-son",
    "oh-yesss",
    "that-tastes-like-promotion",
    "tastes-like-promotion",
    "galvao-acabou",
    "strand-larson-woaaahh",
    "jogo-bonito",
    "can-i-hug-you",
    "suiiiiiiii",
    "ronaldo-siuuuu",
    "second-poteau-pavard-tf1-france-argentine-world-cup-2018",
    "i-am-the-normal-one",
    "que-miras-bobo-messi",
  ],
  /** Smashed it (a perfect run or 1.5× the target). */
  legend: [
    "agueroooooooooo",
    "i-think-i-m-a-special-one-jose-mourinho-arrives-at-chelsea",
    "i-came-like-a-king-i-left-like-a-legend",
    "there-s-only-one-zlatan",
    "estamos-criando-um-monstro-no-futebol-brasileiro",
    "ele-ta-colocando-a-champions-no-boloso",
    "magisterial-lionel",
    "i-won-half-than-what-they-won-in-10-years",
    "legalize-nuclear-bombs-swag-messiah-audio",
    "andres-cantors-greatest-goal-calls-from-the-2022-fifa-world-cup",
    "meeeeeeeeeeeeessiiiiiiiiiiii",
  ],
  /** Missed, but only just. */
  close: [
    "ooooohhhhh",
    "hes-bloody-missed-it",
    "welcome-to-anfield-it-s-not-over-yet",
    "big-trouble",
    "wilson-lo-siento",
  ],
  /** In-game: a great pick, a streak, a big reveal. Short clips. */
  hype: [
    "aubameyang",
    "jogo-bonito",
    "can-i-hug-you",
    "i-am-the-normal-one",
    "e-la-vem-mais",
    "there-s-only-one-zlatan",
    "oh-yesss",
    "i-came-like-a-king-i-left-like-a-legend",
    "magisterial-lionel",
    "how-good-is-he",
    "tastes-like-promotion",
    "that-tastes-like-promotion",
    "i-think-i-m-a-special-one-jose-mourinho-arrives-at-chelsea",
    "i-won-half-than-what-they-won-in-10-years",
    "cest-moi-wesh-mbappe",
    "hello-im-cristiano-ronaldo",
    "suiiiiiiii",
    "gol-toni-kroos",
    "zoze-morinjo",
    "allah-allah-allah-bwa-bwa-bwa-2",
    "everybody-wants-to-play",
  ],
  /** In-game: a miss, a bust, a wrong answer. Short clips. */
  oops: [
    "booing-crowd-referee-call",
    "welcome-to-anfield-it-s-not-over-yet",
    "big-trouble",
    "you-only-ask-about-the-guys-that-are-not-selected",
    "im-gonna-break-my-monitor-i-swear",
    "click-google",
    "we-have-to-be-proactive",
    "ooooohhhhh",
    "leave-the-football",
    "mbappe-il-va-pas-la-chercher",
  ],
  /** Missed by a mile. */
  lose: [
    "games-gone",
    "booing-crowd-referee-call",
    "im-gonna-break-my-monitor-i-swear",
    "there-is-no-passion-there-is-no-vision-there-is-no-aggression-original",
    "it-s-been-raining-ty-aftv",
    "it-s-time-to-go-claude-arsenal-meme",
    "you-only-ask-about-the-guys-that-are-not-selected",
    "click-google",
    "mourinho-s-instructions-for-balotelli",
    "hes-bloody-missed-it",
  ],
};

/**
 * Signature clips per player. Keys are matched against the player's name
 * (accents dropped, lower case): every word of the key must appear in it.
 */
export const PLAYER_CLIPS: [key: string, clips: string[]][] = [
  ["lionel messi", [
    "ankara-messi", "meeeeeeeeeeeeessiiiiiiiiiiii", "messi-messi-messi-golgolgolgol", "messiii-golaco",
    "magisterial-lionel", "que-miras-bobo-messi", "arabic-messi-edit", "messi-para-cr7",
  ]],
  ["cristiano ronaldo", [
    "ronaldo-siuuuu", "suiiiiiiii", "grito-ronaldo-siii", "cristianooo", "hello-im-cristiano-ronaldo",
    "ishowspeed-ronaldo-sui", "ronaldo-inshaallah-sui", "bom-dia-do-cr7", "ronaldo-commentary-2", "cr7-vou-ao-u-ao-messi",
  ]],
  ["kylian mbappe", [
    "aller-kylian", "kylian-mbappe", "mbappee", "mbappe-goal-speaker", "mbappe-golacooo", "mbappe-lakers",
    "mbappe-not-faster", "mbappe-il-va-pas-la-chercher", "mbappe-i-think-sometime-in-the-life", "cest-moi-wesh-mbappe",
    "dictator-mbappe-meme", "sardoche-kylian-mbappe", "st-mbappe-paris", "mbappe-song",
  ]],
  ["neymar", ["neymar-jr", "neymar-goal", "neymar-ai-ai-ui-ui", "neymar-junior-everybody", "tu-arrazou-neymar"]],
  ["sergio aguero", ["aguerooooo", "agueroooooooooo"]],
  ["erling haaland", ["haaland-feels-very-good"]],
  ["olivier giroud", ["is-the-giroud"]],
  ["kante", ["ngolo-kante", "ngolo-kante-thank-you-quyywys"]],
  ["robert lewandowski", ["robert-lewangoalski"]],
  ["paolo maldini", ["maldini"]],
  ["diego maradona", ["maradona-genio"]],
  ["zlatan ibrahimovic", ["there-s-only-one-zlatan"]],
  ["aubameyang", ["aubameyang"]],
  ["arda guler", ["arda-gulerrrrr-french"]],
  ["jude bellingham", ["belligo"]],
  ["toni kroos", ["gol-toni-kroos"]],
  ["benjamin pavard", ["second-poteau-pavard-tf1-france-argentine-world-cup-2018"]],
  ["mohamed salah", ["have-i-ever-critised-mo-salah-on-the-pitch-jamie-carragher"]],
];

export const memeUrl = (slug: string) => `/audio/memes/${slug}.mp3`;

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]+/g, " ");

/** The signature clips for a player, or none. */
export function playerClips(name: string): string[] {
  const words = new Set(fold(name).split(/\s+/).filter(Boolean));
  for (const [key, clips] of PLAYER_CLIPS) {
    if (key.split(" ").every((k) => words.has(k))) return clips;
  }
  return [];
}

/** Pick the result mood from a run's outcome. `ratio` is score / target, when the mode has one. */
export function moodFor(win: boolean, ratio?: number): Mood {
  if (win) return ratio !== undefined && ratio >= 1.5 ? "legend" : "win";
  return ratio !== undefined && ratio >= 0.8 ? "close" : "lose";
}
