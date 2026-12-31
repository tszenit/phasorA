import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, normalizeBio, normalizeMri, normalizeNeuro } from "../data/parameters";
import type { AppState, Params } from "./types";

type Field = number | string | boolean;
type Spec = Record<string, readonly string[] | "number" | "boolean">;

const MRI_SPEC: Spec = {
  anatomy: ["brain", "cardiac"], sequence: ["se", "gre", "bssfp"], b0: "number", tr: "number", te: "number", flip: "number", slice: "number",
  averages: "number", matrix: "number", r: "number", trajectory: ["cartesian", "poisson", "radial", "spiral"],
  motion: ["none", "respiratory", "rigid"], motionAmp: "number", correction: ["off", "gated", "nonrigid"], lambda: "number",
};
const NEURO_SPEC: Spec = {
  lowCut: "number", highCut: "number", notch: "number", eog: "number", emg: "number", ica: "boolean", intent: ["left", "right", "rest"], erd: "number",
};
const BIO_SPEC: Spec = {
  organ: ["heart", "lung"], modulus: "number", load: "number", viscosity: "number", fiber: "number", logLambda: "number", nu: "number",
  contractility: "number", preload: "number", vt: "number", peep: "number", rr: "number", aeration: "number",
};
const SPECS = { mri: MRI_SPEC, neuro: NEURO_SPEC, bio: BIO_SPEC } as const;
const DEFAULTS: Params = { mri: DEFAULT_MRI, neuro: DEFAULT_NEURO, bio: DEFAULT_BIO };

export const isParam = (kind: keyof Params, key: string): boolean => Object.hasOwn(SPECS[kind], key);

const encode = (v: Field) => (typeof v === "number" ? String(Number(v.toFixed(5))) : typeof v === "boolean" ? (v ? "1" : "0") : v);

/** Reads only declared keys with valid values; anything else falls back to the default. */
export function decodeParams<K extends keyof Params>(kind: K, source: Record<string, unknown>): Params[K] {
  const out: Record<string, Field> = { ...(DEFAULTS[kind] as unknown as Record<string, Field>) };
  for (const [key, rule] of Object.entries(SPECS[kind])) {
    const raw = source[key];
    if (raw === undefined || raw === null || raw === "") continue;
    if (rule === "number") {
      const v = Number(raw);
      if (Number.isFinite(v)) out[key] = v;
    } else if (rule === "boolean") out[key] = raw === true || raw === "1";
    else if (rule.includes(String(raw))) out[key] = String(raw);
  }
  const fix = { mri: normalizeMri, neuro: normalizeNeuro, bio: normalizeBio }[kind] as unknown as (p: unknown) => Params[K];
  return fix(out);
}

/** The active discipline is written in full, so links keep their meaning if defaults change. */
export function toQuery(s: AppState): string {
  const q = new URLSearchParams({ view: s.view, d: s.discipline, level: String(s.level), lang: s.lang });
  for (const kind of ["mri", "neuro", "bio"] as const) {
    const p = s.params[kind] as unknown as Record<string, Field>;
    const base = DEFAULTS[kind] as unknown as Record<string, Field>;
    for (const key of Object.keys(SPECS[kind])) if (kind === s.discipline || p[key] !== base[key]) q.set(kind === s.discipline ? key : `${kind}.${key}`, encode(p[key]));
  }
  q.set("method", s.method);
  if (s.viewMode === "secondary") q.set("mode", "secondary");
  if (s.errorMap) q.set("error", "1");
  if (s.scenario) q.set("scenario", s.scenario);
  if (s.view === "learn" && s.lesson) q.set("lesson", s.lesson);
  return q.toString();
}

const oneOf = <T extends string>(v: string | null, options: readonly T[]): T | undefined => options.find((o) => o === v);

export function fromQuery(search: string): Partial<AppState> {
  const q = new URLSearchParams(search);
  if (![...q.keys()].length) return {};
  const discipline = oneOf(q.get("d"), ["mri", "neuro", "bio"] as const) ?? "mri";
  const read = <K extends keyof Params>(kind: K) =>
    decodeParams(kind, Object.fromEntries(Object.keys(SPECS[kind]).map((k) => [k, q.get(kind === discipline ? k : `${kind}.${k}`)])));
  const out: Partial<AppState> = { discipline, params: { mri: read("mri"), neuro: read("neuro"), bio: read("bio") } };
  const view = oneOf(q.get("view"), ["home", "guides", "visit", "exams", "account", "chat", "learn", "lab", "models", "applications"] as const);
  out.view = view ?? "lab"; // links made before the chat existed point at the Lab
  const lang = oneOf(q.get("lang"), ["en", "es", "de"] as const);
  if (lang) out.lang = lang;
  const level = Number(q.get("level"));
  if (level === 1 || level === 2 || level === 3) out.level = level;
  const method = oneOf(q.get("method"), ["zf", "cs", "ai"] as const);
  if (method) out.method = method;
  out.viewMode = q.get("mode") === "secondary" ? "secondary" : "primary";
  out.errorMap = q.get("error") === "1";
  out.scenario = q.get("scenario");
  out.lesson = q.get("lesson");
  return out;
}
