import type { BioParams, VentilationResult } from "./types";

/**
 * Volume-controlled ventilation of a single-compartment "baby lung".
 *
 * The aerated volume shrinks with injury while its intrinsic (specific) elastance stays
 * near 13.5 cmH2O (Chiumello et al. 2008), so the same tidal volume strains less tissue more.
 */
const PBW = 70; // kg, predicted body weight
const FRC = 2.4; // L, healthy resting volume
const SPECIFIC_ELASTANCE = 13.5; // cmH2O
const CHEST_WALL = 5; // cmH2O/L
const RESISTANCE = 10; // cmH2O s/L
const FLOW = 0.8; // L/s, square inspiratory flow
const PAUSE = 0.35; // s
const STRAIN_LIMIT = 2.2; // stiffening approaches total lung capacity

const lungPressure = (v: number, v0: number): number => {
  const s = v / v0;
  return SPECIFIC_ELASTANCE * s * (1 + (s / STRAIN_LIMIT) ** 4);
};

export function ventilate(p: Pick<BioParams, "vt" | "peep" | "rr" | "aeration">): VentilationResult {
  const v0 = FRC * p.aeration;
  const static_ = (v: number) => lungPressure(v, v0) + CHEST_WALL * v;
  let lo = 0;
  let hi = 6;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (static_(mid) < p.peep) lo = mid;
    else hi = mid;
  }
  const vee = lo;
  const vt = (p.vt * PBW) / 1000;
  const plateau = static_(vee + vt);
  const peak = plateau + RESISTANCE * FLOW;
  const driving = plateau - p.peep;

  const cycle = 60 / p.rr;
  const ti = vt / FLOW;
  const dt = 0.01;
  const wave: VentilationResult["wave"] = [];
  const loop: VentilationResult["loop"] = [];
  let v = vee;
  for (let t = 0; t <= cycle; t += dt) {
    let paw: number;
    let flow: number;
    if (t < ti) {
      flow = FLOW;
      v = vee + FLOW * t;
      paw = static_(v) + RESISTANCE * FLOW;
    } else if (t < ti + PAUSE) {
      flow = 0;
      v = vee + vt;
      paw = plateau;
    } else {
      // Passive exhalation; a fifth of the resistance sits in the expiratory valve
      flow = -(static_(v) - p.peep) / (RESISTANCE * 1.2);
      v += flow * dt;
      paw = p.peep - RESISTANCE * 0.2 * flow;
    }
    wave.push({ t, p: paw, flow });
    loop.push({ p: paw, v: v * 1000 });
  }
  const statics = Array.from({ length: 50 }, (_, i) => {
    const q = (i / 49) * Math.max(1, (vee + vt) * 1.25);
    return { p: static_(q), v: q * 1000 };
  });
  return {
    wave, loop, statics, plateau, peak, driving,
    compliance: (vt * 1000) / driving,
    stress: lungPressure(vee + vt, v0),
    strain: (vee + vt) / v0,
    /** Gattinoni et al. 2016, simplified for square flow */
    power: 0.098 * p.rr * vt * (peak - driving / 2),
    trapped: Math.max(0, (v - vee) * 1000),
    tidal: vt * 1000,
  };
}
export const CMH2O_TO_KPA = 0.0980665;
