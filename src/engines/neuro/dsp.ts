import { FFT } from "../shared/fft";

export interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

function rbj(kind: "lp" | "hp" | "notch", f: number, fs: number, q: number): Biquad {
  const w = (2 * Math.PI * f) / fs;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  const b =
    kind === "lp" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === "hp" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [1, -2 * c, 1];
  return { b0: b[0] / a0, b1: b[1] / a0, b2: b[2] / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0 };
}

/** 4th-order Butterworth sections (Q values of the two pole pairs). */
const BUTTER4 = [0.54119610, 1.30656296];

export function designFilter(lowCut: number, highCut: number, notch: number, fs: number): Biquad[] {
  const s: Biquad[] = [];
  if (lowCut > 0) for (const q of BUTTER4) s.push(rbj("hp", lowCut, fs, q));
  if (highCut < fs / 2) for (const q of BUTTER4) s.push(rbj("lp", highCut, fs, q));
  if (notch > 0) s.push(rbj("notch", notch, fs, 20));
  return s;
}

function run(x: Float64Array, q: Biquad): void {
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = q.b0 * v + z1;
    z1 = q.b1 * v - q.a1 * y + z2;
    z2 = q.b2 * v - q.a2 * y;
    x[i] = y;
  }
}

/** Zero-phase filtering with odd-reflection padding, like scipy.signal.sosfiltfilt. */
export function filtfilt(x: Float32Array, sos: Biquad[], pad = 500): Float32Array {
  const n = x.length;
  const p = Math.min(pad, n - 1);
  const buf = new Float64Array(n + 2 * p);
  for (let i = 0; i < p; i++) {
    buf[i] = 2 * x[0] - x[p - i];
    buf[n + p + i] = 2 * x[n - 1] - x[n - 2 - i];
  }
  for (let i = 0; i < n; i++) buf[p + i] = x[i];
  for (const q of sos) run(buf, q);
  buf.reverse();
  for (const q of sos) run(buf, q);
  buf.reverse();
  return Float32Array.from(buf.subarray(p, p + n));
}

/** Magnitude response of the forward-backward cascade at frequency f. */
export function response(sos: Biquad[], f: number, fs: number): number {
  const w = (2 * Math.PI * f) / fs;
  let g = 1;
  for (const q of sos) {
    const nr = q.b0 + q.b1 * Math.cos(w) + q.b2 * Math.cos(2 * w);
    const ni = -q.b1 * Math.sin(w) - q.b2 * Math.sin(2 * w);
    const dr = 1 + q.a1 * Math.cos(w) + q.a2 * Math.cos(2 * w);
    const di = -q.a1 * Math.sin(w) - q.a2 * Math.sin(2 * w);
    g *= (nr * nr + ni * ni) / (dr * dr + di * di);
  }
  return g;
}

const SEG = 512;
let fft: FFT | null = null;

/** Welch PSD: Hann window, 50 % overlap, one-sided, uV^2/Hz. */
export function welch(x: Float32Array, fs: number): Float64Array {
  fft ??= new FFT(SEG);
  const out = new Float64Array(SEG / 2 + 1);
  const win = Float64Array.from({ length: SEG }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SEG));
  const norm = win.reduce((a, b) => a + b * b, 0) * fs;
  let count = 0;
  for (let s = 0; s + SEG <= x.length; s += SEG / 2) {
    let mean = 0;
    for (let i = 0; i < SEG; i++) mean += x[s + i];
    mean /= SEG;
    const re = Float64Array.from(win, (w, i) => w * (x[s + i] - mean));
    const im = new Float64Array(SEG);
    fft.transform(re, im, -1);
    for (let k = 0; k <= SEG / 2; k++) out[k] += ((re[k] ** 2 + im[k] ** 2) / norm) * (k === 0 || k === SEG / 2 ? 1 : 2);
    count++;
  }
  for (let k = 0; k < out.length; k++) out[k] /= Math.max(1, count);
  return out;
}

export const binHz = (fs: number) => fs / SEG;

export function bandPower(psd: ArrayLike<number>, fs: number, lo: number, hi: number): number {
  const df = binHz(fs);
  let p = 0;
  for (let k = 0; k < psd.length; k++) if (k * df >= lo && k * df < hi) p += psd[k] * df;
  return p;
}
