import Link from "next/link";
import type { SpriteName } from "@/assets/pixels";
import { ClientOnly } from "@/components/ClientOnly";
import { Sprite } from "@/components/Pixel";
import { TodayCard, TodayCardSkeleton } from "@/components/TodayCard";
import { SHELVES, tiles } from "@/modes/catalogue";

const ICON: Record<string, SpriteName> = {
  "ballon-dor": "goldball",
  goals: "ball",
  career: "boot",
  trophies: "trophy",
  ucl: "ucl",
  caps: "shirt",
  "goals-target": "flame",
  "higher-lower": "star",
  "who-are-ya": "whistle",
  "career-path": "boot",
  "career-choice": "dice",
  "career-legend": "star",
  grid: "shirt",
  "both-rivals": "redcard",
  "blind-rank": "lock",
  "chaos-xi": "dice",
  "worst-xi": "redcard",
  "tallest-xi": "star",
  "blind-draft": "shirt",
  "keep-ditch": "boot",
  "beat-the-goat": "goldboot",
  "draft-duel": "whistle",
  "hl-duel": "flame",
  "grid-duel": "redcard",
  "best-xi": "goldball",
  "grid-easy": "shirt",
  "grid-spin": "dice",
  "odd-one-out": "whistle",
  "combined-xi": "shirt",
  top: "trophy",
  wordle: "lock",
  connections: "star",
  timeline: "boot",
  "name-five": "flame",
  shootout: "goldboot",
  "pack-opening": "gem",
  bracket: "trophy",
  "tier-list": "star",
  "start-bench-sell": "redcard",
  "pixel-face": "star",
  "badge-guess": "shirt",
  "link-chain": "boot",
  "club-slot-xi": "shirt",
  "nation-xi": "worldcup",
  "derby-day": "flame",
  bingo: "dice",
  "bidding-war": "gem",
  "heads-up": "whistle",
  "imposter-party": "redcard",
  ceremony: "goldball",
  predict: "ball",
  "stat-king": "goldboot",
  alphabet: "lock",
  "emoji-player": "star",
  "season-sim": "trophy",
  "era-xi": "shirt",
  "letter-xi": "shirt",
  "retired-xi": "boot",
  "would-rather": "dice",
  "which-legend": "goldball",
  "guess-manager": "whistle",
  "manager-hl": "trophy",
  "club-hl": "flame",
  "stadium-guess": "star",
  "trophy-cabinet": "trophy",
  "manager-career": "boot",
  "last-night-xi": "shirt",
  "name-squad": "whistle",
  "classic-table": "trophy",
  "my-card": "gem",
  "transfer-window": "goldboot",
  "my-career": "gem",
};

export default function Home() {
  const all = tiles();
  return (
    <div className="flex flex-col gap-10 px-4 pt-6 pb-12 lg:gap-14 lg:px-8 lg:pt-12">
      <ClientOnly fallback={<TodayCardSkeleton />}>
        <TodayCard />
      </ClientOnly>

      {SHELVES.map((shelf) => {
        const row = all.filter((t) => t.shelf === shelf.id);
        if (row.length === 0) return null;
        return (
          <section key={shelf.id} aria-label={shelf.label} className="flex flex-col gap-3">
            <h2 className="text-xs font-bold tracking-[0.16em] text-ink-dim">{shelf.label}</h2>
            <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
              {row.map((t) => (
                <li key={t.id} className="w-[42vw] max-w-[200px] shrink-0 snap-start lg:w-auto lg:max-w-none">
                  <Link
                    href={t.href}
                    className="group flex aspect-square flex-col justify-between border border-line bg-surface p-4 transition-[border-color,transform] hover:border-pitch active:translate-y-px lg:aspect-[4/3] lg:p-5"
                  >
                    <Sprite name={ICON[t.id] ?? "ball"} scale={2.5} />
                    <span className="text-[15px] leading-tight font-bold uppercase group-hover:text-pitch lg:text-lg">{t.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
