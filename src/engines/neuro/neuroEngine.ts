import { Rng } from "../shared/rng";
import { solveDense, zeros } from "../shared/linalg";
import { bandPower, binHz, designFilter, filtfilt, welch } from "./dsp";
import { fastIca } from "./ica";
import { CHANNELS, CUE_S, FS, MAINS, TRIAL_S, type Channel, type Intent, type NeuroParams, type NeuroResult } from "./types";

/** Head positions on the unit disc, nose up. */
export const POSITIONS: Record<Channel, [number, number]> = {
  Fp1: [-0.28, 0.86], Fp2: [0.28, 0.86], F3: [-0.38, 0.46], F4: [0.38, 0.46],
  C3: [-0.5, 0], Cz: [0, 0], C4: [0.5, 0],
  P3: [-0.38, -0.46], P4: [0.38, -0.46], O1: [-0.28, -0.86], O2: [0.28, -0.86],
};

const spread = (x: number, y: number, width: number) =>
  CHANNELS.map((c) => Math.exp(-((POSITIONS[c][0] - x) ** 2 + (POSITIONS[c][1] - y) ** 2) / (2 * width * width)));

/** Narrow-band rhythm: AR(2) resonator driven by white noise, unit variance. */
function rhythm(rng: Rng, n: number, f: number, bandwidth: number): Float32Array {
  const r = Math.exp((-Math.PI * bandwidth) / FS);
  const c = 2 * r * Math.cos((2 * Math.PI * f) / FS);
  const o = new Float32Array(n);
  let a = 0;
  let b = 0;
  for (let i = -400; i < n; i++) {
    const v = c * a - r * r * b + rng.normal();
    b = a;
    a = v;
    if (i >= 0) o[i] = v;
  }
  let s = 0;
  for (const v of o) s += v * v;
  const k = 1 / Math.sqrt(s / n);
  return o.map((v) => v * k);
}

/** Approximately 1/f noise from summed first-order processes, unit variance. */
function pink(rng: Rng, n: number): Float32Array {
  const poles = [0.9995, 0.997, 0.98, 0.9, 0.5];
  const st = poles.map(() => rng.normal());
  const o = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    let v = 0;
    poles.forEach((p, k) => {
      st[k] = p * st[k] + Math.sqrt(1 - p * p) * rng.normal();
      v += st[k];
    });
    o[i] = v;
    s += v * v;
  }
  const k = 1 / Math.sqrt(s / n);
  return o.map((v) => v * k);
}

interface Recording {
  brain: Float32Array[];
  mixed: Float32Array[];
}

/** Trials of motor imagery: cue at 0.5 s, contralateral mu/beta desynchronisation 0.4 s later. */
function record(p: NeuroParams, intents: Intent[], seed: number, residual = 1): Recording {
  const rng = new Rng(seed);
  const n = intents.length * TRIAL_S * FS;
  const brain = CHANNELS.map(() => new Float32Array(n));
  const add = (dst: Float32Array[], w: number[], s: Float32Array, amp: number) =>
    dst.forEach((d, c) => {
      const g = w[c] * amp;
      if (g !== 0) for (let i = 0; i < n; i++) d[i] += g * s[i];
    });

  for (const [x, y] of [[-0.6, 0.5], [0.6, 0.5], [0, 0.1], [-0.5, -0.5], [0.5, -0.5], [0, -0.9]])
    add(brain, spread(x, y, 0.45), pink(rng, n), 5.5);
  const gain = (side: "C3" | "C4") => {
    const g = new Float32Array(n);
    // Idle rhythm strength and suppression both fluctuate from trial to trial
    const idle = intents.map(() => Math.exp(0.42 * rng.normal()));
    const effort = intents.map(() => Math.min(0.95, Math.max(0, p.erd * (1 + 0.35 * rng.normal()))));
    let level = idle[0];
    for (let i = 0; i < n; i++) {
      const trial = Math.floor(i / (TRIAL_S * FS));
      const t = (i % (TRIAL_S * FS)) / FS;
      const active = (intents[trial] === "left" && side === "C4") || (intents[trial] === "right" && side === "C3");
      const target = idle[trial] * (active && t > CUE_S + 0.4 ? 1 - effort[trial] : 1);
      level += (target - level) * 0.02;
      g[i] = level;
    }
    return g;
  };
  for (const side of ["C3", "C4"] as const) {
    const [x, y] = POSITIONS[side];
    const g = gain(side);
    const w = spread(x, y, 0.27);
    add(brain, w, rhythm(rng, n, 10.6, 1.6).map((v, i) => v * g[i]), 8.5);
    add(brain, w, rhythm(rng, n, 21, 4).map((v, i) => v * g[i]), 3.4);
  }
  add(brain, spread(0, -1, 0.42), rhythm(rng, n, 9.8, 1.4), 9);

  const mixed = brain.map((b) => b.slice());
  const blink = new Float32Array(n);
  let next = 0.9;
  while (next * FS < n) {
    const c = next * FS;
    const w = rng.range(0.055, 0.085) * FS;
    for (let i = Math.max(0, Math.floor(c - 5 * w)); i < Math.min(n, c + 7 * w); i++) {
      const u = (i - c) / (i < c ? w : 1.6 * w);
      blink[i] += Math.exp(-0.5 * u * u);
    }
    next += rng.range(1.9, 4.6);
  }
  add(mixed, spread(0, 1.05, 0.42).map((v) => v * 1.15), blink, p.eog * residual);
  const emg = new Float32Array(n);
  let env = 0.4;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    env += (0.35 + 0.9 * Number(Math.sin((2 * Math.PI * i) / (FS * 5.3)) > 0.35) - env) * 0.02;
    const w = rng.normal();
    emg[i] = env * (w - 0.72 * prev);
    prev = w;
  }
  add(mixed, spread(-0.75, 0.42, 0.38), emg, p.emg * residual);
  const mains = Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * MAINS * i) / FS + 0.4));
  add(mixed, CHANNELS.map((_, c) => 0.7 + 0.3 * Math.sin(c * 1.7)), mains, 7);
  mixed.forEach((m) => {
    for (let i = 0; i < n; i++) m[i] += 0.6 * rng.normal();
  });
  return { brain, mixed };
}

