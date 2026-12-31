import type { BioParams, Organ } from "../engines/biomech/types";
import type { Anatomy, MriParams, SequenceType } from "../engines/mri/types";
import type { NeuroParams } from "../engines/neuro/types";

export interface Range { min: number; max: number; step: number; digits: number; unit: string; log?: boolean }

const range = (min: number, max: number, step: number, digits: number, unit = "", log = false): Range => ({ min, max, step, digits, unit, log });

export const FIELD_OPTIONS = [0.05, 0.55, 1.5, 3] as const;
export const MATRIX_OPTIONS = [64, 128, 192, 256] as const;

export const mriRange = (key: "tr" | "te" | "flip" | "slice" | "averages" | "r" | "motionAmp" | "lambda" | "b0", sequence: SequenceType): Range => {
  switch (key) {
    case "tr":
      return sequence === "se" ? range(300, 8000, 50, 0, "ms") : sequence === "gre" ? range(16, 1000, 2, 0, "ms") : range(3.2, 8, 0.1, 1, "ms");
    case "te":
      return sequence === "se" ? range(12, 200, 1, 0, "ms") : sequence === "gre" ? range(5, 60, 1, 0, "ms") : range(1.6, 4, 0.05, 2, "ms");
    case "flip":
      return range(5, 90, 1, 0, "°");
    case "slice":
      return range(2, 10, 0.5, 1, "mm");
    case "averages":
      return range(1, 16, 1, 0);
    case "r":
      return range(1, 8, 0.5, 1, "×");
    case "motionAmp":
      return range(0, 20, 0.5, 1, "mm");
    case "lambda":
      return range(0.0003, 0.1, 0.0001, 4, "", true);
    case "b0":
      return range(0.05, 3, 0.05, 2, "T");
  }
};

export const NEURO_RANGE = {
  lowCut: range(0.1, 12, 0.1, 1, "Hz"),
  highCut: range(15, 95, 1, 0, "Hz"),
  eog: range(0, 200, 5, 0, "µV"),
  emg: range(0, 40, 1, 0, "µV"),
  erd: range(0, 0.9, 0.05, 2),
} as const;

export const BIO_RANGE = {
  modulus: range(5, 150, 1, 0, "kPa"),
  load: range(0.5, 16, 0.1, 1, "kPa"),
  viscosity: range(0, 20, 0.5, 1, "kPa·s"),
  fiber: range(0, 80, 1, 0, "°"),
  logLambda: range(-4, 2, 0.5, 1),
  nu: range(0.3, 0.495, 0.005, 3),
  contractility: range(0.8, 5, 0.1, 1, "mmHg/mL"),
  preload: range(4, 24, 0.5, 1, "mmHg"),
  vt: range(4, 12, 0.5, 1, "mL/kg"),
  peep: range(0, 20, 1, 0, "cmH₂O"),
  rr: range(8, 35, 1, 0, "/min"),
  aeration: range(0.2, 1, 0.05, 2),
} as const;

export type Protocol = "t1" | "t2" | "pd" | "cine" | "blackblood";
export const PROTOCOLS: Record<Protocol, { anatomy: Anatomy[]; patch: Partial<MriParams> }> = {
  t1: { anatomy: ["brain"], patch: { sequence: "se", tr: 600, te: 14, flip: 90 } },
  t2: { anatomy: ["brain"], patch: { sequence: "se", tr: 4000, te: 90, flip: 90 } },
  pd: { anatomy: ["brain"], patch: { sequence: "gre", tr: 400, te: 6, flip: 20 } },
  cine: { anatomy: ["cardiac"], patch: { sequence: "bssfp", tr: 4, te: 2, flip: 60 } },
  blackblood: { anatomy: ["cardiac"], patch: { sequence: "se", tr: 1200, te: 60, flip: 90 } },
};

export const DEFAULT_MRI: MriParams = {
  anatomy: "brain", sequence: "se", b0: 1.5, tr: 4000, te: 90, flip: 90, slice: 5, averages: 1, matrix: 256,
  r: 4, trajectory: "poisson", motion: "none", motionAmp: 6, correction: "off", lambda: 0.003,
};
export const DEFAULT_NEURO: NeuroParams = { lowCut: 1, highCut: 45, notch: 50, eog: 90, emg: 8, ica: true, intent: "left", erd: 0.6 };
export const DEFAULT_BIO: BioParams = {
  organ: "heart", modulus: 40, load: 4, viscosity: 3, fiber: 60, logLambda: -1, nu: 0.48,
  contractility: 2.4, preload: 10, vt: 6, peep: 8, rr: 18, aeration: 1,
};
/** Tissue defaults applied when the organ changes. */
export const ORGAN_PATCH: Record<Organ, Partial<BioParams>> = { heart: { modulus: 40 }, lung: { modulus: 15 } };

const clamp = (v: number, r: Range) => Math.min(r.max, Math.max(r.min, v));
const nearest = (v: number, options: readonly number[]) => options.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

/** Keeps every protocol physically realisable. */
export function normalizeMri(p: MriParams): MriParams {
  const q = { ...p };
  q.tr = clamp(q.tr, mriRange("tr", q.sequence));
  if (q.sequence === "bssfp") q.te = q.tr / 2;
  else {
    q.te = clamp(q.te, mriRange("te", q.sequence));
    q.te = Math.min(q.te, q.tr - (q.sequence === "se" ? 12 : 10));
  }
  if (q.sequence === "se") q.flip = 90;
  q.flip = clamp(q.flip, mriRange("flip", q.sequence));
  for (const k of ["slice", "r", "motionAmp", "lambda", "b0"] as const) q[k] = clamp(q[k], mriRange(k, q.sequence));
  q.averages = Math.round(clamp(q.averages, mriRange("averages", q.sequence)));
  q.matrix = nearest(q.matrix, MATRIX_OPTIONS);
  if (q.motion === "respiratory" && q.anatomy === "brain") q.motion = "rigid";
  if (q.motion === "rigid" && q.anatomy === "cardiac") q.motion = "respiratory";
  return q;
}

export function normalizeNeuro(p: NeuroParams): NeuroParams {
  const q = { ...p };
  for (const k of ["lowCut", "highCut", "eog", "emg", "erd"] as const) q[k] = clamp(q[k], NEURO_RANGE[k]);
  q.highCut = Math.max(q.highCut, q.lowCut + 5);
  q.notch = nearest(q.notch, [0, 50, 60]) as NeuroParams["notch"];
  return q;
}

export function normalizeBio(p: BioParams): BioParams {
  const q = { ...p };
  for (const k of Object.keys(BIO_RANGE) as (keyof typeof BIO_RANGE)[]) q[k] = clamp(q[k], BIO_RANGE[k]);
  return q;
}
