import { complexImage, plan } from "../shared/fft";
import { Rng } from "../shared/rng";
import { acquire, reconstruct } from "./mriEngine";
import { getPhantom } from "./phantom";
import { tissueSignal } from "./signal";
import { N, type MriParams, type Trajectory } from "./types";

/**
 * PhasorA-Bench: find the fault in an MRI protocol and repair it, checked by the simulator.
 * Pure and deterministic, so anyone can rebuild the same cases from the seed.
 */
export const BENCH_VERSION = "0.1";
export const PUBLIC_SEED = 2027;
export const DEV_SEED = 41;

export const FAULTS = ["aliasing", "motion", "noise", "flip", "te", "lambda_high", "lambda_low", "matrix"] as const;
export type Fault = (typeof FAULTS)[number];
export type Diagnosis = Fault | "none";
export const DIAGNOSES: readonly Diagnosis[] = [...FAULTS, "none"];

/** Settings an answer may change. Field strength, slice, sequence and the patient's motion are given. */
export const CHANGEABLE = ["r", "trajectory", "averages", "flip", "te", "tr", "lambda", "matrix", "correction"] as const;
export type Changeable = (typeof CHANGEABLE)[number];
export type Changes = Partial<Pick<MriParams, Changeable>>;
export const MAX_CHANGES = 2;

/** Settings that may be missing from the record of a case. Motion is never recorded. */
const HIDEABLE = ["r", "averages", "flip", "te", "lambda", "matrix"] as const;
type Hideable = (typeof HIDEABLE)[number];
const SETTING: Record<Exclude<Fault, "motion">, Hideable> = { aliasing: "r", noise: "averages", flip: "flip", te: "te", lambda_high: "lambda", lambda_low: "lambda", matrix: "matrix" };

export const FAMILIES = ["brain_t2", "brain_t1", "heart_cine", "heart_dark"] as const;
export type Family = (typeof FAMILIES)[number];

export interface Descriptors {
  /** (A - B) / (A + B) of the two tissues that must be told apart, percent */
  contrast: number;
  /** Spread inside tissue A over its mean, percent */
  roughness: number;
  /** Mean level outside the body over tissue A, percent */
  background: number;
  /** Correlation between background pixels 3 px apart: noise is near 0, ghosts and streaks are not */
  structure: number;
  /** 95th percentile of the edge gradient inside the body over tissue A, percent */
  edges: number;
  /** Image energy beyond half of the maximum spatial frequency, parts per million */
  detail: number;
}

export interface BenchCase {
  id: string;
  family: Family;
  diagnosis: Diagnosis;
  /** Protocol as acquired, fault included */
  params: MriParams;
  /** The same protocol without the fault. For motion, the scan with motion correction on. */
  repaired: MriParams;
  hidden: Hideable[];
  descriptors: Descriptors;
  /** Seconds an answer may use */
  budget: number;
  faultScore: number;
  cleanScore: number;
}

export interface Answer { diagnosis: Diagnosis; confidence: number; changes: Changes }

export interface Verdict {
  correct: boolean;
  /** 0 = nothing gained, 1 = as good as the scan without the fault; negative = worse */
  repair: number;
  repaired: boolean;
  harmed: boolean;
  /** Why the changes were not accepted, if they were not */
  rejected: "none" | "too_many" | "invalid" | "too_slow";
  seconds: number;
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng.next() * list.length)];
const between = (rng: Rng, a: number, b: number, digits = 0) => Number(rng.range(a, b).toFixed(digits));
const TRAJECTORIES: readonly Trajectory[] = ["poisson", "radial", "spiral"];

function healthy(family: Family, rng: Rng): MriParams {
  const base = { slice: 5, matrix: 256, motion: "none" as const, motionAmp: 0, correction: "off" as const, trajectory: pick(rng, TRAJECTORIES), r: between(rng, 1.6, 2.4, 1), lambda: pick(rng, [0.002, 0.003, 0.004]) };
  switch (family) {
    case "brain_t2": return { ...base, anatomy: "brain", sequence: "se", b0: pick(rng, [0.55, 1.5, 3]), tr: between(rng, 36, 50) * 100, te: between(rng, 84, 104), flip: 90, averages: pick(rng, [3, 4]) };
    case "brain_t1": return { ...base, anatomy: "brain", sequence: "gre", b0: pick(rng, [0.55, 3]), tr: between(rng, 14, 24) * 10, te: between(rng, 4, 6), flip: between(rng, 62, 78), averages: pick(rng, [4, 6]) };
    case "heart_cine": return { ...base, anatomy: "cardiac", sequence: "bssfp", b0: pick(rng, [0.55, 1.5]), tr: 4, te: 2, flip: between(rng, 55, 75), averages: pick(rng, [3, 4]) };
    case "heart_dark": return { ...base, anatomy: "cardiac", sequence: "se", b0: pick(rng, [0.55, 1.5]), tr: between(rng, 10, 14) * 100, te: between(rng, 50, 70), flip: 90, averages: pick(rng, [4, 6]) };
  }
}

