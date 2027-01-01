import { create } from "zustand";
import { readSymptoms } from "../services/chat/triage";
import { plain } from "../services/chat/safety";
import { store } from "../services/demo";
import { scrub } from "../services/exam/scrub";

/** What the person asked the app to remember. It stays on this device, and each item can be read, corrected and deleted. */
export interface MemoryItem { id: string; text: string; /** Said about their health: asked every time, and never used in other spaces */ health: boolean; at: number }

const KEY = "phasora.memory.1";
const MOST = 60;
export const LONGEST = 240;

interface MemoryStore {
  items: MemoryItem[];
  /** Off: nothing is saved and nothing is given to the model */
  on: boolean;
  setOn(on: boolean): void;
  add(text: string): MemoryItem | null;
  edit(id: string, text: string): void;
  /** Returns the way to undo it */
  remove(ids: string[]): () => void;
  /** Starts again from storage, after the account changed */
  reload(): void;
}

function load(): Pick<MemoryStore, "items" | "on"> {
  const s = store.get<{ on?: unknown; items?: unknown }>(KEY, {});
  const items = (Array.isArray(s.items) ? s.items : []).filter((x): x is MemoryItem => !!x && typeof x.id === "string" && typeof x.text === "string").map((x) => ({ id: x.id, text: x.text.slice(0, LONGEST), health: !!x.health, at: Number(x.at) || 0 }));
  return { items: items.slice(0, MOST), on: s.on !== false };
}

const HEALTH = /\b(alerg\w*|allerg\w*|embaraz\w*|pregnan\w*|schwanger\w*|diabet\w*|hipertens\w*|hypertens\w*|bluthochdruck|asma\w*|asthma\w*|cancer|krebs|epilep\w*|depres\w*|ansiedad|anxiety|angststorung|vih|hiv|marcapasos?|pacemaker|herzschrittmacher|implante?\w*|operad[oa]|operaron|cirugia|surgery|operiert|enferm\w*|disease|krank\w*|diagnos\w*|tratamiento|treatment|behandlung|remedios?|medicament\w*|medication|medicine|medikament\w*|pastillas?|pills?|tablett\w*|insulina?\w*|metformin\w*|losartan|dosis|\d+ ?mg|colesterol|cholesterol\w*|presion alta|tiroides|thyroid|schilddruse|celiac\w*|zoliakie|discapacidad|disability|behinderung|grupo sanguineo|blood type|blutgruppe|migran\w*|migraine)\b/;
export const isHealth = (text: string): boolean => HEALTH.test(plain(text)) || !!readSymptoms(text);
const SECRET = /\b(clave|contrasena|password|passwort|pin|cvv|tarjeta de (credito|debito)|credit card|kreditkarte|iban|cuenta corriente)\b/;
/** Passwords, cards and identity numbers have no place here, whoever asks. */
export const isSecret = (text: string): boolean => SECRET.test(plain(text)) || /\b(?:\d[ -]?){13,19}\b/.test(text) || scrub(text).removed > 0;

const key = (s: string) => plain(s).replace(/[^a-z0-9 ]/g, "").trim();
const STOP = new Set("que el la los las un una de del mi mis soy es me lo the a an my i am is that der die das ich bin mein meine dass en y".split(" "));
const words = (s: string) => key(s).split(" ").filter((w) => w.length > 1 && !STOP.has(w));
/** Items that say what the person names. */
export const findItems = (items: MemoryItem[], text: string): MemoryItem[] => {
  const want = words(text);
  if (!want.length) return [];
  return items.filter((i) => { const has = words(i.text); return want.every((w) => has.some((h) => h === w || (w.length > 4 && h.startsWith(w.slice(0, -1))))); });
};

export const useMemory = create<MemoryStore>()((set, get) => {
  const save = (patch: Partial<Pick<MemoryStore, "items" | "on">>) => { set(patch); const { items, on } = get(); store.set(KEY, { items, on }); };
  return {
    ...load(),
    setOn: (on) => save({ on }),
    add: (raw) => {
      const text = raw.replace(/\s+/g, " ").trim().slice(0, LONGEST);
      if (!text) return null;
      const same = get().items.find((i) => key(i.text) === key(text));
      if (same) return same;
      const item: MemoryItem = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text, health: isHealth(text), at: Date.now() };
      save({ items: [item, ...get().items].slice(0, MOST), on: true });
      return item;
    },
    edit: (id, raw) => {
      const text = raw.replace(/\s+/g, " ").trim().slice(0, LONGEST);
      if (text) save({ items: get().items.map((i) => (i.id === id ? { ...i, text, health: isHealth(text) } : i)) });
    },
    remove: (ids) => {
      const before = get().items;
      save({ items: before.filter((i) => !ids.includes(i.id)) });
      return () => { const now = get().items; save({ items: [...now, ...before.filter((i) => ids.includes(i.id) && !now.some((n) => n.id === i.id))].sort((a, b) => b.at - a.at) }); };
    },
    reload: () => set(load()),
  };
});
