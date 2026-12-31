import { isProfile, type Profile } from "../data/profiles";
import type { Lang, View } from "../store/types";

export type Platform = "ios" | "ipados" | "android" | "windows" | "web";
export type EntryStep = "welcome" | "account" | "space" | "plan" | "pay" | "ready";

/** A fixed state for screenshots and the device prototype. Nothing is read from or written to storage. */
export interface Demo { space?: Profile; view?: View; step?: EntryStep; platform?: Platform; lang?: Lang; name?: string }

const PREFIX = "phasora:";
function read(): Demo | null {
  if (typeof window === "undefined") return null;
  // The frame's name survives hosts that rewrite addresses; the hash serves plain links
  const raw = window.name.startsWith(PREFIX) ? window.name.slice(PREFIX.length) : location.hash.startsWith("#demo?") ? location.hash.slice(6) : null;
  if (raw === null) return null;
  const q = new URLSearchParams(raw);
  const one = <T extends string>(key: string, list: readonly T[]): T | undefined => list.find((v) => v === q.get(key));
  const space = q.get("space");
  return {
    space: isProfile(space) ? space : undefined,
    view: one("view", ["home", "guides", "visit", "chat", "learn", "lab", "models", "applications", "account"] as const),
    step: one("step", ["welcome", "account", "space", "plan", "pay", "ready"] as const),
    platform: one("platform", ["ios", "ipados", "android", "windows", "web"] as const),
    lang: one("lang", ["en", "es", "de"] as const),
  };
}
export const DEMO: Demo | null = read();

export function platform(): Platform {
  if (DEMO?.platform) return DEMO.platform;
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return "ios";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ipados";
  if (/Android/.test(ua)) return "android";
  const standalone = typeof matchMedia === "function" && matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)").matches;
  return /Windows/.test(ua) && standalone ? "windows" : "web";
}

/** Storage that tolerates sandboxed frames and stays silent in a demo. */
export const store = {
  get<T>(key: string, fallback: T): T {
    if (DEMO) return fallback;
    try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback; } catch { return fallback; }
  },
  set(key: string, value: unknown): void {
    if (DEMO) return;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: lasts for this visit */ }
  },
  drop(prefix: string): void {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k); } catch { /* storage blocked */ }
  },
};
