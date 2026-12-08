"use client";

/**
 * Meme voice clips. Played through the same AudioContext as the 8-bit sounds,
 * so they work on iOS once the first tap has unlocked audio.
 * One clip at a time; long clips fade out after MAX_SECONDS.
 * Clip choice is decorative, so it uses Math.random (not the game PRNG).
 */
import { MOOD_CLIPS, memeUrl, moodFor, playerClips, type Mood } from "@/data/memes";
import { audioContext } from "./sfx";
import { useSettings } from "./settings";

const MAX_SECONDS = 7;
/** In-game moments: at most one every this many seconds, so it stays fun. */
const MOMENT_GAP = 6;
const FADE = 0.6;
const VOLUME = 0.9;

const buffers = new Map<string, Promise<AudioBuffer | null>>();
const recent: string[] = [];
let lastMoment = -Infinity;
/** Result clips get priority: moments stay quiet until this time (ms). */
let quietUntil = 0;
/** The clip each mood will play next, chosen early so it can be preloaded. */
const queued: Partial<Record<Mood, string>> = {};
let current: { src: AudioBufferSourceNode; gain: GainNode; starts: number; ends: number } | null = null;

function enabled(): AudioContext | null {
  const s = useSettings.getState();
  if (!s.sound || !s.memes) return null;
  return audioContext();
}

function load(slug: string): Promise<AudioBuffer | null> {
  let p = buffers.get(slug);
  if (!p) {
    p = fetch(memeUrl(slug))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        const ac = audioContext();
        return ac ? ac.decodeAudioData(b) : null;
      })
      .catch(() => {
        buffers.delete(slug);
        return null;
      });
    buffers.set(slug, p);
  }
  return p;
}

/** Pick a clip, avoiding the last few played. */
function pick(clips: string[]): string | null {
  if (clips.length === 0) return null;
  const fresh = clips.filter((c) => !recent.includes(c));
  const from = fresh.length ? fresh : clips;
  return from[Math.floor(Math.random() * from.length)];
}

function stop(fade = 0.15) {
  if (!current) return;
  const ac = audioContext();
  const { src, gain } = current;
  current = null;
  if (!ac) return src.stop();
  const t = ac.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + fade);
  src.stop(t + fade + 0.02);
}

async function playSlug(slug: string) {
  if (!enabled()) return;
  recent.push(slug);
  if (recent.length > 6) recent.shift();
  const buf = await load(slug);
  const ac = enabled();
  if (!buf || !ac) return;
  stop();
  const src = ac.createBufferSource();
  src.buffer = buf;
  const gain = ac.createGain();
  const t0 = ac.currentTime;
  const len = Math.min(buf.duration, MAX_SECONDS);
  gain.gain.setValueAtTime(VOLUME, t0);
  if (buf.duration > MAX_SECONDS) {
    gain.gain.setValueAtTime(VOLUME, t0 + len - FADE);
    gain.gain.linearRampToValueAtTime(0, t0 + len);
  }
  src.connect(gain).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + len + 0.02);
  const me = { src, gain, starts: t0, ends: t0 + len };
  current = me;
  src.onended = () => {
    if (current === me) current = null;
  };
}

export const meme = {
  /** True while a clip that started under `within` seconds ago is still playing. */
  busy(within = Infinity): boolean {
    const ac = audioContext();
    if (!current || !ac) return false;
    return ac.currentTime < current.ends - 0.3 && ac.currentTime - current.starts < within;
  },
  /**
   * A clip for a result moment. It cuts an older clip, but lets a clip that has
   * only just started (a player's, on the winning guess) finish instead.
   */
  result(win: boolean, ratio?: number, mood: Mood = moodFor(win, ratio)) {
    if (!enabled() || meme.busy(3)) return false;
    quietUntil = Date.now() + 4000;
    const slug = queued[mood] ?? pick(MOOD_CLIPS[mood]);
    delete queued[mood];
    if (!slug) return false;
    void playSlug(slug);
    return true;
  },
  /**
   * A quick in-game moment: "hype" for a great pick, "oops" for a miss.
   * Skipped while another clip plays, within MOMENT_GAP of the last one, and
   * (for routine moments) by chance, so it's frequent but never constant.
   */
  moment(kind: "hype" | "oops", chance = 0.7): boolean {
    const ac = enabled();
    if (!ac || meme.busy() || Date.now() < quietUntil) return false;
    if (ac.currentTime - lastMoment < MOMENT_GAP || Math.random() > chance) return false;
    const slug = pick(MOOD_CLIPS[kind]);
    if (!slug) return false;
    lastMoment = ac.currentTime;
    void playSlug(slug);
    return true;
  },
  /** Has this player got a signature clip? */
  hasPlayer: (name: string) => playerClips(name).length > 0,
  /** The player's signature clip, if they have one. Returns whether one plays. */
  player(name: string): boolean {
    if (!enabled()) return false;
    const slug = pick(playerClips(name));
    if (!slug) return false;
    void playSlug(slug);
    return true;
  },
  /** Start downloading a player's clips so the reveal is instant. */
  preloadPlayer(name: string) {
    if (!enabled()) return;
    for (const c of playerClips(name)) void load(c);
  },
  /** Warm a few result clips while the run is in progress. */
  preloadResults() {
    if (!enabled()) return;
    for (const m of Object.keys(MOOD_CLIPS) as Mood[]) {
      const slug = (queued[m] ??= pick(MOOD_CLIPS[m]) ?? undefined);
      if (slug) void load(slug);
    }
  },
  stop,
};
