import { material, piola } from "./material";
import type { BioParams, FemResult } from "./types";

const NT = 64;
const NR = 8;
const PERICARDIUM = 0.18; // kPa/mm, elastic support of the epicardium
const RV_FRACTION = 0.2; // right-ventricular pressure acting on the septum

/** Folded numbering keeps the ring's stiffness matrix narrow-banded. */
const fold = Array.from({ length: NT }, (_, i) => (i % 2 === 0 ? i / 2 : NT - (i + 1) / 2));
const place = fold.reduce<number[]>((a, t, i) => ((a[t] = i), a), []);
const nid = (t: number, r: number) => place[((t % NT) + NT) % NT] * (NR + 1) + r;

/** Mid-ventricular short-axis ring with a thinner septum and mild ellipticity, mm. */
function mesh() {
  const nodes = NT * (NR + 1);
  const X = new Float64Array(2 * nodes);
  for (let t = 0; t < NT; t++) {
    const th = (2 * Math.PI * t) / NT;
    const ri = 22.5 * (1 + 0.05 * Math.cos(2 * th));
    const w = 9.6 + 1.1 * Math.cos(th) + 0.5 * Math.sin(2 * th);
    for (let r = 0; r <= NR; r++) {
      const q = ri + (w * r) / NR;
      X[2 * nid(t, r)] = q * Math.cos(th);
      X[2 * nid(t, r) + 1] = q * Math.sin(th);
    }
  }
  const quads = new Uint32Array(4 * NT * NR);
  let k = 0;
  for (let t = 0; t < NT; t++)
    for (let r = 0; r < NR; r++) {
      quads[k++] = nid(t, r);
      quads[k++] = nid(t, r + 1);
      quads[k++] = nid(t + 1, r + 1);
      quads[k++] = nid(t + 1, r);
    }
  return { X, quads, nodes };
}

const G = 1 / Math.sqrt(3);
const POINTS = [[-G, -G], [G, -G], [G, G], [-G, G]];

interface Quad { dN: Float64Array; w: number; fx: number; fy: number; fz2: number }

function shape(xe: number[], xi: number, eta: number): { dN: Float64Array; det: number } {
  const dx = [-(1 - eta) / 4, (1 - eta) / 4, (1 + eta) / 4, -(1 + eta) / 4];
  const dy = [-(1 - xi) / 4, -(1 + xi) / 4, (1 + xi) / 4, (1 - xi) / 4];
  let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < 4; i++) {
    a += dx[i] * xe[2 * i];
    b += dx[i] * xe[2 * i + 1];
    c += dy[i] * xe[2 * i];
    d += dy[i] * xe[2 * i + 1];
  }
  const det = a * d - b * c;
  const dN = new Float64Array(8);
  for (let i = 0; i < 4; i++) {
    dN[2 * i] = (d * dx[i] - b * dy[i]) / det;
    dN[2 * i + 1] = (-c * dx[i] + a * dy[i]) / det;
  }
  return { dN, det };
}

/** Banded LU without pivoting; the tangent is dominated by its symmetric positive part. */
class Banded {
  readonly a: Float64Array;
  constructor(readonly n: number, readonly h: number) {
    this.a = new Float64Array(n * (2 * h + 1));
  }
  add(i: number, j: number, v: number) {
    this.a[i * (2 * this.h + 1) + j - i + this.h] += v;
  }
  solve(b: Float64Array): boolean {
    const { n, h, a } = this;
    const w = 2 * h + 1;
    for (let c = 0; c < n; c++) {
      const piv = a[c * w + h];
      if (!(Math.abs(piv) > 1e-12)) return false;
      const last = Math.min(n - 1, c + h);
      for (let r = c + 1; r <= last; r++) {
        const p = r * w + c - r + h;
        const f = a[p] / piv;
        if (f === 0) continue;
        const o = c * w + h;
        for (let k = 1; k <= last - c; k++) a[p + k] -= f * a[o + k];
        b[r] -= f * b[c];
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let k = 1; k <= Math.min(h, n - 1 - i); k++) s -= a[i * w + h + k] * b[i + k];
      b[i] = s / a[i * w + h];
    }
    return true;
  }
}

