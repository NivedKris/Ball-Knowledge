"use client";

import { useEffect, useRef } from "react";
import { CROWD_EVENT, type CrowdMood } from "@/lib/crowd";
import { useReducedMotion } from "@/lib/motion";
import { useSettings } from "@/lib/settings";

/**
 * A pixel-art night stadium behind the UI: floodlights, tiers of fans bobbing,
 * flags, camera flashes and a Mexican wave now and then. Big moments make the
 * crowd erupt (see lib/crowd). Drawn into a tiny pixel buffer and scaled up
 * with crisp pixels, at ~20 fps, paused when the tab is hidden.
 */

const PX = 5; // CSS pixels per scene pixel
const FPS = 20;
const DIM = 0.3; // how strongly the scene shows through (0 = invisible)

type Fan = { x: number; y: number; shirt: number; skin: number; phase: number; speed: number; bounce: number };
type Flag = { x: number; y: number; a: number; b: number; phase: number };
type Flash = { x: number; y: number; life: number };

function rgb(hex: string): [number, number, number] {
  const n = hex.trim().replace("#", "");
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => rgb(css.getPropertyValue(name) || "#000000");
  return {
    bg: v("--bg"),
    line: v("--line"),
    ink: v("--ink"),
    dim: v("--ink-dim"),
    shirts: [v("--pitch"), v("--gold"), v("--red"), v("--blue"), v("--ink"), v("--ink-dim"), v("--red"), v("--blue")],
    skins: [
      [233, 196, 160],
      [198, 146, 102],
      [141, 94, 60],
      [92, 62, 42],
    ] as [number, number, number][],
    light: document.documentElement.dataset.theme === "light",
  };
}

