import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, ORGAN_PATCH } from "../../data/parameters";
import { formatNumber, type Dictionary } from "../../i18n";
import type { Setting } from "../../services/chat/types";
import type { Lang } from "../../store/types";

type Dict = Record<string, unknown>;
const UNIT: Record<string, string> = {
  b0: "T", tr: "ms", te: "ms", flip: "°", slice: "mm", motionAmp: "mm", averages: "×", lowCut: "Hz", highCut: "Hz", notch: "Hz", eog: "µV", emg: "µV",
  modulus: "kPa", load: "kPa", fiber: "°", contractility: "mmHg/mL", preload: "mmHg", vt: "mL/kg", peep: "cmH₂O", rr: "/min",
};
const GROUP: Record<string, string> = { anatomy: "anatomies", sequence: "sequences", trajectory: "trajectoriesShort", motion: "motions", correction: "corrections", intent: "targets", organ: "organs" };

const labels = (s: Setting, t: Dictionary): Dict => (s.discipline === "mri" ? t.mri : s.discipline === "neuro" ? t.neuro : t.bio) as unknown as Dict;
const SHORT: Record<string, string> = { b0: "B₀", r: "R", lambda: "λ", logLambda: "log λ", vt: "VT", tr: "TR", te: "TE" };

export const paramName = (s: Setting, key: string, t: Dictionary): string => SHORT[key] ?? String(labels(s, t)[key] ?? key).split(",")[0];

export function paramValue(s: Setting, key: string, t: Dictionary, lang: Lang): string {
  const v = (s.params as unknown as Dict)[key];
  if (typeof v === "boolean") return v ? "✓" : "✕";
  if (typeof v === "string") return String((labels(s, t)[GROUP[key]] as Dict | undefined)?.[v] ?? v);
  const digits = Math.min(4, (String(Number(Number(v).toFixed(4))).split(".")[1] ?? "").length);
  const unit = UNIT[key];
  return `${formatNumber(Number(v), digits, lang)}${unit ? (unit === "°" || unit === "×" || unit === "/min" ? unit : ` ${unit}`) : ""}`;
}

const HIDDEN = new Set(["organ", "anatomy", "logLambda"]);

/** Parameters that differ from another setting, or from the default protocol. */
export function differences(s: Setting, from?: Setting): string[] {
  const base = (from?.params ?? (s.discipline === "mri" ? DEFAULT_MRI : s.discipline === "neuro" ? DEFAULT_NEURO : { ...DEFAULT_BIO, ...ORGAN_PATCH[s.params.organ] })) as unknown as Dict;
  return Object.entries(s.params).filter(([k, v]) => !HIDDEN.has(k) && base[k] !== v).map(([k]) => k);
}

export function describe(s: Setting, t: Dictionary, lang: Lang, from?: Setting): string[] {
  const list = differences(s, from).filter((k) => !(k === "motionAmp" && s.discipline === "mri" && s.params.motion === "none")).map((k) => {
    const v = (s.params as unknown as Dict)[k];
    return typeof v === "string" ? paramValue(s, k, t, lang) : `${paramName(s, k, t)} ${paramValue(s, k, t, lang)}`;
  });
  if (s.discipline === "mri" && (!from || from.method !== s.method)) list.push(t.mri.methodsShort[s.method]);
  return list;
}

export const fieldOf = (s: Setting): "mri" | "neuro" | "heart" | "lung" => (s.discipline === "bio" ? s.params.organ : s.discipline);
