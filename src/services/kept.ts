import { useCallback, useSyncExternalStore } from "react";

/** What a person left half done on a screen. Lives in memory: it survives leaving the screen, not closing the app. */
const memory = new Map<string, unknown>();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

const read = <T,>(key: string, initial: T | (() => T)): T => {
  if (!memory.has(key)) memory.set(key, typeof initial === "function" ? (initial as () => T)() : initial);
  return memory.get(key) as T;
};

/** Like useState, for things that must still be there on the way back. */
export function useKept<T>(key: string, initial: T | (() => T)): [T, (next: T | ((old: T) => T)) => void] {
  const value = useSyncExternalStore(subscribe, () => read(key, initial));
  const set = useCallback((next: T | ((old: T) => T)) => {
    memory.set(key, typeof next === "function" ? (next as (old: T) => T)(memory.get(key) as T) : next);
    for (const f of listeners) f();
  }, [key]);
  return [value, set];
}

/** Leaves something ready on a screen the person is about to see. */
export const keepFor = (key: string, value: unknown): void => { memory.set(key, value); for (const f of listeners) f(); };

/** On signing out, nothing half done reaches the next person. */
export const forgetKept = (): void => memory.clear();