const correlation = (a: Float32Array, b: Float32Array): number => {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return ab / Math.sqrt(aa * bb + 1e-12);
};

const CLASSES: Intent[] = ["left", "right", "rest"];
const C3 = CHANNELS.indexOf("C3");
const C4 = CHANNELS.indexOf("C4");

/** Log band power of a segment, from a direct Goertzel-style sum over the band. */
function logPower(x: Float32Array, from: number, len: number, lo: number, hi: number): number {
  let p = 1e-6;
  for (let f = lo; f <= hi; f += 1) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * f) / FS;
    for (let i = 0; i < len; i++) {
      const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / len);
      re += h * x[from + i] * Math.cos(w * i);
      im += h * x[from + i] * Math.sin(w * i);
    }
    p += (re * re + im * im) / (len * len);
  }
  return Math.log(p);
}

const features = (x: Float32Array[], from: number, len: number): number[] => [
  logPower(x[C3], from, len, 9, 12), logPower(x[C4], from, len, 9, 12),
  logPower(x[C3], from, len, 18, 24), logPower(x[C4], from, len, 18, 24),
];

interface Lda { w: number[][]; b: number[] }

/** Shrinkage linear discriminant analysis. */
export function fitLda(X: number[][], y: number[], classes: number): Lda {
  const d = X[0].length;
  const mu = Array.from({ length: classes }, (_, c) => {
    const rows = X.filter((_, i) => y[i] === c);
    return Array.from({ length: d }, (_, j) => rows.reduce((a, r) => a + r[j], 0) / Math.max(1, rows.length));
  });
  const S = zeros(d, d);
  X.forEach((r, i) => {
    for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) S[a][b] += ((r[a] - mu[y[i]][a]) * (r[b] - mu[y[i]][b])) / X.length;
  });
  const tr = S.reduce((a, r, i) => a + r[i], 0) / d;
  for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) S[i][j] = 0.95 * S[i][j] + (i === j ? 0.05 * tr : 0);
  const w = mu.map((m) => solveDense(S, m));
  return { w, b: mu.map((m, c) => -0.5 * m.reduce((a, v, j) => a + v * w[c][j], 0)) };
}

