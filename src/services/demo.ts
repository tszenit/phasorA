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
    view: one("view", ["home", "guides", "visit", "exams", "chat", "learn", "lab", "models", "applications", "account"] as const),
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

/** The browser's storage, or this visit's memory where the browser refuses it and in demos. */
const backend = ((): Pick<Storage, "getItem" | "setItem" | "removeItem"> & { keys(): string[] } => {
  try {
    if (!DEMO && typeof localStorage !== "undefined") {
      localStorage.setItem("phasora.probe", "1");
      localStorage.removeItem("phasora.probe");
      return { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v), removeItem: (k) => localStorage.removeItem(k), keys: () => Object.keys(localStorage) };
    }
  } catch { /* storage blocked */ }
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); }, keys: () => [...m.keys()] };
})();

const VAULT = "phasora.vault.1";
/** Belongs to the device, not to an account */
const SHARED = [VAULT, "phasora.lang"];
type Vault = Record<string, Record<string, string>>;

export const store = {
  get<T>(key: string, fallback: T): T {
    try { return (JSON.parse(backend.getItem(key) ?? "null") as T | null) ?? fallback; } catch { return fallback; }
  },
  /** False when there is no room left */
  set(key: string, value: unknown): boolean {
    try { backend.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  },
  /** Deletes everything of the open account. Other accounts of this device stay. */
  clear(): void {
    for (const k of backend.keys()) if (k.startsWith("phasora") && !SHARED.includes(k)) backend.removeItem(k);
  },
  /** Puts the open account away, so the next person does not see it. */
  putAway(account: string): void {
    const data: Record<string, string> = {};
    for (const k of backend.keys()) if (k.startsWith("phasora") && !SHARED.includes(k)) data[k] = backend.getItem(k) ?? "";
    const vault = store.get<Vault>(VAULT, {});
    store.clear(); // makes room before writing the copy
    if (!store.set(VAULT, { ...vault, [account]: data })) for (const [k, v] of Object.entries(data)) backend.setItem(k, v);
  },
  /** Brings an account of this device back. False when there is none. */
  takeOut(account: string): boolean {
    const { [account]: data, ...rest } = store.get<Vault>(VAULT, {});
    if (!data || typeof data !== "object") return false;
    store.clear();
    store.set(VAULT, rest);
    for (const [k, v] of Object.entries(data)) if (k.startsWith("phasora") && !SHARED.includes(k) && typeof v === "string") { try { backend.setItem(k, v); } catch { /* no room */ } }
    return true;
  },
};
