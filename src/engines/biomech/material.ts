import type { BioParams, CurvePoint } from "./types";

/**
 * Holzapfel-Ogden-type tissue:
 *   W = a/2b (exp(b (I1-3)) - 1) - a ln J + k/2 (J-1)^2 + af/2bf (exp(bf (I4-1)^2) - 1)
 * `a` and `k` follow from the small-strain modulus E and Poisson ratio.
 */
export interface Material { a: number; b: number; af: number; bf: number; k: number }

export function material(p: BioParams): Material {
  const a = p.modulus / (2 * (1 + p.nu));
  return { a, b: 5, af: 1.6 * a, bf: 9, k: p.modulus / (3 * (1 - 2 * p.nu)) };
}

const cap = (v: number) => Math.exp(Math.min(v, 30));

/** Deviatoric + fibre part of the first Piola stress in plane strain. F = [f11, f12, f21, f22]. */
export function piola(F: Float64Array, m: Material, fx: number, fy: number, fz2: number, P: Float64Array): void {
  const [a11, a12, a21, a22] = F;
  const J = Math.max(1e-6, a11 * a22 - a12 * a21);
  const i1 = a11 * a11 + a12 * a12 + a21 * a21 + a22 * a22 + 1;
  const g = m.a * cap(m.b * (i1 - 3));
  const h = m.a / J;
  P[0] = g * a11 - h * a22;
  P[1] = g * a12 + h * a21;
  P[2] = g * a21 + h * a12;
  P[3] = g * a22 - h * a11;
  const vx = a11 * fx + a12 * fy;
  const vy = a21 * fx + a22 * fy;
  const e = vx * vx + vy * vy + fz2 - 1;
  if (e > 0) {
    const s = 2 * m.af * e * cap(m.bf * e * e);
    P[0] += s * vx * fx;
    P[1] += s * vx * fy;
    P[2] += s * vy * fx;
    P[3] += s * vy * fy;
  }
}

/** Uniaxial Cauchy stress of incompressible tissue stretched at angle `deg` to its fibres. */
export function uniaxial(lambda: number, m: Material, deg: number): number {
  const c2 = Math.cos((deg * Math.PI) / 180) ** 2;
  const i1 = lambda * lambda + 2 / lambda;
  const i4 = lambda * lambda * c2 + (1 - c2) / lambda;
  let s = m.a * cap(m.b * (i1 - 3)) * (lambda * lambda - 1 / lambda);
  const e = i4 - 1;
  if (e > 0) s += 2 * m.af * e * cap(m.bf * e * e) * (lambda * lambda * c2 - (1 - c2) / (2 * lambda));
  return s;
}

export interface StressStrain { load: CurvePoint[]; unload: CurvePoint[]; elastic: CurvePoint[]; dissipated: number }

/** Peak rate of the sinusoidal test, 1/s */
const STRAIN_RATE = 0.25;

/** Load-unload test with Kelvin-Voigt viscosity: sigma = sigma_e + eta * d(ln lambda)/dt. */
export function stressStrain(p: BioParams): StressStrain {
  const m = material(p);
  const load: CurvePoint[] = [];
  const unload: CurvePoint[] = [];
  const elastic: CurvePoint[] = [];
  const n = 40;
  let area = 0;
  for (let i = 0; i <= n; i++) {
    const phase = (Math.PI * i) / n;
    const l = 1 + 0.07 * (1 - Math.cos(phase));
    const x = (l * l - 1) / 2;
    const e = uniaxial(l, m, p.fiber);
    const v = ((p.viscosity * STRAIN_RATE) / l) * Math.sin(phase);
    elastic.push({ x, y: e });
    load.push({ x, y: e + v });
    unload.push({ x, y: e - v });
    if (i > 0) area += ((load[i].y - unload[i].y + load[i - 1].y - unload[i - 1].y) / 2) * 0.07 * (Math.cos((Math.PI * (i - 1)) / n) - Math.cos(phase));
  }
  return { load, unload, elastic, dissipated: area };
}