/** Families in which a fault can exist: the flip angle does not act on the spin echo modelled here. */
const POSSIBLE: Record<Fault, readonly Family[]> = {
  aliasing: FAMILIES, motion: FAMILIES, noise: FAMILIES, lambda_high: FAMILIES, lambda_low: FAMILIES, matrix: FAMILIES,
  flip: ["brain_t1", "heart_cine"], te: ["brain_t2", "brain_t1", "heart_dark"],
};

function spoil(p: MriParams, fault: Fault, rng: Rng): { params: MriParams; repaired: MriParams } {
  const to = (patch: Partial<MriParams>) => ({ params: { ...p, ...patch }, repaired: p });
  switch (fault) {
    case "aliasing": return to({ r: between(rng, 6, 10, 1) });
    case "noise": return to({ averages: 1 });
    case "flip": return to({ flip: rng.next() < 0.6 ? between(rng, 4, 12) : between(rng, 140, 170) });
    case "te": return to({ te: p.sequence === "gre" ? between(rng, 45, 80) : p.anatomy === "brain" ? pick(rng, [between(rng, 10, 18), between(rng, 220, 300)]) : between(rng, 150, 220) });
    case "lambda_high": return to({ lambda: between(rng, 0.05, 0.1, 3) });
    case "lambda_low": return to({ lambda: 0.0001 });
    case "matrix": return to({ matrix: pick(rng, [64, 96]) });
    case "motion": {
      const motion = p.anatomy === "brain" ? "rigid" as const : "respiratory" as const;
      const params: MriParams = { ...p, motion, motionAmp: p.anatomy === "brain" ? between(rng, 4, 9, 1) : between(rng, 10, 20) };
      return { params, repaired: { ...params, correction: "nonrigid" } };
    }
  }
}

const contrastOf = (p: MriParams): number => {
  const [a, b] = getPhantom(p.anatomy).key;
  return Math.abs(tissueSignal(p, a) - tissueSignal(p, b));
};

const bodies = new Map<string, { body: Uint8Array; far: Uint8Array; b: Uint8Array }>();
/** Pixels of the body, of the empty border, and of the second key tissue. */
function regions(p: MriParams) {
  const hit = bodies.get(p.anatomy);
  if (hit) return hit;
  const ph = getPhantom(p.anatomy);
  const hi = 2 * N;
  const body = new Uint8Array(N * N), far = new Uint8Array(N * N), b = new Uint8Array(N * N);
  const empty = (y: number, x: number) => y < 0 || x < 0 || y >= N || x >= N || ph.labels[2 * y * hi + 2 * x] === 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, q = 2 * y * hi + 2 * x;
    if (!empty(y, x)) body[i] = 1;
    far[i] = Number([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].every(([v, u]) => empty(y + v, x + u)));
    b[i] = Number([q, q + 1, q + hi, q + hi + 1].every((k) => ph.lut[ph.labels[k]] === ph.key[1]));
  }
  const out = { body, far, b };
  bodies.set(p.anatomy, out);
  return out;
}

export interface Scan { image: Float32Array; score: number; seconds: number }

/** Contrast between the two key tissues over the root-mean-square error inside the body. Needs the known truth. */
export function scan(p: MriParams): Scan {
  const acq = acquire(p);
  const image = reconstruct(acq, "cs", p.lambda, null);
  const { body } = regions(p);
  let se = 0, n = 0;
  for (let i = 0; i < image.length; i++) if (body[i]) { se += (image[i] - acq.reference[i]) ** 2; n++; }
  return { image, score: contrastOf(p) / Math.sqrt(se / n), seconds: acq.info.scanTime };
}

