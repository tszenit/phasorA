import type { Expectation, MetricId } from "./chat/types";
import { store } from "./demo";

const KEY = "phasora.notebook";
export interface Entry { id: string; at: number; experiment: string; metric: MetricId; expect: Expectation; first: number; last: number; held: boolean }

export const readNotebook = (): Entry[] => {
  const v = store.get<unknown>(KEY, []);
  return Array.isArray(v) ? v.filter((e): e is Entry => !!e && typeof e.id === "string" && typeof e.experiment === "string" && Number.isFinite(e.first) && Number.isFinite(e.last)).slice(0, 200) : [];
};
export const writeNotebook = (list: Entry[]): void => { store.set(KEY, list.slice(0, 200)); };

const cell = (v: string | number | boolean) => {
  const s = String(v);
  // A leading = + - @ would run as a formula in a spreadsheet
  const safe = typeof v === "string" && /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (list: Entry[]): string =>
  [["date", "experiment", "metric", "prediction", "first", "last", "held"], ...list.map((e) => [new Date(e.at).toISOString(), e.experiment, e.metric, e.expect, e.first, e.last, e.held])].map((r) => r.map(cell).join(",")).join("\n");
