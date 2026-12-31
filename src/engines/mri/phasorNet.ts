/**
 * PhasorNet-0 inference in plain TypeScript.
 * Architecture and weights come from ml/model.py (PyTorch); tests/phasornet.test.ts
 * checks that both implementations agree on the same input.
 */
import { complexImage, plan, type ComplexImage } from "../shared/fft";
import { N } from "./types";

const H = N / 2;
const SIZE = N * N;

export interface NetWeights {
  cascades: number;
  channels: number;
  a: number[];
  b: number[];
  /** Per cascade, per layer */
  layers: { inC: number; outC: number; w: Float32Array; bias: Float32Array }[][];
}

export interface EncodedNet {
  cascades: number;
  channels: number;
  a: number[];
  b: number[];
  /** Base64 little-endian float16: weights then bias, layer by layer */
  data: string;
}

function halfToFloat(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 31;
  const f = h & 1023;
  if (e === 0) return s * f * 2 ** -24;
  return s * (1 + f / 1024) * 2 ** (e - 15);
}

export function decodeNet(enc: EncodedNet): NetWeights {
  const bin = atob(enc.data);
  let o = 0;
  const read = (n: number) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++, o += 2) out[i] = halfToFloat(bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8));
    return out;
  };
  const c = enc.channels;
  const shape: [number, number][] = [[9, c], [c, c], [c, c], [c, 8]];
  const layers = Array.from({ length: enc.cascades }, () =>
    shape.map(([inC, outC]) => ({ inC, outC, w: read(inC * outC * 9), bias: read(outC) })),
  );
  if (o !== bin.length) throw new Error("PhasorNet weights do not match the declared architecture");
  return { cascades: enc.cascades, channels: c, a: enc.a, b: enc.b, layers };
}

const PW = H + 2;

/** 3x3 convolution with zero padding on H x H maps stored with a 1-pixel border. */
function conv(src: Float32Array, inC: number, outC: number, w: Float32Array, bias: Float32Array, dst: Float32Array, relu: boolean): void {
  const plane = PW * PW;
  const acc = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    for (let o = 0; o < outC; o++) {
      acc.fill(bias[o]);
      for (let c = 0; c < inC; c++) {
        const k = (o * inC + c) * 9;
        const w0 = w[k], w1 = w[k + 1], w2 = w[k + 2];
        const w3 = w[k + 3], w4 = w[k + 4], w5 = w[k + 5];
        const w6 = w[k + 6], w7 = w[k + 7], w8 = w[k + 8];
        const r0 = c * plane + y * PW;
        const r1 = r0 + PW;
        const r2 = r1 + PW;
        for (let x = 0; x < H; x++) {
          acc[x] +=
            w0 * src[r0 + x] + w1 * src[r0 + x + 1] + w2 * src[r0 + x + 2] +
            w3 * src[r1 + x] + w4 * src[r1 + x + 1] + w5 * src[r1 + x + 2] +
            w6 * src[r2 + x] + w7 * src[r2 + x + 1] + w8 * src[r2 + x + 2];
        }
      }
      const d = o * plane + (y + 1) * PW + 1;
      if (relu) for (let x = 0; x < H; x++) dst[d + x] = acc[x] > 0 ? acc[x] : 0;
      else for (let x = 0; x < H; x++) dst[d + x] = acc[x];
    }
  }
}

function quantileMagnitude(x: ComplexImage, q: number): number {
  const m = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) m[i] = Math.hypot(x.re[i], x.im[i]);
  m.sort();
  const pos = q * (SIZE - 1);
  const lo = Math.floor(pos);
  return m[lo] + (m[Math.min(SIZE - 1, lo + 1)] - m[lo]) * (pos - lo);
}

export function phasorNet(net: NetWeights, y: ComplexImage, mask: Uint8Array, sigma: number): ComplexImage {
  const fft = plan(N);
  const x = fft.inverse2(y);
  const s = Math.max(1e-9, quantileMagnitude(x, 0.995));
  const sg = sigma / s;
  for (let i = 0; i < SIZE; i++) {
    x.re[i] /= s;
    x.im[i] /= s;
  }
  const plane = PW * PW;
  const ch = Math.max(9, net.channels);
  let A = new Float32Array(ch * plane);
  let B = new Float32Array(ch * plane);
  const k = complexImage(SIZE);
  for (let c = 0; c < net.cascades; c++) {
    A.fill(0);
    for (let v = 0; v < 2; v++) {
      const src = v === 0 ? x.re : x.im;
      for (let sy = 0; sy < 2; sy++)
        for (let sx = 0; sx < 2; sx++) {
          const off = (v * 4 + sy * 2 + sx) * plane;
          for (let j = 0; j < H; j++)
            for (let i = 0; i < H; i++) A[off + (j + 1) * PW + i + 1] = src[(2 * j + sy) * N + 2 * i + sx];
        }
    }
    for (let j = 0; j < H; j++) A.fill(10 * sg, 8 * plane + (j + 1) * PW + 1, 8 * plane + (j + 1) * PW + 1 + H);
    net.layers[c].forEach((l, i) => {
      conv(A, l.inC, l.outC, l.w, l.bias, B, i < 3);
      const swap = A;
      A = B;
      B = swap;
    });
    for (let v = 0; v < 2; v++) {
      const dst = v === 0 ? x.re : x.im;
      for (let sy = 0; sy < 2; sy++)
        for (let sx = 0; sx < 2; sx++) {
          const off = (v * 4 + sy * 2 + sx) * plane;
          for (let j = 0; j < H; j++)
            for (let i = 0; i < H; i++) dst[(2 * j + sy) * N + 2 * i + sx] += A[off + (j + 1) * PW + i + 1];
        }
    }
    B.fill(0);
    fft.forward2(x, k);
    const lam = Math.exp(net.a[c]) * 100 * sg * sg + Math.exp(net.b[c]);
    for (let i = 0; i < SIZE; i++)
      if (mask[i]) {
        k.re[i] = (y.re[i] / s + lam * k.re[i]) / (1 + lam);
        k.im[i] = (y.im[i] / s + lam * k.im[i]) / (1 + lam);
      }
    fft.inverse2(k, x);
  }
  for (let i = 0; i < SIZE; i++) {
    x.re[i] *= s;
    x.im[i] *= s;
  }
  return x;
}
