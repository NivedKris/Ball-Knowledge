"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { utcDateKey } from "@/engine/seed";
import { currentStreak, useProgress } from "@/lib/progress";
import { ClientOnly } from "./ClientOnly";
import { LogoMark, Sprite, Wordmark } from "./Pixel";

const subscribeDay = (cb: () => void) => {
  const id = setInterval(cb, 60_000);
  return () => clearInterval(id);
};

function Streak() {
  const dailies = useProgress((s) => s.dailies);
  const today = useSyncExternalStore(subscribeDay, () => utcDateKey(Date.now()), () => "");
  const streak = currentStreak(dailies, today);
  return (
    <Link
      href="/stats"
      className="inline-flex h-12 items-center gap-1 px-1 text-ink-dim hover:text-ink"
      aria-label={`Daily streak: ${streak} ${streak === 1 ? "day" : "days"}`}
    >
      <Sprite name="flame" scale={1.25} className={streak > 0 ? "" : "opacity-40 grayscale"} />
      <span className="font-display text-[26px] leading-none tabular">{streak}</span>
    </Link>
  );
}

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 pt-[env(safe-area-inset-top)] backdrop-blur-[2px]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between pr-1 pl-4 lg:h-16 lg:pr-4 lg:pl-8">
        <Link href="/" className="flex h-12 items-center gap-3" aria-label="Ball Knowledge home">
          <LogoMark scale={1.5} />
          <Wordmark scale={1.5} cursor={false} className="max-[359px]:hidden" />
        </Link>
        <div className="flex items-center">
          <ClientOnly fallback={<span className="inline-block h-12 w-[60px]" />}>
            <Streak />
          </ClientOnly>
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            className={`inline-flex size-12 items-center justify-center hover:text-ink ${path === "/settings" ? "text-pitch" : "text-ink-dim"}`}
          >
            <span aria-hidden className="font-display text-[26px] leading-none">
              ≡
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
