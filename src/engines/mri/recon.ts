import { cloneComplex, complexImage, plan, type ComplexImage } from "../shared/fft";
import { warp, warpAdjointAdd, type MotionModel } from "./motion";
import { N } from "./types";

const SIZE = N * N;

export const zeroFilled = (y: ComplexImage): ComplexImage => plan(N).inverse2(y);

export function maxMagnitude(x: ComplexImage): number {
  let m = 0;
  for (let i = 0; i < x.re.length; i++) m = Math.max(m, x.re[i] * x.re[i] + x.im[i] * x.im[i]);
  return Math.sqrt(m);
}

export function magnitude(x: ComplexImage): Float32Array {
  const out = new Float32Array(x.re.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.hypot(x.re[i], x.im[i]);
  return out;
}

/** Proximal operator of isotropic TV on complex images (Chambolle 2004), warm-started. */
class TvProx {
  private px = complexImage(SIZE);
  private py = complexImage(SIZE);
  private div = complexImage(SIZE);

  apply(g: ComplexImage, lambda: number, inner: number, out: ComplexImage): void {
    const { px, py, div } = this;
    if (lambda <= 0) {
      out.re.set(g.re);
      out.im.set(g.im);
      return;
    }
    const tau = 0.248;
    const inv = 1 / lambda;
    for (let it = 0; it <= inner; it++) {
      for (const c of ["re", "im"] as const) {
        const d = div[c];
        const X = px[c];
        const Y = py[c];
        for (let y = 0, i = 0; y < N; y++)
          for (let x = 0; x < N; x++, i++)
            d[i] = X[i] - (x > 0 ? X[i - 1] : 0) + Y[i] - (y > 0 ? Y[i - N] : 0);
      }
      if (it === inner) break;
      for (let i = 0; i < SIZE; i++) {
        div.re[i] -= g.re[i] * inv;
        div.im[i] -= g.im[i] * inv;
      }
      for (let y = 0, i = 0; y < N; y++)
        for (let x = 0; x < N; x++, i++) {
          const xr = x < N - 1 ? div.re[i + 1] - div.re[i] : 0;
          const xi = x < N - 1 ? div.im[i + 1] - div.im[i] : 0;
          const yr = y < N - 1 ? div.re[i + N] - div.re[i] : 0;
          const yi = y < N - 1 ? div.im[i + N] - div.im[i] : 0;
          const k = 1 / (1 + tau * Math.sqrt(xr * xr + xi * xi + yr * yr + yi * yi));
          px.re[i] = (px.re[i] + tau * xr) * k;
          px.im[i] = (px.im[i] + tau * xi) * k;
          py.re[i] = (py.re[i] + tau * yr) * k;
          py.im[i] = (py.im[i] + tau * yi) * k;
        }
    }
    for (let i = 0; i < SIZE; i++) {
      out.re[i] = g.re[i] - lambda * div.re[i];
      out.im[i] = g.im[i] - lambda * div.im[i];
    }
  }
}

/**
 * FISTA for  min_x 1/2 ||M F x - y||^2 + lambda TV(x).
 * M F has unit norm, so the gradient step is an exact replacement of measured samples.
 */
export function tvReconstruction(y: ComplexImage, mask: Uint8Array, lambdaRel: number, iterations = 40): ComplexImage {
  const fft = plan(N);
  let x = zeroFilled(y);
  const lambda = lambdaRel * maxMagnitude(x);
  let xPrev = cloneComplex(x);
  const z = cloneComplex(x);
  const k = complexImage(SIZE);
  const g = complexImage(SIZE);
  const prox = new TvProx();
  let t = 1;
  for (let it = 0; it < iterations; it++) {
    fft.forward2(z, k);
    for (let i = 0; i < SIZE; i++)
      if (mask[i]) {
        k.re[i] = y.re[i];
        k.im[i] = y.im[i];
      }
    fft.inverse2(k, g);
    prox.apply(g, lambda, 3, x);
    const tNext = (1 + Math.sqrt(1 + 4 * t * t)) / 2;
    const b = (t - 1) / tNext;
    for (let i = 0; i < SIZE; i++) {
      z.re[i] = x.re[i] + b * (x.re[i] - xPrev.re[i]);
      z.im[i] = x.im[i] + b * (x.im[i] - xPrev.im[i]);
    }
    t = tNext;
    const swap = xPrev;
    xPrev = x;
    x = swap;
  }
  return xPrev;
}

/**
 * Motion-compensated least squares (Batchelor et al. 2005):
 *   min_x 1/2 sum_s || M_s F W_s x - y_s ||^2 + mu/2 ||x||^2,
 * where W_s warps the reference anatomy into motion state s. Solved with conjugate
 * gradients. Returns motion-consistent k-space on the original mask.
 */
export function motionCompensate(y: ComplexImage, mask: Uint8Array, motion: MotionModel, iterations = 12): ComplexImage {
  const fft = plan(N);
  const w = complexImage(SIZE);
  const k = complexImage(SIZE);
  const used = motion.states.map((_, s) => motion.stateOf.some((v, i) => mask[i] === 1 && v === s));
  const mu = 1e-3;

  const adjointOf = (fill: (state: number) => void): ComplexImage => {
    const out = complexImage(SIZE);
    motion.states.forEach((state, s) => {
      if (!used[s]) return;
      fill(s);
      for (let i = 0; i < SIZE; i++)
        if (mask[i] !== 1 || motion.stateOf[i] !== s) {
          k.re[i] = 0;
          k.im[i] = 0;
        }
      fft.inverse2(k, w);
      warpAdjointAdd(w, state, out);
    });
    return out;
  };
  const normal = (p: ComplexImage): ComplexImage => {
    const out = adjointOf((s) => fft.forward2(warp(p, motion.states[s], w), k));
    for (let i = 0; i < SIZE; i++) {
      out.re[i] += mu * p.re[i];
      out.im[i] += mu * p.im[i];
    }
    return out;
  };
  const dot = (a: ComplexImage, b: ComplexImage) => {
    let v = 0;
    for (let i = 0; i < SIZE; i++) v += a.re[i] * b.re[i] + a.im[i] * b.im[i];
    return v;
  };

  const x = complexImage(SIZE);
  const r = adjointOf(() => {
    k.re.set(y.re);
    k.im.set(y.im);
  });
  const p = cloneComplex(r);
  let rr = dot(r, r);
  for (let it = 0; it < iterations && rr > 1e-12; it++) {
    const q = normal(p);
    const a = rr / dot(p, q);
    for (let i = 0; i < SIZE; i++) {
      x.re[i] += a * p.re[i];
      x.im[i] += a * p.im[i];
      r.re[i] -= a * q.re[i];
      r.im[i] -= a * q.im[i];
    }
    const next = dot(r, r);
    const b = next / rr;
    rr = next;
    for (let i = 0; i < SIZE; i++) {
      p.re[i] = r.re[i] + b * p.re[i];
      p.im[i] = r.im[i] + b * p.im[i];
    }
  }
  const out = fft.forward2(x);
  for (let i = 0; i < SIZE; i++)
    if (!mask[i]) {
      out.re[i] = 0;
      out.im[i] = 0;
    }
  return out;
}
