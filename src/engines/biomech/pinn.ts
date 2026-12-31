import { Rng } from "../shared/rng";
import type { BioParams, PinnResult } from "./types";

/**
 * A physics-informed neural network trained live.
 *
 * Inverse problem: noisy radial displacements u(r) of a pressurised thick-walled tube are
 * measured, and we want the wall stiffness. The network minimises
 *   L = mean |u(r_i) - u_i|^2 + lambda * mean |u'' + u'/r - u/r^2|^2.
 * Differentiation of the ODE residual is exact (second-order Taylor mode plus hand-written
 * reverse pass); tests/biomech.test.ts checks it against finite differences.
 */
const H = 16;
const RI = 22.5;
const RO = 32.1;

export class TinyPinn {
  // layers: 1 -> H -> H -> 1
  readonly theta: Float64Array;
  static readonly SIZE = 2 * H + (H * H + H) + (H + 1);
  constructor(seed: number) {
    const rng = new Rng(seed);
    this.theta = new Float64Array(TinyPinn.SIZE);
    let o = 0;
    for (let i = 0; i < H; i++) this.theta[o++] = rng.normal() * 1.4;
    for (let i = 0; i < H; i++) this.theta[o++] = rng.normal() * 0.8;
    for (let i = 0; i < H * H; i++) this.theta[o++] = rng.normal() / Math.sqrt(H);
    o += H;
    for (let i = 0; i < H; i++) this.theta[o++] = rng.normal() / Math.sqrt(H);
  }

  private z = Array.from({ length: 2 }, () => [new Float64Array(H), new Float64Array(H), new Float64Array(H)]);
  private a = Array.from({ length: 2 }, () => [new Float64Array(H), new Float64Array(H), new Float64Array(H)]);

  /** Returns u, u', u'' with respect to the network input x. */
  forward(x: number): [number, number, number] {
    const th = this.theta;
    const activate = (l: number) => {
      const [z0, z1, z2] = this.z[l];
      const [a0, a1, a2] = this.a[l];
      for (let i = 0; i < H; i++) {
        const t = Math.tanh(z0[i]);
        const d1 = 1 - t * t;
        const d2 = -2 * t * d1;
        a0[i] = t;
        a1[i] = d1 * z1[i];
        a2[i] = d2 * z1[i] * z1[i] + d1 * z2[i];
      }
    };
    for (let i = 0; i < H; i++) {
      this.z[0][0][i] = th[i] * x + th[H + i];
      this.z[0][1][i] = th[i];
      this.z[0][2][i] = 0;
    }
    activate(0);
    const w2 = 2 * H;
    const b2 = w2 + H * H;
    for (let i = 0; i < H; i++)
      for (let q = 0; q < 3; q++) {
        let s = q === 0 ? th[b2 + i] : 0;
        const src = this.a[0][q];
        for (let j = 0; j < H; j++) s += th[w2 + i * H + j] * src[j];
        this.z[1][q][i] = s;
      }
    activate(1);
    const w3 = b2 + H;
    const out: [number, number, number] = [th[w3 + H], 0, 0];
    for (let q = 0; q < 3; q++) for (let j = 0; j < H; j++) out[q] += th[w3 + j] * this.a[1][q][j];
    return out;
  }

  /** Accumulates d(loss)/d(theta) given the loss sensitivities to u, u', u''. Call after forward(x). */
  backward(x: number, g: [number, number, number], grad: Float64Array): void {
    const th = this.theta;
    const w2 = 2 * H;
    const b2 = w2 + H * H;
    const w3 = b2 + H;
    const bar = [new Float64Array(H), new Float64Array(H), new Float64Array(H)];
    for (let q = 0; q < 3; q++)
      for (let j = 0; j < H; j++) {
        grad[w3 + j] += g[q] * this.a[1][q][j];
        bar[q][j] = g[q] * th[w3 + j];
      }
    grad[w3 + H] += g[0];
    const through = (l: number) => {
      const [z0, z1, z2] = this.z[l];
      for (let i = 0; i < H; i++) {
        const t = Math.tanh(z0[i]);
        const d1 = 1 - t * t;
        const d2 = -2 * t * d1;
        const d3 = -2 * d1 * d1 + 4 * t * t * d1;
        const [p0, p1, p2] = [bar[0][i], bar[1][i], bar[2][i]];
        bar[0][i] = p0 * d1 + p1 * d2 * z1[i] + p2 * (d3 * z1[i] * z1[i] + d2 * z2[i]);
        bar[1][i] = p1 * d1 + p2 * 2 * d2 * z1[i];
        bar[2][i] = p2 * d1;
      }
    };
    through(1);
    const prev = [new Float64Array(H), new Float64Array(H), new Float64Array(H)];
    for (let i = 0; i < H; i++) {
      grad[b2 + i] += bar[0][i];
      for (let q = 0; q < 3; q++) {
        const v = bar[q][i];
        const src = this.a[0][q];
        for (let j = 0; j < H; j++) {
          grad[w2 + i * H + j] += v * src[j];
          prev[q][j] += v * th[w2 + i * H + j];
        }
      }
    }
    for (let q = 0; q < 3; q++) bar[q].set(prev[q]);
    through(0);
    for (let i = 0; i < H; i++) {
      grad[i] += bar[0][i] * x + bar[1][i];
      grad[H + i] += bar[0][i];
    }
  }
}