/** Finite-strain plane-strain Newton solver with follower pressure and selective reduced integration. */
export function solveVentricle(p: BioParams, options: { fibres?: boolean; septalLoad?: boolean; support?: number; scale?: number } = {}): FemResult {
  const { X, quads, nodes } = mesh();
  const m = options.fibres === false ? { ...material(p), af: 0 } : material(p);
  const rv = options.septalLoad === false ? 0 : RV_FRACTION;
  const nel = quads.length / 4;
  const ndof = 2 * nodes;
  let half = 0;
  for (let e = 0; e < nel; e++)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) half = Math.max(half, 2 * Math.abs(quads[4 * e + i] - quads[4 * e + j]) + 1);

  const gps: Quad[][] = [];
  const centre: Quad[] = [];
  for (let e = 0; e < nel; e++) {
    const xe: number[] = [];
    for (let i = 0; i < 4; i++) xe.push(X[2 * quads[4 * e + i]], X[2 * quads[4 * e + i] + 1]);
    const r = e % NR;
    const make = (xi: number, eta: number, weight: number): Quad => {
      const { dN, det } = shape(xe, xi, eta);
      const depth = (r + (xi + 1) / 2) / NR;
      const helix = (p.fiber * (1 - 2 * depth) * Math.PI) / 180;
      const cx = (xe[0] + xe[2] + xe[4] + xe[6]) / 4;
      const cy = (xe[1] + xe[3] + xe[5] + xe[7]) / 4;
      const n = Math.hypot(cx, cy);
      const c = Math.cos(helix);
      return { dN, w: Math.abs(det) * weight, fx: (-c * cy) / n, fy: (c * cx) / n, fz2: 1 - c * c };
    };
    gps.push(POINTS.map(([a, b]) => make(a, b, 1)));
    centre.push(make(0, 0, 4));
  }

  const u = new Float64Array(ndof);
  const F = new Float64Array(4);
  const P = new Float64Array(4);
  const P2 = new Float64Array(4);
  const A = new Float64Array(16);
  const gradient = (q: Quad, e: number, d: Float64Array) => {
    F[0] = 1; F[1] = 0; F[2] = 0; F[3] = 1;
    for (let i = 0; i < 4; i++) {
      const id = 2 * quads[4 * e + i];
      F[0] += d[id] * q.dN[2 * i];
      F[1] += d[id] * q.dN[2 * i + 1];
      F[2] += d[id + 1] * q.dN[2 * i];
      F[3] += d[id + 1] * q.dN[2 * i + 1];
    }
  };
  const volumetric = (P0: Float64Array) => {
    const J = F[0] * F[3] - F[1] * F[2];
    const s = m.k * (J - 1);
    P0[0] = s * F[3];
    P0[1] = -s * F[2];
    P0[2] = -s * F[1];
    P0[3] = s * F[0];
  };

  const assemble = (d: Float64Array, load: number, K: Banded | null): Float64Array => {
    const R = new Float64Array(ndof);
    for (let e = 0; e < nel; e++) {
      const visit = (q: Quad, stress: (out: Float64Array) => void) => {
        gradient(q, e, d);
        stress(P);
        for (let i = 0; i < 4; i++) {
          const id = 2 * quads[4 * e + i];
          R[id] += q.w * (P[0] * q.dN[2 * i] + P[1] * q.dN[2 * i + 1]);
          R[id + 1] += q.w * (P[2] * q.dN[2 * i] + P[3] * q.dN[2 * i + 1]);
        }
        if (!K) return;
        const h = 1e-6;
        for (let c = 0; c < 4; c++) {
          F[c] += h;
          stress(P2);
          F[c] -= h;
          for (let r = 0; r < 4; r++) A[4 * r + c] = (P2[r] - P[r]) / h;
        }
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            const gi = 2 * quads[4 * e + i];
            const gj = 2 * quads[4 * e + j];
            for (let a = 0; a < 2; a++)
              for (let b = 0; b < 2; b++) {
                let v = 0;
                for (let k = 0; k < 2; k++) for (let l = 0; l < 2; l++) v += q.dN[2 * i + k] * A[4 * (2 * a + k) + 2 * b + l] * q.dN[2 * j + l];
                K.add(gi + a, gj + b, q.w * v);
              }
          }
      };
      for (const q of gps[e]) visit(q, (o) => piola(F, m, q.fx, q.fy, q.fz2, o));
      visit(centre[e], volumetric);
    }
    const edge = (n1: number, n2: number, pr: number) => {
      // follower pressure on edge n1 -> n2, pushing to the right of the edge direction
      const ex = X[2 * n2] + d[2 * n2] - X[2 * n1] - d[2 * n1];
      const ey = X[2 * n2 + 1] + d[2 * n2 + 1] - X[2 * n1 + 1] - d[2 * n1 + 1];
      for (const n of [n1, n2]) {
        R[2 * n] -= (pr * ey) / 2;
        R[2 * n + 1] += (pr * ex) / 2;
        if (K) {
          K.add(2 * n, 2 * n2 + 1, -pr / 2);
          K.add(2 * n, 2 * n1 + 1, pr / 2);
          K.add(2 * n + 1, 2 * n2, pr / 2);
          K.add(2 * n + 1, 2 * n1, -pr / 2);
        }
      }
    };
    for (let t = 0; t < NT; t++) {
      edge(nid(t, 0), nid(t + 1, 0), load);
      const th = (t + 0.5) / NT;
      if (th > 0.36 && th < 0.64) edge(nid(t + 1, NR), nid(t, NR), rv * load);
      const n = nid(t, NR);
      const k = PERICARDIUM * (options.support ?? 1) * ((2 * Math.PI * 32) / NT);
      R[2 * n] += k * d[2 * n];
      R[2 * n + 1] += k * d[2 * n + 1];
      K?.add(2 * n, 2 * n, k);
      K?.add(2 * n + 1, 2 * n + 1, k);
    }
    return R;
  };
  const norm = (v: Float64Array) => Math.sqrt(v.reduce((a, b) => a + b * b, 0));

  let done = 0;
  let step = Math.min(p.load, Math.max(0.4, 0.06 * p.modulus));
  let iterations = 0;
  let residuals: number[] = [];
  let failures = 0;
  while (done < p.load - 1e-9 && failures < 7) {
    const target = Math.min(p.load, done + step);
    const trial = u.slice();
    const hist: number[] = [];
    let ok = false;
    for (let it = 0; it < 14; it++) {
      const K = new Banded(ndof, half);
      const R = assemble(trial, target, K);
      const r0 = norm(R);
      hist.push(r0);
      iterations++;
      if (r0 < 1e-7 * (1 + target * 100)) {
        ok = true;
        break;
      }
      if (!Number.isFinite(r0)) break;
      const dx = R.map((v) => -v);
      if (!K.solve(dx)) break;
      let s = 1;
      let best = trial;
      for (let ls = 0; ls < 6; ls++) {
        const cand = trial.map((v, i) => v + s * dx[i]);
        best = cand;
        if (norm(assemble(cand, target, null)) < r0 * (1 - 0.1 * s)) break;
        s *= 0.5;
      }
      trial.set(best);
    }
    if (ok) {
      u.set(trial);
      done = target;
      residuals = hist;
      step *= 1.6;
    } else {
      step *= 0.35;
      failures++;
    }
  }

  const x = X.map((v, i) => v + u[i]);
  const hoop = new Float64Array(nodes);
  const count = new Float64Array(nodes);
  for (let e = 0; e < nel; e++) {
    gradient(centre[e], e, u);
    const Jc = F[0] * F[3] - F[1] * F[2];
    const pc = m.k * (Jc - 1);
    gps[e].forEach((q, g) => {
      gradient(q, e, u);
      piola(F, m, q.fx, q.fy, q.fz2, P);
      const J = F[0] * F[3] - F[1] * F[2];
      const sxx = (P[0] * F[0] + P[1] * F[1]) / J + pc;
      const syy = (P[2] * F[2] + P[3] * F[3]) / J + pc;
      const sxy = (P[0] * F[2] + P[1] * F[3]) / J;
      const n = quads[4 * e + g];
      const r = Math.hypot(x[2 * n], x[2 * n + 1]);
      const tx = -x[2 * n + 1] / r;
      const ty = x[2 * n] / r;
      hoop[n] += tx * tx * sxx + 2 * tx * ty * sxy + ty * ty * syy;
      count[n]++;
    });
  }
  let peak = { value: -Infinity, node: 0 };
  let maxDisplacement = 0;
  for (let i = 0; i < nodes; i++) {
    hoop[i] /= count[i];
    if (hoop[i] > peak.value) peak = { value: hoop[i], node: i };
    maxDisplacement = Math.max(maxDisplacement, Math.hypot(u[2 * i], u[2 * i + 1]));
  }
  const wall = [X, x].map((c) => {
    let s = 0;
    for (let t = 0; t < NT; t++) s += Math.hypot(c[2 * nid(t, NR)] - c[2 * nid(t, 0)], c[2 * nid(t, NR) + 1] - c[2 * nid(t, 0) + 1]);
    return s / NT;
  }) as [number, number];
  // Stress is scale-free, so a smaller vessel of the same shape only rescales lengths
  const scale = options.scale ?? 1;
  if (scale !== 1) {
    for (let i = 0; i < X.length; i++) {
      X[i] *= scale;
      x[i] *= scale;
    }
    maxDisplacement *= scale;
    wall[0] *= scale;
    wall[1] *= scale;
  }
  return {
    X, x, quads, hoop, peak, maxDisplacement, wall, reached: done, converged: done >= p.load - 1e-9,
    newtonIterations: iterations, residuals, nTheta: NT, nR: NR,
  };
}

export const ringNode = nid;
