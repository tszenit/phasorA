import type { ActionPotential, BioParams, PvResult } from "./types";

const BEAT = 0.8; // s
const V0 = 12; // mL

/** Normalised time-varying elastance (double-Hill, Stergiopulos et al. 1996). */
export function elastance(t: number): number {
  const u = (t % BEAT) / BEAT;
  const a = (u / 0.303) ** 1.32;
  const b = 1 / (1 + (u / 0.508) ** 21.9);
  return 1.672 * (a / (1 + a)) * b;
}

/** Stiffer tissue (higher E) steepens the end-diastolic relation. */
const edpvr = (v: number, modulus: number) => 1.1 * (Math.exp(0.017 * (modulus / 40) ** 0.45 * (v - V0)) - 1);

/** Left ventricle against a three-element Windkessel, integrated to steady state. */
export function pvLoop(p: BioParams): PvResult {
  const dt = 0.0004;
  const R = 1.0; // mmHg s/mL
  const Zc = 0.05;
  const C = 1.4; // mL/mmHg
  const Rv = 0.012;
  let v = 110;
  let pa = 85;
  const loop: { v: number; p: number }[] = [];
  const beats = 14;
  const n = Math.round(BEAT / dt);
  for (let b = 0; b < beats; b++)
    for (let i = 0; i < n; i++) {
      const e = elastance(i * dt);
      const act = p.contractility * (v - V0);
      const pas = edpvr(v, p.modulus);
      const lv = e * act + (1 - e) * pas;
      const qin = Math.max(0, (p.preload - lv) / Rv);
      const qout = lv > pa ? (lv - pa) / (Zc + 0.01) : 0;
      v += dt * (qin - qout);
      pa += (dt * (qout - pa / R)) / C;
      if (b === beats - 1 && i % 8 === 0) loop.push({ v, p: lv });
    }
  const vs = loop.map((q) => q.v);
  const edv = Math.max(...vs);
  const esv = Math.min(...vs);
  const es = loop.reduce((m, q) => (q.p / (q.v - V0) > m.p / (m.v - V0) ? q : m));
  return {
    loop, edv, esv, sv: edv - esv, ef: (edv - esv) / edv, esp: es.p, edp: edpvr(edv, p.modulus), v0: V0,
    edpvr: Array.from({ length: 40 }, (_, i) => {
      const x = V0 + (i / 39) * 170;
      return { x, y: edpvr(x, p.modulus) };
    }),
  };
}

const D_LONG = 1.171e-3; // cm^2/ms
const ANISOTROPY = 9; // longitudinal / transverse diffusivity, about 3:1 in velocity

/** Bueno-Orovio et al. (2008) minimal human epicardial model on a 1D cable crossing the tissue. */
export function actionPotential(p: Pick<BioParams, "fiber">): ActionPotential {
  const c2 = Math.cos((p.fiber * Math.PI) / 180) ** 2;
  const D = D_LONG * (c2 + (1 - c2) / ANISOTROPY);
  const nx = 80;
  const dx = 0.025 * Math.sqrt(D / D_LONG); // resolve the front equally at every angle
  const dt = 0.05;
  const T = 520;
  const u = new Float64Array(nx);
  const v = new Float64Array(nx).fill(1);
  const w = new Float64Array(nx).fill(1);
  const s = new Float64Array(nx);
  const nu = new Float64Array(nx);
  const act = new Float64Array(nx).fill(-1);
  const trace: { t: number; mv: number }[] = [];
  const distal: { t: number; mv: number }[] = [];
  const A = 25;
  const B = 65;
  const k = (D * dt) / (dx * dx);
  const steps = Math.round(T / dt);
  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    for (let j = 0; j < nx; j++) {
      const U = u[j];
      const hv = U >= 0.3 ? 1 : 0;
      const hw = U >= 0.13 ? 1 : 0;
      const ho = U >= 0.006 ? 1 : 0;
      const tauVm = ho ? 1150 : 60;
      const tauWm = 60 + ((15 - 60) * (1 + Math.tanh(65 * (U - 0.03)))) / 2;
      const tauSo = 30.0181 + ((0.9957 - 30.0181) * (1 + Math.tanh(2.0458 * (U - 0.65)))) / 2;
      const tauO = ho ? 6 : 400;
      const vInf = U < 0.006 ? 1 : 0;
      const wInf = ho ? 0.94 : 1 - U / 0.07;
      const fi = (-v[j] * hv * (U - 0.3) * (1.55 - U)) / 0.11;
      const so = (U * (1 - hw)) / tauO + hw / tauSo;
      const si = (-hw * w[j] * s[j]) / 1.8875;
      const stim = j < 4 && t >= 5 && t < 7 ? 0.5 : 0;
      const lap = (j > 0 ? u[j - 1] : u[j]) - 2 * U + (j < nx - 1 ? u[j + 1] : u[j]);
      nu[j] = U + k * lap + dt * (stim - fi - so - si);
      v[j] += dt * (hv ? -v[j] / 1.4506 : (vInf - v[j]) / tauVm);
      w[j] += dt * (hw ? -w[j] / 200 : (wInf - w[j]) / tauWm);
      s[j] += (dt * ((1 + Math.tanh(2.0994 * (U - 0.9087))) / 2 - s[j])) / (hw ? 16 : 2.7342);
      if (act[j] < 0 && nu[j] >= 0.5) act[j] = t;
    }
    u.set(nu);
    if (i % 20 === 0) {
      trace.push({ t, mv: 85.7 * u[A] - 84 });
      distal.push({ t, mv: 85.7 * u[B] - 84 });
    }
  }
  const peak = Math.max(...trace.map((q) => q.mv));
  const level = peak - 0.9 * (peak + 84);
  const end = trace.find((q) => q.t > act[A] + 60 && q.mv < level)?.t ?? T;
  return { trace, distal, cv: (((B - A) * dx) / (act[B] - act[A])) * 10, apd90: end - act[A] };
}
