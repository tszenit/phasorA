import type { MriParams } from "./types";
import { relaxation, type Relaxation, type Tissue } from "./tissue";

/** Steady-state transverse signal at the echo, relative to M0 of water. */
export function steadyState(p: Pick<MriParams, "sequence" | "tr" | "te" | "flip">, r: Relaxation): number {
  if (r.pd === 0) return 0;
  const e1 = Math.exp(-p.tr / r.t1);
  const a = (p.flip * Math.PI) / 180;
  if (p.sequence === "se") {
    return r.pd * (1 - e1) * Math.exp(-p.te / r.t2);
  }
  if (p.sequence === "gre") {
    return (r.pd * Math.sin(a) * (1 - e1) * Math.exp(-p.te / r.t2s)) / (1 - Math.cos(a) * e1);
  }
  const e2 = Math.exp(-p.tr / r.t2);
  return (r.pd * Math.sin(a) * (1 - e1) * Math.exp(-p.te / r.t2)) / (1 - (e1 - e2) * Math.cos(a) - e1 * e2);
}

export const tissueSignal = (p: MriParams, t: Tissue): number => steadyState(p, relaxation(t, p.b0));

/** Ernst angle in degrees for a given T1. */
export const ernstAngle = (tr: number, t1: number): number => (Math.acos(Math.exp(-tr / t1)) * 180) / Math.PI;

/** Field below which receive-coil noise dominates over body noise, T. */
const NOISE_CROSSOVER = 0.25;

function hoult(b0: number): number {
  // Hoult & Lauterbur 1979: signal ~ B0^2, coil noise power ~ B0^(1/2), body noise power ~ B0^2
  return (b0 * b0) / Math.sqrt(NOISE_CROSSOVER ** 1.5 * Math.sqrt(b0) + b0 * b0);
}

/** Intrinsic SNR relative to 1.5 T. */
export const relativeSnr = (b0: number): number => hoult(b0) / hoult(1.5);

const SIGMA_REF = 0.012; // 1.5 T, 5 mm slice, one average

/** Noise standard deviation per k-space sample (per real/imaginary channel). */
export const noiseSigma = (p: Pick<MriParams, "b0" | "slice" | "averages">): number =>
  (SIGMA_REF * (5 / p.slice)) / (Math.sqrt(p.averages) * relativeSnr(p.b0));
