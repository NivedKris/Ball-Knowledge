"use client";

/**
 * 8-bit sound effects, synthesised with the Web Audio API. No audio files.
 * The AudioContext is created on the first user gesture (browsers require it).
 */
import { useSettings } from "./settings";
import { meme } from "./meme";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!useSettings.getState().sound) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** The shared, already-unlocked AudioContext (null when sound is off). */
export const audioContext = audio;

type ToneOpts = {
  freq: number;
  to?: number; // slide target
  dur: number; // seconds
  at?: number; // offset from now, seconds
  type?: OscillatorType;
  vol?: number;
};

function tone({ freq, to, dur, at = 0, type = "square", vol = 0.5 }: ToneOpts) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function notes(seq: [freq: number, dur: number][], type: OscillatorType = "square", vol = 0.45) {
  let at = 0;
  for (const [freq, dur] of seq) {
    if (freq > 0) tone({ freq, dur: dur * 0.95, at, type, vol });
    at += dur;
  }
}

/** A crowd roar: band-passed noise swelling up and fading, under the 8-bit sounds. */
function roar(seconds = 1.6, vol = 0.5) {
  const ac = audio();
  if (!ac || !master) return;
  const len = Math.floor(ac.sampleRate * seconds);
  const noise = ac.createBuffer(1, len, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const band = ac.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 900;
  band.Q.value = 0.6;
  const gain = ac.createGain();
  const t0 = ac.currentTime;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(band).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + seconds);
}

export const sfx = {
  roar: () => roar(),
  /** Call from the first pointerdown so iOS unlocks audio. */
  unlock() {
    audio();
  },
  tap: () => tone({ freq: 880, dur: 0.035, vol: 0.25 }),
  tick: () => tone({ freq: 1320, dur: 0.018, vol: 0.12, type: "square" }),
  lock: () => {
    tone({ freq: 220, dur: 0.06, vol: 0.4 });
    tone({ freq: 660, dur: 0.07, at: 0.03, vol: 0.3 });
  },
  pick: () => tone({ freq: 523, to: 1046, dur: 0.09, vol: 0.35 }),
  // Right and wrong answers sometimes come with a meme clip (rate-limited in meme.moment).
  correct: () => {
    notes([[784, 0.07], [1175, 0.11]], "square", 0.35);
    meme.moment("hype", 0.35);
  },
  wrong: () => {
    tone({ freq: 196, to: 98, dur: 0.22, type: "sawtooth", vol: 0.3 });
    meme.moment("oops", 0.45);
  },
  bust: () => {
    notes([[392, 0.1], [330, 0.1], [262, 0.1], [196, 0.3]], "sawtooth", 0.3);
    meme.moment("oops", 0.9);
  },
  count: () => tone({ freq: 1760, dur: 0.012, vol: 0.08 }),
  win: () =>
    notes(
      [
        [523, 0.09],
        [659, 0.09],
        [784, 0.09],
        [1046, 0.18],
        [0, 0.05],
        [784, 0.09],
        [1046, 0.3],
      ],
      "square",
      0.35,
    ),
  lose: () => notes([[523, 0.12], [494, 0.12], [466, 0.12], [440, 0.32]], "triangle", 0.45),
};
