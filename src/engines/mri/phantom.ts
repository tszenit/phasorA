import { BRAIN_LABELS_RLE, BRAIN_LABELS_SIZE } from "../../data/brainLabels";
import { complexImage, type ComplexImage } from "../shared/fft";
import { Rng } from "../shared/rng";
import { tissueSignal } from "./signal";
import type { Tissue } from "./tissue";
import { N, type Anatomy, type MriParams } from "./types";

const HI = BRAIN_LABELS_SIZE; // 2x oversampled grid, averaged down for partial volume

const BRAIN_LUT: Tissue[] = ["air", "csf", "gm", "wm", "fat", "muscle", "skin", "bone", "vessel", "fat", "csf", "marrow"];
const CARDIAC_LUT: Tissue[] = ["air", "fat", "muscle", "lung", "liver", "myocardium", "blood", "marrow", "csf", "bone"];

export interface Phantom {
  labels: Uint8Array;
  lut: Tissue[];
  /** Region of interest on the N x N grid */
  roi: Uint8Array;
  /** Tissue measured inside the ROI, and the one it must be told apart from */
  key: [Tissue, Tissue];
}

function decodeBrain(): Uint8Array {
  const bin = atob(BRAIN_LABELS_RLE);
  const out = new Uint8Array(HI * HI);
  let o = 0;
  for (let i = 0; i < bin.length; ) {
    const b = bin.charCodeAt(i++);
    let run = b & 15;
    if (run === 15) {
      run = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8);
      i += 2;
    }
    out.fill(b >> 4, o, o + run);
    o += run;
  }
  return out;
}

/** Mid-ventricular short-axis thorax built from analytic shapes. Coordinates in mm. */
function buildCardiac(): Uint8Array {
  const lab = new Uint8Array(HI * HI);
  const mm = 320 / HI;
  const ell = (v: number, cx: number, cy: number, rx: number, ry: number, deg = 0, only?: number) => {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    const r = Math.max(rx, ry) + mm;
    const lo = (q: number) => Math.max(0, Math.floor((q - r) / mm + HI / 2));
    const hi = (q: number) => Math.min(HI - 1, Math.ceil((q + r) / mm + HI / 2));
    for (let j = lo(cy); j <= hi(cy); j++) {
      const y = (j + 0.5 - HI / 2) * mm - cy;
      for (let i = lo(cx); i <= hi(cx); i++) {
        const x = (i + 0.5 - HI / 2) * mm - cx;
        const u = (x * c + y * s) / rx;
        const w = (-x * s + y * c) / ry;
        if (u * u + w * w < 1 && (only === undefined || lab[j * HI + i] === only)) lab[j * HI + i] = v;
      }
    }
  };
  ell(1, 0, 0, 148, 104);
  ell(2, 0, 2, 136, 91);
  ell(1, 0, 2, 126, 82);
  ell(3, -66, -4, 53, 72, -10);
  ell(3, 74, 4, 47, 70, 12);
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const a = -1.05 + k * 0.42;
      ell(9, s * 131 * Math.cos(a), 87 * Math.sin(a) + 2, 7, 3.2, s * (a * 57 + 78));
    }
  ell(9, 0, -84, 14, 5);
  ell(7, 0, -84, 11, 3);
  // pulmonary vessels
  const rng = new Rng(7);
  for (let k = 0; k < 46; k++) {
    const s = rng.next() < 0.5 ? -1 : 1;
    const r = rng.range(0.8, 2.6);
    ell(6, s * rng.range(38, 108), rng.range(-55, 55), r, r * rng.range(1, 2.4), rng.range(0, 180), 3);
  }
  ell(4, -78, 44, 62, 34, 14);
  for (let k = 0; k < 9; k++) ell(6, rng.range(-120, -40), rng.range(30, 60), 1.8, rng.range(2, 6), rng.range(0, 180), 4);
  // mediastinum, heart
  ell(1, 6, -10, 64, 55, -18);
  ell(5, -14, -8, 45, 37, -28);
  ell(6, -14, -8, 41.5, 33.5, -28);
  ell(5, 22, -12, 37, 36);
  ell(6, 22.5, -12, 26, 25);
  ell(5, 11, 1, 5.2, 4.2, 30);
  ell(5, 35, 0, 5.6, 4.4, -35);
  for (let k = 0; k < 7; k++) {
    const a = rng.range(0, 6.28);
    ell(5, 22 + 25 * Math.cos(a), -12 + 24 * Math.sin(a), 2.4, 2.4);
  }
  for (let k = 0; k < 4; k++) ell(5, -34 + k * 3, -24 + k * 9, 2.2, 1.6, 20 * k, 6);
  // descending aorta, spine, paraspinal muscle
  ell(5, 26, 47, 12.5, 12.5);
  ell(6, 26, 47, 11, 11);
  ell(2, -28, 78, 25, 15, 8);
  ell(2, 28, 78, 25, 15, -8);
  ell(9, 0, 58, 19, 16);
  ell(7, 0, 58, 17, 14);
  ell(9, 0, 78, 9, 12);
  ell(8, 0, 76, 6.5, 6);
  return lab;
}

