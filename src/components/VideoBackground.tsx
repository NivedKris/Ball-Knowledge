"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/motion";
import { useSettings } from "@/lib/settings";

export const BACKGROUND_VIDEO = "https://cdn.jsdelivr.net/gh/NivedKris/cdn@main/background.mp4";

/**
 * The looping background video, dimmed into the page colour so text stays
 * readable. Off for reduced motion and data saver; pauses when the tab is hidden.
 */
export function VideoBackground() {
  const on = useSettings((s) => s.background === "video");
  const reduced = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const saveData = typeof navigator !== "undefined" && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const show = on && !reduced && !saveData;

  useEffect(() => {
    if (!show) return;
    const v = ref.current;
    if (!v) return;
    const onVis = () => (document.hidden ? v.pause() : void v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    void v.play().catch(() => {});
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [show]);

  if (!show) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      <video
        ref={ref}
        src={BACKGROUND_VIDEO}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        onCanPlay={() => setReady(true)}
        data-ready={ready ? "1" : undefined}
        className="bg-video size-full scale-110 object-cover blur-[2px] md:scale-100 md:object-contain md:[mask-image:radial-gradient(closest-side,black_50%,transparent_96%)]"
      />
      {/* A gradient so the header and the bottom buttons sit on calmer ground. */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--bg)_0%,transparent_22%,transparent_70%,var(--bg)_100%)] opacity-80" />
    </div>
  );
}