export interface PinnProblem {
  data: { r: number; u: number }[];
  scale: number;
  truth: (r: number) => number;
}

/** Lame solution for a tube under inner pressure, plane strain, mm. */
export function tubeProblem(p: BioParams): PinnProblem {
  const nu = p.nu;
  const pr = Math.max(0.2, p.load);
  const k = ((1 + nu) * pr * RI * RI) / (p.modulus * (RO * RO - RI * RI));
  const truth = (r: number) => k * ((1 - 2 * nu) * r + (RO * RO) / r);
  const rng = new Rng(31);
  const scale = truth(RI);
  const data = Array.from({ length: 14 }, (_, i) => {
    const r = RI + ((RO - RI) * (i + 0.5)) / 14;
    return { r, u: truth(r) + 0.04 * scale * rng.normal() };
  });
  return { data, scale, truth };
}

const toX = (r: number) => (2 * (r - RI)) / (RO - RI) - 1;
const DX = 2 / (RO - RI);

export function pinnLoss(net: TinyPinn, prob: PinnProblem, lambda: number, grad: Float64Array | null): { data: number; pde: number } {
  let ld = 0;
  let lp = 0;
  for (const q of prob.data) {
    const x = toX(q.r);
    const [u] = net.forward(x);
    const e = u - q.u / prob.scale;
    ld += (e * e) / prob.data.length;
    if (grad) net.backward(x, [(2 * e) / prob.data.length, 0, 0], grad);
  }
  const M = 24;
  const L = RO - RI;
  for (let i = 0; i < M; i++) {
    const r = RI + (L * i) / (M - 1);
    const x = toX(r);
    const [u, u1, u2] = net.forward(x);
    const c2 = L * L * DX * DX;
    const c1 = (L * L * DX) / r;
    const c0 = -(L * L) / (r * r);
    const e = c2 * u2 + c1 * u1 + c0 * u;
    lp += (e * e) / M;
    if (grad) {
      const s = (2 * lambda * e) / M;
      net.backward(x, [s * c0, s * c1, s * c2], grad);
    }
  }
  return { data: ld, pde: lp };
}

export function trainPinn(p: BioParams, iterations = 1600): PinnResult {
  const prob = tubeProblem(p);
  const lambda = 10 ** p.logLambda;
  const net = new TinyPinn(3);
  const n = TinyPinn.SIZE;
  const m = new Float64Array(n);
  const v = new Float64Array(n);
  const g = new Float64Array(n);
  const history: PinnResult["history"] = [];
  for (let it = 1; it <= iterations; it++) {
    g.fill(0);
    const l = pinnLoss(net, prob, lambda, g);
    const lr = 0.008 * (0.5 + 0.5 * Math.cos((Math.PI * it) / iterations)) + 1e-5;
    for (let i = 0; i < n; i++) {
      const d = g[i] / (1 + lambda);
      m[i] = 0.9 * m[i] + 0.1 * d;
      v[i] = 0.999 * v[i] + 0.001 * d * d;
      net.theta[i] -= (lr * (m[i] / (1 - 0.9 ** it))) / (Math.sqrt(v[i] / (1 - 0.999 ** it)) + 1e-9);
    }
    if (it === 1 || it % 40 === 0) history.push({ it, data: l.data, pde: l.pde });
  }
  const r = Array.from({ length: 49 }, (_, i) => RI + ((RO - RI) * i) / 48);
  const fit = r.map((q) => net.forward(toX(q))[0] * prob.scale);
  const truth = r.map(prob.truth);
  // Radial equilibrium integrated across the wall: p = int (sigma_theta - sigma_r) / r dr,
  // with sigma_theta - sigma_r = E / (1 + nu) (u / r - u'). Well conditioned near nu = 0.5.
  let integral = 0;
  const dr = (RO - RI) / 48;
  r.forEach((q, i) => {
    const [u, du] = net.forward(toX(q));
    integral += ((i === 0 || i === 48 ? 0.5 : 1) * dr * prob.scale * (u / q - du * DX)) / q;
  });
  const eHat = (Math.max(0.2, p.load) * (1 + p.nu)) / integral;
  return {
    r, truth, fit, history, eHat,
    data: prob.data.map((q) => ({ x: q.r, y: q.u })),
    rmse: Math.sqrt(fit.reduce((a, q, i) => a + (q - truth[i]) ** 2, 0) / r.length) / prob.scale,
  };
}