const cache = new Map<Anatomy, Phantom>();

export function getPhantom(anatomy: Anatomy): Phantom {
  const hit = cache.get(anatomy);
  if (hit) return hit;
  const labels = anatomy === "brain" ? decodeBrain() : buildCardiac();
  const target = anatomy === "brain" ? 3 : 5;
  const roi = new Uint8Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const p = 2 * y * HI + 2 * x;
      const pure = labels[p] === target && labels[p + 1] === target && labels[p + HI] === target && labels[p + HI + 1] === target;
      roi[y * N + x] = pure ? 1 : 0;
    }
  const ph: Phantom = {
    labels,
    lut: anatomy === "brain" ? BRAIN_LUT : CARDIAC_LUT,
    roi,
    key: anatomy === "brain" ? ["wm", "gm"] : ["myocardium", "blood"],
  };
  cache.set(anatomy, ph);
  return ph;
}

/** Smooth, seeded random field in roughly [-1, 1], bilinear from a coarse grid. */
function smoothField(cells: number, seed: number): Float32Array {
  const rng = new Rng(seed);
  const g = Float32Array.from({ length: (cells + 2) ** 2 }, () => rng.normal() * 0.6);
  const w = cells + 2;
  const out = new Float32Array(N * N);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) {
    const fy = (y / N) * cells;
    const iy = Math.floor(fy);
    const ty = ease(fy - iy);
    for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells;
      const ix = Math.floor(fx);
      const tx = ease(fx - ix);
      const a = g[iy * w + ix] * (1 - tx) + g[iy * w + ix + 1] * tx;
      const b = g[(iy + 1) * w + ix] * (1 - tx) + g[(iy + 1) * w + ix + 1] * tx;
      out[y * N + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

let texture: Float32Array | null = null;
let phase: Float32Array | null = null;

/** Noise-free transverse magnetisation of the slice for the given sequence. */
export function renderPhantom(p: MriParams): ComplexImage {
  const ph = getPhantom(p.anatomy);
  const lut = Float32Array.from(ph.lut, (t) => tissueSignal(p, t));
  texture ??= smoothField(48, 11);
  phase ??= smoothField(3, 5);
  const img = complexImage(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const q = 2 * y * HI + 2 * x;
      const i = y * N + x;
      const s = (lut[ph.labels[q]] + lut[ph.labels[q + 1]] + lut[ph.labels[q + HI]] + lut[ph.labels[q + HI + 1]]) / 4;
      const m = s * (1 + 0.035 * texture[i]);
      const a = 0.5 * phase[i];
      img.re[i] = m * Math.cos(a);
      img.im[i] = m * Math.sin(a);
    }
  return img;
}
