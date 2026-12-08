"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useProgress } from "@/lib/progress";
import { useSettings, type Background, type MotionPref, type Settings } from "@/lib/settings";
import { canInstall, isIos, isStandalone, promptInstall, subscribeInstall } from "@/lib/install";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { haptics } from "@/lib/haptics";
import { BoxTitle, Frame } from "./Box";
import { Button } from "./Button";

/** Install the app to the home screen: the browser's prompt where there is one, instructions where there isn't. */
function InstallRow() {
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  const standalone = useSyncExternalStore(() => () => {}, isStandalone, () => false);
  if (standalone) return null;
  return (
    <section className="flex flex-col gap-2">
      <BoxTitle>APP</BoxTitle>
      <Frame as="div" className="flex flex-col gap-2 p-3">
        {installable ? (
          <Button variant="gold" block className="min-h-14 text-base" onClick={() => void promptInstall()}>
            INSTALL BALL KNOWLEDGE ⬇
          </Button>
        ) : (
          <p className="text-sm text-ink-dim">
            {isIos() ? "Install it: tap Share, then “Add to Home Screen”." : "Install it from your browser menu: “Install app” or “Add to Home screen”."}
          </p>
        )}
        <p className="text-[11px] text-ink-dim">Opens full screen like an app, and works offline once you&apos;ve played.</p>
      </Frame>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 px-3 py-2">
      <div className="flex flex-col">
        <span className="text-sm font-bold tracking-[0.08em] uppercase">{label}</span>
        {hint && <span className="text-xs text-ink-dim">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

/** [ON ]/[OFF] terminal toggle. */
function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onPointerDown={() => {
        sfx.unlock();
        sfx.tap();
        haptics.tap();
      }}
      onClick={() => onChange(!on)}
      className="flex h-12 shrink-0 items-center border border-line font-display text-[22px] leading-none"
    >
      <span className={`flex h-full w-14 items-center justify-center ${on ? "bg-pitch text-on-accent" : "text-line"}`}>ON</span>
      <span className={`flex h-full w-14 items-center justify-center ${!on ? "bg-ink-dim text-bg" : "text-line"}`}>OFF</span>
    </button>
  );
}

function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-12 shrink-0 border border-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`flex min-w-14 items-center justify-center px-2 font-display text-[22px] leading-none ${
            o.value === value ? "bg-pitch text-on-accent" : "text-ink-dim hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel() {
  const s = useSettings();
  const reset = useProgress((p) => p.reset);
  const [confirming, setConfirming] = useState(false);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => s.set(k, v);

  return (
    <div className="flex flex-col gap-6">
      <InstallRow />

      <section className="flex flex-col gap-2">
        <BoxTitle>PLAYERS</BoxTitle>
        <Frame as="div" className="divide-y divide-line">
          <Row label="Famous players only" hint={s.famousOnly ? "About 600 players every fan knows" : "Deep cuts: 15,000 players"}>
            <Toggle label="Famous players only" on={s.famousOnly} onChange={(v) => set("famousOnly", v)} />
          </Row>
        </Frame>
      </section>

      <section className="flex flex-col gap-2">
        <BoxTitle>DISPLAY</BoxTitle>
        <Frame as="div" className="divide-y divide-line">
          <Row label="Theme" hint="Pitch-night or paper">
            <Choice
              label="Theme"
              value={s.theme}
              onChange={(v) => set("theme", v)}
              options={[
                { value: "dark", label: "DARK" },
                { value: "light", label: "LIGHT" },
              ]}
            />
          </Row>
          <Row label="Background" hint="What plays behind everything">
            <Choice<Background>
              label="Background"
              value={s.background}
              onChange={(v) => set("background", v)}
              options={[
                { value: "video", label: "VIDEO" },
                { value: "stadium", label: "CROWD" },
                { value: "off", label: "OFF" },
              ]}
            />
          </Row>
          <Row label="CRT scanlines" hint="Old-monitor look">
            <Toggle label="CRT scanlines" on={s.crt} onChange={(v) => set("crt", v)} />
          </Row>
          <Row label="Motion" hint="Rolls and flashes">
            <Choice<MotionPref>
              label="Motion"
              value={s.motion}
              onChange={(v) => set("motion", v)}
              options={[
                { value: "system", label: "AUTO" },
                { value: "full", label: "FULL" },
                { value: "reduce", label: "LESS" },
              ]}
            />
          </Row>
        </Frame>
      </section>

      <section className="flex flex-col gap-2">
        <BoxTitle>FEEDBACK</BoxTitle>
        <Frame as="div" className="divide-y divide-line">
          <Row label="Sound" hint="8-bit bleeps">
            <Toggle
              label="Sound"
              on={s.sound}
              onChange={(v) => {
                set("sound", v);
                if (v) queueMicrotask(() => sfx.correct());
              }}
            />
          </Row>
          <Row label="Meme sounds" hint="Voice clips on results">
            <Toggle
              label="Meme sounds"
              on={s.memes && s.sound}
              onChange={(v) => {
                set("memes", v);
                if (v) {
                  if (!s.sound) set("sound", true);
                  queueMicrotask(() => meme.result(true));
                } else meme.stop();
              }}
            />
          </Row>
          <Row label="Haptics" hint="Vibration on Android">
            <Toggle
              label="Haptics"
              on={s.haptics}
              onChange={(v) => {
                set("haptics", v);
                if (v) queueMicrotask(() => haptics.success());
              }}
            />
          </Row>
        </Frame>
      </section>

      <section className="flex flex-col gap-2">
        <BoxTitle>DATA</BoxTitle>
        <Frame as="div" className="flex flex-col gap-3 px-3 py-3">
          <p className="text-xs text-ink-dim">Everything is stored on this device only. Nothing is uploaded.</p>
          {confirming ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="border-red text-red"
                onClick={() => {
                  reset();
                  setConfirming(false);
                  sfx.bust();
                }}
              >
                YES, WIPE IT
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                CANCEL
              </Button>
            </div>
          ) : (
            <Button onClick={() => setConfirming(true)}>RESET STATS &amp; STREAKS</Button>
          )}
        </Frame>
      </section>

      <nav className="flex justify-center gap-6 text-xs tracking-[0.14em] text-ink-dim">
        <Link href="/stats" className="inline-flex min-h-11 items-center hover:text-ink">
          STATS
        </Link>
        <Link href="/about" className="inline-flex min-h-11 items-center hover:text-ink">
          ABOUT
        </Link>
      </nav>
    </div>
  );
}
