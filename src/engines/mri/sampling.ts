import { Rng } from "../shared/rng";
import { N, type MriParams } from "./types";

export interface Sampling {
  mask: Uint8Array;
  /** Acquisition order of each sample in [0, 1); only meaningful where mask is set */
  order: Float32Array;
  /** Excitations needed */
  shots: number;
}

const GOLDEN = 0.61803398875;

/** Radius, relative to k_max, that every non-Cartesian shot re-samples. */
export const CENTRE = 0.08;

/**
 * Gridded sampling patterns. Radial and spiral readouts are rounded to the nearest
 * Cartesian sample, so the encoding operator stays an exact masked FFT.
 */
export function buildSampling(p: Pick<MriParams, "trajectory" | "r" | "matrix">, seed = 1): Sampling {
  const mask = new Uint8Array(N * N);
  const order = new Float32Array(N * N);
  const c = N / 2;
  const km = p.matrix / 2;
  const target = (p.matrix * p.matrix) / p.r;
  const rng = new Rng(seed * 7919 + 13);
  const put = (y: number, x: number, t: number): number => {
    if (y < 0 || x < 0 || y >= N || x >= N) return 0;
    const i = y * N + x;
    if (mask[i]) return 0;
    mask[i] = 1;
    order[i] = t;
    return 1;
  };

  if (p.trajectory === "cartesian") {
    const lines: number[] = [];
    const acs = Math.round(p.matrix * 0.04);
    for (let k = -km; k < km; k++) {
      const uniform = p.r <= 1 || Math.floor((k + km) / p.r) !== Math.floor((k + km - 1) / p.r);
      if (uniform || Math.abs(k + 0.5) < acs) lines.push(c + k);
    }
    lines.forEach((y, i) => {
      for (let x = c - km; x < c + km; x++) put(y, x, i / lines.length);
    });
    return { mask, order, shots: lines.length };
  }

  if (p.trajectory === "poisson") {
    // Variable-density random phase encoding with interleaved spiral-like shots.
    const prob = new Float32Array(N * N);
    for (let y = c - km; y < c + km; y++)
      for (let x = c - km; x < c + km; x++) {
        const rr = Math.min(1, Math.hypot(y - c, x - c) / km);
        prob[y * N + x] = (1 - rr) ** 2.2 + 0.02;
      }
    let lo = 0;
    let hi = 1e4;
    for (let it = 0; it < 40; it++) {
      const mid = (lo + hi) / 2;
      let sum = 0;
      for (let i = 0; i < prob.length; i++) sum += Math.min(1, prob[i] * mid);
      if (sum < target) lo = mid;
      else hi = mid;
    }
    const shots = 32;
    let count = 0;
    for (let y = c - km; y < c + km; y++)
      for (let x = c - km; x < c + km; x++) {
        const rr = Math.hypot(y - c, x - c) / km;
        if (rng.next() < prob[y * N + x] * hi || rr < CENTRE) {
          const arm = Math.floor((((Math.atan2(y - c, x - c) / (2 * Math.PI) + 3 * rr) % 1) + 1) * shots) % shots;
          put(y, x, (arm * GOLDEN) % 1);
          count++;
        }
      }
    return { mask, order, shots: Math.max(shots, Math.round(count / p.matrix)) };
  }

  if (p.trajectory === "radial") {
    const goal = Math.min(target, 0.96 * Math.PI * km * km);
    const hits: number[][] = [];
    let count = 0;
    for (let s = 0; s < 4 * p.matrix && count < goal; s++) {
      const a = s * Math.PI * GOLDEN;
      const mine: number[] = [];
      for (let t = -km; t < km; t += 0.5) {
        const y = Math.round(c + t * Math.sin(a));
        const x = Math.round(c + t * Math.cos(a));
        if (put(y, x, 0)) {
          mine.push(y * N + x);
          count++;
        }
      }
      hits.push(mine);
    }
    hits.forEach((h, s) => h.forEach((i) => (order[i] = s / hits.length)));
    return { mask, order, shots: hits.length };
  }

  const arms = 16;
  const goal = Math.min(target, 0.96 * Math.PI * km * km);
  // Longest arm length whose union of interleaves reaches the target coverage
  const draw = (turns: number, commit: boolean): number => {
    const seen = commit ? null : new Uint8Array(N * N);
    let n = 0;
    const steps = Math.ceil(turns * km * 10) + 400;
    for (let y = Math.floor(c - CENTRE * km); y <= c + CENTRE * km; y++)
      for (let x = Math.floor(c - CENTRE * km); x <= c + CENTRE * km; x++) {
        if (Math.hypot(y - c, x - c) >= CENTRE * km) continue;
        if (commit) n += put(y, x, 0);
        else {
          seen![y * N + x] = 1;
          n++;
        }
      }
    for (let a = 0; a < arms; a++)
      for (let j = 0; j < steps; j++) {
        const u = j / steps;
        const s = u ** 1.5;
        const th = 2 * Math.PI * (a / arms + turns * u);
        const y = Math.round(c + km * s * Math.sin(th));
        const x = Math.round(c + km * s * Math.cos(th));
        if (commit) n += put(y, x, ((a * GOLDEN) % 1 + (0.9 * j) / steps / arms) % 1);
        else if (y >= 0 && x >= 0 && y < N && x < N && !seen![y * N + x]) {
          seen![y * N + x] = 1;
          n++;
        }
      }
    return n;
  };
  let lo = 0.2;
  let hi = 16 * (p.matrix / N) + 1;
  for (let it = 0; it < 9; it++) {
    const mid = (lo + hi) / 2;
    if (draw(mid, false) < goal) lo = mid;
    else hi = mid;
  }
  draw(hi, true);
  return { mask, order, shots: arms };
}