export function Stadium() {
  const enabled = useSettings((s) => s.background === "stadium");
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d", { alpha: false });
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let img: ImageData;
    let buf: Uint32Array;
    let fans: Fan[] = [];
    let flags: Flag[] = [];
    let flashes: Flash[] = [];
    let palette = readPalette();
    let raf = 0;
    let last = 0;
    let wave = { x: -100, speed: 0 };
    let nextWave = performance.now() + 6000;
    let cheerUntil = 0;
    let groanUntil = 0;
    const rand = Math.random; // decorative only

    // Mix a colour toward the background so the whole scene stays dim.
    const pack = ([r, g, b]: [number, number, number], k: number) => {
      const [br, bg, bb] = palette.bg;
      const mr = Math.round(br + (r - br) * k);
      const mg = Math.round(bg + (g - bg) * k);
      const mb = Math.round(bb + (b - bb) * k);
      return (255 << 24) | (mb << 16) | (mg << 8) | mr; // little-endian RGBA
    };

    const setup = () => {
      W = Math.ceil(window.innerWidth / PX);
      H = Math.ceil(window.innerHeight / PX);
      el.width = W;
      el.height = H;
      img = ctx.createImageData(W, H);
      buf = new Uint32Array(img.data.buffer);
      // Stands: from 52% down to the bottom, rows a little denser further back.
      fans = [];
      const top = Math.floor(H * 0.56);
      let row = 0;
      for (let y = top; y < H; y += 5, row++) {
        for (let x = row % 2 ? 1 : 3; x < W - 1; x += 4) {
          if (rand() < 0.12) continue; // empty seat
          fans.push({
            x,
            y,
            shirt: Math.floor(rand() * palette.shirts.length),
            skin: Math.floor(rand() * palette.skins.length),
            phase: rand() * Math.PI * 2,
            speed: 0.6 + rand() * 1.8,
            bounce: rand(),
          });
        }
      }
      flags = Array.from({ length: Math.max(2, Math.round(W / 110)) }, () => ({
        x: 4 + Math.floor(rand() * (W - 12)),
        y: top + 2 + Math.floor(rand() * (H - top) * 0.7),
        a: Math.floor(rand() * palette.shirts.length),
        b: Math.floor(rand() * palette.shirts.length),
        phase: rand() * 6,
      }));
    };

    const px = (x: number, y: number, c: number) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      buf[y * W + x] = c;
    };

    const draw = (now: number) => {
      const t = now / 1000;
      const cheering = now < cheerUntil;
      const groaning = now < groanUntil;
      const bg = pack(palette.bg, 1);
      buf.fill(bg);

      // Sky: faint dither bands toward the top.
      const sky = pack(palette.line, palette.light ? 0.25 : 0.35);
      for (let y = 0; y < H * 0.5; y++) {
        const p = 1 - y / (H * 0.5);
        for (let x = (y % 2) * 2; x < W; x += 4) if (((x * 7 + y * 13) % 11) / 11 < p * 0.25) px(x, y, sky);
      }

      // Floodlight towers with dithered glow.
      const lamp = pack(palette.ink, palette.light ? 0.35 : 0.85);
      const glow = pack(palette.ink, palette.light ? 0.12 : 0.22);
      const pole = pack(palette.line, 0.9);
      const flick = rand() < 0.004 ? 0.4 : 1;
      for (const fx of [Math.floor(W * 0.1), Math.floor(W * 0.9)]) {
        const ly = Math.max(3, Math.floor(H * 0.07));
        for (let y = ly + 3; y < H * 0.5; y++) px(fx, y, pole);
        for (let y = 0; y < 3; y++) for (let x = -4; x <= 4; x++) px(fx + x, ly + y, flick === 1 ? lamp : glow);
        const R = Math.floor(Math.min(W, H) * 0.14);
        for (let y = -R; y <= R; y++)
          for (let x = -R; x <= R; x++) {
            const d = Math.sqrt(x * x + y * y) / R;
            if (d < 1 && ((x + y) & 1) === 0 && ((x * 3 + y * 5) & 7) / 8 > d * 1.6) px(fx + x, ly + 1 + y, glow);
          }
      }

      // Stand: back wall and tier lines.
      const top = Math.floor(H * 0.56);
      const tier = pack(palette.line, 0.8);
      for (let x = 0; x < W; x++) px(x, top - 2, tier);
      for (let y = top + 19; y < H; y += 20) for (let x = 0; x < W; x += 2) px(x, y + 4, tier);

      // Mexican wave.
      if (now > nextWave && wave.speed === 0) wave = { x: -10, speed: 60 + rand() * 30 };
      if (wave.speed) {
        wave.x += wave.speed / FPS;
        if (wave.x > W + 10) {
          wave = { x: -100, speed: 0 };
          nextWave = now + 14000 + rand() * 16000;
        }
      }

      // Fans.
      const k = palette.light ? 0.6 : 0.8;
      for (const f of fans) {
        const depth = 0.45 + 0.55 * ((f.y - top) / Math.max(1, H - top)); // back rows darker
        const shirt = pack(palette.shirts[f.shirt], k * DIM * depth * 1.6);
        const skin = pack(palette.skins[f.skin], k * DIM * depth * 1.4);
        const inWave = wave.speed > 0 && Math.abs(f.x - wave.x) < 5;
        const excited = cheering && f.bounce > 0.15;
        const bob = groaning ? 1 : inWave || excited ? -1 : Math.sin(t * f.speed + f.phase) > 0.85 ? -1 : 0;
        const y = f.y + bob;
        px(f.x, y, skin);
        px(f.x, y + 1, shirt);
        px(f.x + 1, y + 1, shirt);
        px(f.x, y + 2, shirt);
        px(f.x + 1, y + 2, shirt);
        if (inWave || (excited && Math.sin(t * 9 + f.phase) > 0)) {
          px(f.x - 1, y - 1, skin);
          px(f.x + 2, y - 1, skin);
        }
      }

      // Flags waving on poles.
      for (const fl of flags) {
        const a = pack(palette.shirts[fl.a], DIM * 1.6);
        const b = pack(palette.shirts[fl.b], DIM * 1.6);
        const p = pack(palette.dim, DIM * 1.6);
        for (let y = 0; y < 7; y++) px(fl.x, fl.y - y, p);
        for (let x = 1; x <= 6; x++) {
          const wobble = Math.round(Math.sin(t * 3 + fl.phase + x * 0.7));
          for (let y = 0; y < 4; y++) px(fl.x + x, fl.y - 6 + y + wobble, y < 2 ? a : b);
        }
      }

      // Camera flashes.
      const rate = cheering ? 0.9 : 0.06;
      if (fans.length && rand() < rate) {
        for (let i = 0; i < (cheering ? 3 : 1); i++) {
          const f = fans[Math.floor(rand() * fans.length)];
          flashes.push({ x: f.x, y: f.y - 1, life: 3 });
        }
      }
      const white = pack([255, 255, 255], palette.light ? 0.6 : 0.9);
      flashes = flashes.filter((fl) => {
        px(fl.x, fl.y, white);
        if (fl.life === 3) {
          px(fl.x - 1, fl.y, white);
          px(fl.x + 1, fl.y, white);
          px(fl.x, fl.y - 1, white);
          px(fl.x, fl.y + 1, white);
        }
        return --fl.life > 0;
      });

      ctx.putImageData(img, 0, 0);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      draw(now);
    };

    const onResize = () => {
      setup();
      draw(performance.now());
    };
    const onCrowd = (e: Event) => {
      const mood = (e as CustomEvent<CrowdMood>).detail;
      const now = performance.now();
      if (mood === "cheer") {
        cheerUntil = now + 1800;
        if (wave.speed === 0) wave = { x: -10, speed: 110 };
      } else groanUntil = now + 1200;
      if (reduced) draw(now);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) raf = requestAnimationFrame(loop);
    };
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      draw(performance.now());
    });

    setup();
    draw(performance.now());
    if (!reduced) raf = requestAnimationFrame(loop);
    window.addEventListener("resize", onResize);
    window.addEventListener(CROWD_EVENT, onCrowd);
    document.addEventListener("visibilitychange", onVisibility);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener(CROWD_EVENT, onCrowd);
      document.removeEventListener("visibilitychange", onVisibility);
      themeObserver.disconnect();
    };
  }, [enabled, reduced]);

  if (!enabled) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pixelated pointer-events-none fixed inset-0 -z-10 size-full"
      style={{ maskImage: "linear-gradient(to bottom, rgb(0 0 0 / 0.9), rgb(0 0 0 / 0.35) 45%, rgb(0 0 0 / 0.55) 70%, black)" }}
    />
  );
}