function posterior(m: Lda, x: number[]): number[] {
  const s = m.w.map((w, c) => m.b[c] + w.reduce((a, v, j) => a + v * x[j], 0));
  const top = Math.max(...s);
  const e = s.map((v) => Math.exp(v - top));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

const TRAIN_TRIALS = 72;
export const DISPLAY_TRIALS = 6;

export function runNeuro(p: NeuroParams): NeuroResult {
  const intents = Array<Intent>(DISPLAY_TRIALS).fill(p.intent);
  const { brain, mixed } = record(p, intents, 99);
  const sos = designFilter(p.lowCut, p.highCut, p.notch, FS);
  let clean = mixed.map((x) => filtfilt(x, sos));
  const truth = brain.map((x) => filtfilt(x, sos));
  const excluded: NeuroResult["excluded"] = [];
  let topographies: number[][] = [];
  const n = clean[0].length;

  if (p.ica) {
    const model = fastIca(clean);
    topographies = model.mixing[0].map((_, k) => model.mixing.map((r) => r[k]));
    const src = model.unmixing.map((row) => {
      const o = new Float32Array(n);
      row.forEach((w, c) => {
        for (let i = 0; i < n; i++) o[i] += w * (clean[c][i] - model.mean[c]);
      });
      return o;
    });
    const frontal = Float32Array.from({ length: n }, (_, i) => clean[0][i] + clean[1][i]);
    src.forEach((s, k) => {
      const psd = welch(s, FS);
      const total = bandPower(psd, FS, 1, 100);
      const high = bandPower(psd, FS, 26, 100) / total;
      const alpha = bandPower(psd, FS, 7, 25) / total;
      let k4 = 0;
      for (const v of s) k4 += v ** 4;
      const kurt = k4 / n - 3;
      if (p.eog > 0 && Math.abs(correlation(s, frontal)) > 0.6 && kurt > 1.5) excluded.push({ index: k, kind: "ocular" });
      else if (p.emg > 0 && high > 0.38 && alpha < 0.55) excluded.push({ index: k, kind: "muscle" });
    });
    clean = clean.map((x, c) => {
      const o = x.slice();
      for (const e of excluded) {
        const a = model.mixing[c][e.index];
        for (let i = 0; i < n; i++) o[i] -= a * src[e.index][i];
      }
      return o;
    });
  }

  const df = binHz(FS);
  const psd = Object.fromEntries(
    CHANNELS.map((c, i) => {
      const raw = welch(mixed[i], FS);
      const cl = welch(clean[i], FS);
      const keep = Math.floor(62 / df);
      return [c, { f: Array.from({ length: keep }, (_, k) => k * df), raw: Array.from(raw.subarray(0, keep)), clean: Array.from(cl.subarray(0, keep)) }];
    }),
  ) as NeuroResult["psd"];
  const motor = psd.C3.clean.map((v, k) => (v + psd.C4.clean[k]) / 2);

  const step = FS / 5;
  const snr: NeuroResult["snr"] = [];
  let sigAll = 0;
  let errAll = 0;
  for (let s = 0; s + step <= n; s += step) {
    let sig = 0;
    let err = 0;
    for (let c = 0; c < CHANNELS.length; c++)
      for (let i = s; i < s + step; i++) {
        sig += truth[c][i] ** 2;
        err += (clean[c][i] - truth[c][i]) ** 2;
      }
    sigAll += sig;
    errAll += err;
    snr.push({ t: s / FS, db: 10 * Math.log10(sig / (err + 1e-9)) });
  }

  // Decoder: calibrated on separate simulated trials that went through the same filters.
  // When ICA is on, 10 % of the artefact is assumed to survive.
  const labels = Array.from({ length: TRAIN_TRIALS }, (_, i) => i % 3);
  const cal = record(p, labels.map((l) => CLASSES[l]), 7, p.ica ? 0.1 : 1);
  const calib = cal.mixed.map((x, c) => (c === C3 || c === C4 ? filtfilt(x, sos) : x));
  const WIN = 2 * FS;
  const X = labels.map((_, i) => features(calib, i * TRIAL_S * FS + 1.4 * FS, WIN));
  let hits = 0;
  const folds = 6;
  for (let f = 0; f < folds; f++) {
    const inFold = (i: number) => Math.floor((i / TRAIN_TRIALS) * folds) === f;
    const m = fitLda(X.filter((_, i) => !inFold(i)), labels.filter((_, i) => !inFold(i)), 3);
    X.forEach((x, i) => {
      if (!inFold(i)) return;
      const q = posterior(m, x);
      if (q.indexOf(Math.max(...q)) === labels[i]) hits++;
    });
  }
  const model = fitLda(X, labels, 3);
  const probs = [0, 0, 0];
  for (let t = 0; t < DISPLAY_TRIALS; t++)
    posterior(model, features(clean, t * TRIAL_S * FS + 1.4 * FS, WIN)).forEach((v, c) => (probs[c] += v / DISPLAY_TRIALS));

  // Continuous control: decoded class probabilities drive cursor velocity
  const TARGET = [[-0.62, 0.68], [0.62, 0.68], [0, -0.7]];
  const path = [{ x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  const w = FS * 1.25;
  for (let t = 0.6; t + 1.25 <= TRIAL_S; t += 0.1) {
    const q = posterior(model, features(clean, Math.round(t * FS), w));
    const vx = q.reduce((a, v, c) => a + v * TARGET[c][0], 0);
    const vy = q.reduce((a, v, c) => a + v * TARGET[c][1], 0);
    x += (vx - x) * 0.13;
    y += (vy - y) * 0.13;
    path.push({ x, y });
  }

  return {
    raw: mixed,
    clean,
    psd,
    bands: {
      delta: bandPower(motor, FS, 1, 4),
      theta: bandPower(motor, FS, 4, 8),
      mu: bandPower(motor, FS, 8, 13),
      beta: bandPower(motor, FS, 13, 30),
      gamma: bandPower(motor, FS, 30, 45),
    },
    snr,
    snrMean: 10 * Math.log10(sigAll / (errAll + 1e-9)),
    excluded,
    topographies,
    decoder: {
      accuracy: hits / TRAIN_TRIALS,
      probabilities: { left: probs[0], right: probs[1], rest: probs[2] },
      path,
      trials: TRAIN_TRIALS,
    },
  };
}
