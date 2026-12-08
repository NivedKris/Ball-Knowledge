/** Rename the app by changing this one constant. */
export const APP_NAME = "Ball Knowledge";
export const APP_SHORT = "BK";
export const TAGLINE = "Football challenges for people with ball knowledge.";

/** Daily #1. The daily number shown on share cards counts from this UTC date. */
export const LAUNCH_DATE = "2026-12-07";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ball-knowledge.vercel.app";
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
