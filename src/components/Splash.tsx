import { LogoMark, Wordmark } from "./Pixel";

/**
 * The first thing you see: the logo and a loading bar. Rendered on the server,
 * so it paints instantly; <SplashDone> fades it out once the player data is in.
 * If JavaScript never runs, CSS hides it after a few seconds anyway.
 */
export function Splash() {
  return (
    <div id="splash" aria-hidden className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-bg">
      <span className="splash-logo">
        <LogoMark scale={8} />
      </span>
      <Wordmark scale={3} stacked cursor={false} className="items-center" />
      <span className="relative h-3 w-48 overflow-hidden border-2 border-line">
        <span className="splash-bar absolute inset-y-0 left-0 bg-pitch" />
      </span>
      <span className="text-[11px] tracking-[0.2em] text-ink-dim">LOADING THE SQUAD…</span>
    </div>
  );
}
