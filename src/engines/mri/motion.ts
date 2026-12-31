import type { ComplexImage } from "../shared/fft";
import { complexImage } from "../shared/fft";
import type { Sampling } from "./sampling";
import { FOV_MM, N, type MriParams } from "./types";

/** One motion state: how far the anatomy sits from its reference position. */
export interface MotionState {
  /** Signed position along the motion trajectory, -1..1 */
  s: number;
  /** Displacement field in pixels: rigid pose or respiratory field */
  dx: Float32Array;
  dy: Float32Array;
}

export interface MotionModel {
  states: MotionState[];
  /** Motion state per k-space sample */
  stateOf: Uint8Array;
  /** Displacement trace over the scan, 0..1 time vs mm */
  trace: { t: number; mm: number }[];
}

export const RESP_PERIOD_S = 4;
export const RR_S = 1;
export const LINES_PER_BEAT = 12;

/** Total scan time in seconds. Cardiac scans are ECG-gated and segmented. */
export function scanTime(p: MriParams, shots: number): number {
  if (p.anatomy === "cardiac") return Math.ceil((shots * p.averages) / LINES_PER_BEAT) * RR_S;
  return (shots * p.averages * p.tr) / 1000;
}

/** Piecewise-constant head pose, re-centred on the pose held at mid-scan. */
const HEAD_POSES: readonly { until: number; x: number; y: number; rot: number }[] = [
  { until: 0.16, x: -0.55, y: -0.5, rot: -0.7 },
  { until: 0.34, x: -0.2, y: -0.25, rot: -0.25 },
  { until: 0.62, x: 0, y: 0, rot: 0 },
  { until: 0.8, x: 0.3, y: 0.55, rot: 0.5 },
  { until: 1.01, x: 0.6, y: 0.9, rot: 1 },
];
const HEAD_DEG_PER_MM = 0.45;
const RESP_STATES = 6;

function respiratoryField(p: MriParams, mm: number): Pick<MotionState, "dx" | "dy"> {
  const px = FOV_MM[p.anatomy] / N;
  const dx = new Float32Array(N * N);
  const dy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    // Anterior chest wall moves most, spine is fixed
    const u = Math.min(1, Math.max(0, (0.78 * N - y) / (0.6 * N)));
    const w = p.anatomy === "cardiac" ? u * u * (3 - 2 * u) : 0.35;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      dy[i] = (-mm * w) / px;
      dx[i] = p.anatomy === "cardiac" ? ((0.35 * mm * (x - N / 2)) / (N / 2) / px) * w : 0;
    }
  }
  return { dx, dy };
}

function rigidField(p: MriParams, x0: number, y0: number, deg: number): Pick<MotionState, "dx" | "dy"> {
  const px = FOV_MM[p.anatomy] / N;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a) - 1;
  const s = Math.sin(a);
  const dx = new Float32Array(N * N);
  const dy = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const u = x - N / 2;
      const v = y - 0.62 * N; // pivots near the occiput
      dx[i] = x0 / px + c * u - s * v;
      dy[i] = y0 / px + s * u + c * v;
    }
  return { dx, dy };
}

/** `scale` lets the correction use imperfect motion estimates. */
export function buildMotion(p: MriParams, sampling: Sampling, scale = 1): MotionModel | null {
  if (p.motion === "none" || p.motionAmp <= 0) return null;
  const A = p.motionAmp * scale;
  const total = scanTime(p, sampling.shots);
  const beats = Math.max(1, Math.ceil(sampling.shots / LINES_PER_BEAT));

  if (p.motion === "respiratory") {
    const at = (u: number): number => {
      const t = p.anatomy === "cardiac" ? Math.floor(u * beats) * RR_S * p.averages : u * total;
      return Math.sin((Math.PI * t) / RESP_PERIOD_S + 0.35) ** 4; // Lujan breathing model
    };
    const states = Array.from({ length: RESP_STATES }, (_, k) => {
      const s = k / (RESP_STATES - 1);
      return { s, ...respiratoryField(p, A * s) };
    });
    const stateOf = new Uint8Array(N * N);
    for (let i = 0; i < stateOf.length; i++)
      if (sampling.mask[i]) stateOf[i] = Math.round(at(sampling.order[i]) * (RESP_STATES - 1));
    const trace = Array.from({ length: 160 }, (_, k) => ({ t: k / 159, mm: A * at(k / 159.01) }));
    return { states, stateOf, trace };
  }

  const states = HEAD_POSES.map((q) => ({
    s: Math.abs(q.rot),
    ...rigidField(p, A * q.x, A * q.y, A * q.rot * HEAD_DEG_PER_MM),
  }));
  const pose = (u: number) => HEAD_POSES.findIndex((q) => u < q.until);
  const stateOf = new Uint8Array(N * N);
  for (let i = 0; i < stateOf.length; i++) if (sampling.mask[i]) stateOf[i] = pose(sampling.order[i]);
  const trace = Array.from({ length: 160 }, (_, k) => {
    const q = HEAD_POSES[pose(k / 159)];
    return { t: k / 159, mm: A * Math.hypot(q.x, q.y) * Math.sign(q.y || 1) };
  });
  return { states, stateOf, trace };
}

/** Backward bilinear warp: out(r) = img(r - u(r)). */
export function warp(img: ComplexImage, m: MotionState, out: ComplexImage = complexImage(N * N)): ComplexImage {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const fx = x - m.dx[i];
      const fy = y - m.dy[i];
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      if (ix < 0 || iy < 0 || ix >= N - 1 || iy >= N - 1) {
        out.re[i] = 0;
        out.im[i] = 0;
        continue;
      }
      const tx = fx - ix;
      const ty = fy - iy;
      const j = iy * N + ix;
      const a = (1 - tx) * (1 - ty);
      const b = tx * (1 - ty);
      const c = (1 - tx) * ty;
      const d = tx * ty;
      out.re[i] = a * img.re[j] + b * img.re[j + 1] + c * img.re[j + N] + d * img.re[j + N + 1];
      out.im[i] = a * img.im[j] + b * img.im[j + 1] + c * img.im[j + N] + d * img.im[j + N + 1];
    }
  return out;
}

/** Exact transpose of `warp`: spreads each pixel back to where it was read from, accumulating into `out`. */
export function warpAdjointAdd(img: ComplexImage, m: MotionState, out: ComplexImage): void {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const fx = x - m.dx[i];
      const fy = y - m.dy[i];
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      if (ix < 0 || iy < 0 || ix >= N - 1 || iy >= N - 1) continue;
      const tx = fx - ix;
      const ty = fy - iy;
      const j = iy * N + ix;
      const a = (1 - tx) * (1 - ty);
      const b = tx * (1 - ty);
      const c = (1 - tx) * ty;
      const d = tx * ty;
      const re = img.re[i];
      const im = img.im[i];
      out.re[j] += a * re;
      out.re[j + 1] += b * re;
      out.re[j + N] += c * re;
      out.re[j + N + 1] += d * re;
      out.im[j] += a * im;
      out.im[j + 1] += b * im;
      out.im[j + N] += c * im;
      out.im[j + N + 1] += d * im;
    }
}
