import type { Metadata } from "next";
import { TIERS } from "@/assets/pixels";
import { BoxTitle, Frame } from "@/components/Box";
import { Lockup, Sprite } from "@/components/Pixel";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-6 pb-10 text-[15px] lg:pt-12">
      <Lockup scale={2} />
      <p>
        Short football challenges for a group of friends. Three dailies a day that are the same for everyone, plus
        unlimited free play. Every run ends in a card you can share.
      </p>

      <section className="flex flex-col gap-2">
        <BoxTitle>FAIR RANDOMNESS</BoxTitle>
        <p className="text-ink-dim">
          Every spin comes from a seeded generator. The daily seed is the UTC date, so everyone gets the same run.
          Free-play runs show their seed, and <span className="text-ink">/play/mode?seed=abc123</span> replays any run
          exactly.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <BoxTitle>RARITY LADDER</BoxTitle>
        <Frame as="div" className="divide-y divide-line">
          {TIERS.map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-3 py-2">
              <Sprite name={t.sprite} scale={2} />
              <span className="flex-1 font-bold uppercase">{t.name}</span>
              <span className="font-display text-[22px] leading-none text-gold tabular">{t.points}</span>
            </div>
          ))}
        </Frame>
      </section>

      <section className="flex flex-col gap-2">
        <BoxTitle>PRIVACY</BoxTitle>
        <p className="text-ink-dim">No accounts, no tracking. Stats and streaks live on your device only.</p>
      </section>

      <p className="text-xs text-ink-dim">Private fan project. Not endorsed by or affiliated with EA or its licensors.</p>
    </div>
  );
}