/** What can be measured on the image alone, without the truth. */
export function describe(image: Float32Array, p: MriParams): Descriptors {
  const { body, far, b } = regions(p);
  const { roi } = getPhantom(p.anatomy);
  const stats = (mask: Uint8Array) => {
    let s = 0, s2 = 0, n = 0;
    for (let i = 0; i < image.length; i++) if (mask[i]) { s += image[i]; s2 += image[i] ** 2; n++; }
    const mean = s / n;
    return { mean, sd: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
  };
  const A = stats(roi), B = stats(b), out = stats(far);
  let cov = 0, count = 0;
  const gradients: number[] = [];
  for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
    const i = y * N + x;
    for (const j of [i + 3, i + 3 * N]) if (far[i] && far[j]) { cov += (image[i] - out.mean) * (image[j] - out.mean); count++; }
    if (body[i]) gradients.push(Math.hypot(image[i + 1] - image[i - 1], image[i + N] - image[i - N]) / 2);
  }
  gradients.sort((u, v) => u - v);
  const k = plan(N).forward2({ re: image.slice(), im: new Float32Array(N * N) }, complexImage(N * N));
  let all = 0, high = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, e = k.re[i] ** 2 + k.im[i] ** 2;
    all += e;
    if (Math.hypot(y - N / 2, x - N / 2) > N / 4) high += e;
  }
  const round = (v: number, d: number) => Number(v.toFixed(d));
  return {
    contrast: round((100 * (A.mean - B.mean)) / (A.mean + B.mean), 1), roughness: round((100 * A.sd) / A.mean, 1), background: round((100 * out.mean) / A.mean, 2),
    structure: round(cov / count / Math.max(out.sd ** 2, 1e-20), 2), edges: round((100 * gradients[Math.floor(0.95 * gradients.length)]) / A.mean, 1), detail: round((1e6 * high) / all, 0),
  };
}

/** Smallest loss of quality, clean over faulty, for a case to count as faulty. */
export const MIN_DAMAGE = 1.5;

export function makeCase(seed: number, index: number, diagnosis: Diagnosis): BenchCase {
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = new Rng(seed * 100_003 + index * 101 + attempt * 7);
    const family = pick(rng, diagnosis === "none" ? FAMILIES : POSSIBLE[diagnosis]);
    const base = healthy(family, rng);
    const { params, repaired } = diagnosis === "none" ? { params: base, repaired: base } : spoil(base, diagnosis, rng);
    const own = diagnosis === "none" || diagnosis === "motion" ? [] : [SETTING[diagnosis]];
    // The same number of settings is missing in every case, so the gaps do not give the fault away
    const others = HIDEABLE.filter((h) => !(own as string[]).includes(h)).map((h) => ({ h, u: rng.next() })).sort((a, b) => a.u - b.u).map((x) => x.h);
    const hidden = HIDEABLE.filter((h) => [...own, ...others].slice(0, 4).includes(h));
    const bad = scan(params);
    const good = diagnosis === "none" ? bad : scan(repaired);
    if (diagnosis !== "none" && good.score / bad.score < MIN_DAMAGE) continue;
    return { id: `${seed}-${String(index + 1).padStart(3, "0")}`, family, diagnosis, params, repaired, hidden, descriptors: describe(bad.image, params), budget: Math.ceil(2 * good.seconds), faultScore: bad.score, cleanScore: good.score };
  }
  throw new Error(`No valid case for ${diagnosis}`);
}

/** Fixed mix: 11 cases of each fault and 12 scans with nothing wrong, in shuffled order. */
export function plan100(seed: number, perFault = 11, clean = 12): Diagnosis[] {
  const list: Diagnosis[] = [...FAULTS.flatMap((f) => Array<Diagnosis>(perFault).fill(f)), ...Array<Diagnosis>(clean).fill("none")];
  const rng = new Rng(seed);
  return list.map((d) => ({ d, u: rng.next() })).sort((a, b) => a.u - b.u).map((x) => x.d);
}

const RANGES: Record<Exclude<Changeable, "trajectory" | "correction">, [number, number]> = { r: [1, 12], averages: [1, 16], flip: [1, 180], te: [1, 400], tr: [2, 10_000], lambda: [0, 0.5], matrix: [64, 256] };

