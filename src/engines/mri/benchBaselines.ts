import { Rng } from "../shared/rng";
import { DIAGNOSES, FAMILIES, type Answer, type BenchCase, type Changes, type Descriptors, type Diagnosis, type Family } from "./bench";

const KEYS = ["contrast", "roughness", "background", "structure", "edges", "detail"] as const satisfies readonly (keyof Descriptors)[];

/** Everything a baseline learned from the development cases. It never sees the public ones. */
export interface Fitted {
  /** Average description of a scan without faults */
  typical: Record<Family, Descriptors>;
  /** Usual value of each setting */
  usual: Record<Family, { r: number; averages: number; flip: number; te: number; lambda: number; matrix: number }>;
  /** Mean and spread of each description, relative to the usual scan */
  classes: Record<Diagnosis, { mean: number[]; sd: number[] }>;
}

const features = (d: Descriptors, ref: Descriptors): number[] =>
  KEYS.map((k) => (k === "contrast" || k === "structure" ? (d[k] - ref[k]) / (k === "contrast" ? 10 : 0.1) : Math.log((Math.abs(d[k]) + 0.1) / (Math.abs(ref[k]) + 0.1))));
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

export function fit(dev: BenchCase[]): Fitted {
  const per = <T,>(make: (f: Family) => T) => Object.fromEntries(FAMILIES.map((f) => [f, make(f)])) as Record<Family, T>;
  const typical = per((f) => {
    const own = dev.filter((c) => c.family === f && c.diagnosis === "none");
    return Object.fromEntries(KEYS.map((k) => [k, Number(mean(own.map((c) => c.descriptors[k])).toPrecision(3))])) as unknown as Descriptors;
  });
  const usual = per((f) => {
    const own = dev.filter((c) => c.family === f).map((c) => c.repaired);
    return { r: median(own.map((p) => p.r)), averages: median(own.map((p) => p.averages)), flip: median(own.map((p) => p.flip)), te: median(own.map((p) => p.te)), lambda: median(own.map((p) => p.lambda)), matrix: 256 };
  });
  const classes = Object.fromEntries(DIAGNOSES.map((d) => {
    const rows = dev.filter((c) => c.diagnosis === d).map((c) => features(c.descriptors, typical[c.family]));
    const m = KEYS.map((_, j) => mean(rows.map((r) => r[j])));
    return [d, { mean: m.map((x) => Number(x.toFixed(4))), sd: m.map((x, j) => Number(Math.max(0.15, Math.sqrt(mean(rows.map((r) => (r[j] - x) ** 2)))).toFixed(4))) }];
  })) as Fitted["classes"];
  return { typical, usual, classes };
}

/** A fault can only sit in a setting that is missing from the record. */
export const candidates = (c: Pick<BenchCase, "hidden">): Diagnosis[] => DIAGNOSES.filter((d) =>
  d === "none" || d === "motion" || (c.hidden as string[]).includes(d === "aliasing" ? "r" : d === "noise" ? "averages" : d.startsWith("lambda") ? "lambda" : d));

/** Puts the suspected setting back to its usual value. */
export function usualFix(d: Diagnosis, family: Family, f: Fitted): Changes {
  const u = f.usual[family];
  switch (d) {
    case "none": return {};
    case "motion": return { correction: "nonrigid" };
    case "aliasing": return { r: u.r };
    case "noise": return { averages: u.averages };
    case "lambda_high": case "lambda_low": return { lambda: u.lambda };
    case "flip": return { flip: u.flip };
    case "te": return { te: u.te };
    case "matrix": return { matrix: u.matrix };
  }
}

export const BASELINES = ["nothing", "random", "fixed", "statistical", "known"] as const;
export type Baseline = (typeof BASELINES)[number];

export function baselineAnswer(kind: Baseline, c: BenchCase, f: Fitted, index: number): Answer {
  const options = candidates(c);
  switch (kind) {
    case "nothing": return { diagnosis: "none", confidence: 0.12, changes: {} };
    case "random": {
      const d = options[Math.floor(new Rng(9000 + index).next() * options.length)];
      return { diagnosis: d, confidence: Number((1 / options.length).toFixed(3)), changes: usualFix(d, c.family, f) };
    }
    // The pair of changes that repaired most development cases
    case "fixed": return { diagnosis: "motion", confidence: 0.12, changes: { ...usualFix("lambda_high", c.family, f), ...usualFix(FIXED_PARTNER, c.family, f) } };
    case "statistical": {
      const x = features(c.descriptors, f.typical[c.family]);
      const logp = options.map((d) => f.classes[d].mean.reduce((s, m, j) => s - 0.5 * ((x[j] - m) / f.classes[d].sd[j]) ** 2 - Math.log(f.classes[d].sd[j]), 0));
      const top = Math.max(...logp);
      const p = logp.map((l) => Math.exp(l - top));
      const best = logp.indexOf(top);
      return { diagnosis: options[best], confidence: Number((1 / p.reduce((a, b) => a + b, 0)).toFixed(3)), changes: usualFix(options[best], c.family, f) };
    }
    case "known": return { diagnosis: c.diagnosis, confidence: 1, changes: usualFix(c.diagnosis, c.family, f) };
  }
}

/** Chosen on the development cases with `npm run bench -- tune`. */
export const FIXED_PARTNER: Diagnosis = "motion";
