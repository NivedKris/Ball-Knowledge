"use client";

import { SITE_URL } from "@/config";

/**
 * Share an image card + text. Uses the Web Share API with a file where the
 * browser supports it (Android Chrome, iOS Safari), so the card can go straight
 * to Instagram Stories or WhatsApp. Falls back to copying the text.
 */
export async function shareRun({
  cardUrl,
  text,
  filename,
}: {
  cardUrl: string;
  text: string;
  filename: string;
}): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      const res = await fetch(cardUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return "shared";
      }
      await navigator.share({ text });
      return "shared";
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
  }
  return (await copyText(text)) ? "copied" : "failed";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function absoluteUrl(path: string): string {
  if (typeof window !== "undefined") return new URL(path, window.location.origin).toString();
  return new URL(path, SITE_URL).toString();
}