/** Accepts only known settings inside their physical range. */
export function parseChanges(input: unknown): Changes | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(input)) {
    if (key === "trajectory") { if (!["cartesian", "poisson", "radial", "spiral"].includes(v as string)) return null; }
    else if (key === "correction") { if (!["off", "gated", "nonrigid"].includes(v as string)) return null; }
    else if (key in RANGES) {
      const [lo, hi] = RANGES[key as keyof typeof RANGES];
      if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) return null;
      out[key] = key === "averages" ? Math.round(v) : key === "matrix" ? 2 * Math.round(v / 2) : v;
      continue;
    } else return null;
    out[key] = v;
  }
  return out as Changes;
}

export function judgeAnswer(c: BenchCase, a: Answer): Verdict {
  const correct = a.diagnosis === c.diagnosis;
  const fail = (rejected: Verdict["rejected"], seconds = 0): Verdict => ({ correct, repair: 0, repaired: false, harmed: false, rejected, seconds });
  const changes = parseChanges(a.changes);
  if (!changes) return fail("invalid");
  const effective = Object.entries(changes).filter(([k, v]) => c.params[k as Changeable] !== v);
  if (Object.keys(changes).length > MAX_CHANGES) return fail("too_many");
  const p = { ...c.params, ...changes };
  if (p.te >= p.tr) return fail("invalid");
  if (!effective.length) return { correct, repair: 0, repaired: c.diagnosis === "none", harmed: false, rejected: "none", seconds: scan(p).seconds };
  const s = scan(p);
  if (s.seconds > c.budget) return fail("too_slow", s.seconds);
  const gain = Math.log(s.score / c.faultScore);
  const harmed = gain < Math.log(0.9);
  const repair = c.diagnosis === "none" ? Math.min(0, gain) : Math.min(1, gain / Math.log(c.cleanScore / c.faultScore));
  return { correct, repair, repaired: c.diagnosis === "none" ? !harmed : repair >= 0.5, harmed, rejected: "none", seconds: s.seconds };
}

export interface Summary { n: number; diagnosis: number; repaired: number; both: number; harmed: number; falseAlarm: number; brier: number; perFault: Record<Diagnosis, { n: number; diagnosis: number; repaired: number }> }

/** Repair is scored on faulty cases; false alarms on the scans with nothing wrong. */
export function summarise(cases: BenchCase[], answers: Answer[], verdicts: Verdict[]): Summary {
  const rate = (test: (i: number) => boolean, among: (i: number) => boolean = () => true) => {
    const all = cases.map((_, i) => i).filter(among);
    return all.length ? all.filter(test).length / all.length : 0;
  };
  const faulty = (i: number) => cases[i].diagnosis !== "none";
  return {
    n: cases.length, diagnosis: rate((i) => verdicts[i].correct), repaired: rate((i) => verdicts[i].repaired, faulty), both: rate((i) => verdicts[i].correct && verdicts[i].repaired, faulty),
    harmed: rate((i) => verdicts[i].harmed), falseAlarm: rate((i) => answers[i].diagnosis !== "none", (i) => !faulty(i)),
    brier: cases.reduce((s, _, i) => s + (answers[i].confidence - Number(verdicts[i].correct)) ** 2, 0) / Math.max(1, cases.length),
    perFault: Object.fromEntries(DIAGNOSES.map((d) => {
      const own = (i: number) => cases[i].diagnosis === d;
      return [d, { n: cases.filter((c) => c.diagnosis === d).length, diagnosis: rate((i) => verdicts[i].correct, own), repaired: rate((i) => verdicts[i].repaired, own) }];
    })) as Summary["perFault"],
  };
}

/** The record handed to whoever answers: gaps instead of the hidden settings, and never the motion. */
export function recordOf(c: BenchCase) {
  const p = c.params;
  const show = <K extends Hideable>(k: K) => (c.hidden.includes(k) ? "not recorded" : p[k]);
  return {
    case: c.id, anatomy: p.anatomy, sequence: p.sequence, b0_T: p.b0, slice_mm: p.slice, tr_ms: p.tr, te_ms: show("te"), flip_deg: show("flip"), averages: show("averages"), matrix: show("matrix"),
    trajectory: p.trajectory, r: show("r"), lambda: show("lambda"), reconstruction: "compressed sensing, total variation", correction: p.correction, motion: "not recorded",
    tissues: getPhantom(p.anatomy).key.join(" vs "), time_budget_s: c.budget, image: c.descriptors,
  };
}
