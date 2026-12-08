import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { PixelText } from "@/components/Pixel";
import { StatsPanel } from "@/components/StatsPanel";

export const metadata: Metadata = { title: "Stats" };

export default function StatsPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-6 pb-10 lg:pt-12">
      <PixelText text="STATS" scale={3} />
      <ClientOnly fallback={<div className="min-h-[520px]" />}>
        <StatsPanel />
      </ClientOnly>
    </div>
  );
}
