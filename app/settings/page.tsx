import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { PixelText } from "@/components/Pixel";
import { SettingsPanel } from "@/components/SettingsPanel";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-6 pb-10 lg:pt-12">
      <PixelText text="SETTINGS" scale={3} />
      <ClientOnly fallback={<div className="min-h-[560px]" />}>
        <SettingsPanel />
      </ClientOnly>
    </div>
  );
}
