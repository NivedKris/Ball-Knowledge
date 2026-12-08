import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { PlayScreen } from "@/components/PlayScreen";
import { MODES_BY_ID, PLAYABLE, displayTitle } from "@/modes/catalogue";

export function generateStaticParams() {
  return [...PLAYABLE].map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/play/[id]">): Promise<Metadata> {
  const { id } = await params;
  return MODES_BY_ID[id] ? { title: displayTitle(id) } : {};
}

/** Reads the route param inside Suspense so navigation into a mode stays instant. */
async function Play({ params }: { params: PageProps<"/play/[id]">["params"] }) {
  const { id } = await params;
  if (!MODES_BY_ID[id] || !PLAYABLE.has(id)) notFound();
  return (
    <ClientOnly fallback={<div className="flex-1" />}>
      <PlayScreen modeId={id} />
    </ClientOnly>
  );
}

export default function PlayPage({ params }: PageProps<"/play/[id]">) {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <Play params={params} />
    </Suspense>
  );
}
