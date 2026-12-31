import { complexImage, plan, type ComplexImage } from "../shared/fft";
import { Rng } from "../shared/rng";
import { computeMetrics } from "./metrics";
import { buildMotion, scanTime, warp, type MotionModel } from "./motion";
import { getPhantom, renderPhantom } from "./phantom";
import { phasorNet, type NetWeights } from "./phasorNet";
import { magnitude, motionCompensate, tvReconstruction, zeroFilled } from "./recon";
import { buildSampling, CENTRE, type Sampling } from "./sampling";
import { noiseSigma, tissueSignal } from "./signal";
import { N, type AcquisitionInfo, type Metrics, type MriParams, type ReconMethod } from "./types";

export interface Acquisition {
  reference: Float32Array;
  /** k-space handed to the reconstructions */
  y: ComplexImage;
  mask: Uint8Array;
  /** log-magnitude k-space scaled to 0..1 */
  kspaceView: Float32Array;
  info: AcquisitionInfo;
  trace: { t: number; mm: number }[];
  roi: Uint8Array;
}

/** Relative error of the motion estimate used by the non-rigid correction. */
const ESTIMATE_ERROR = 0.06;
const GATE_WINDOW = 0.25;

function gate(sampling: Sampling, motion: MotionModel): { mask: Uint8Array; kept: number } {
  const mask = sampling.mask.slice();
  let total = 0;
  let kept = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    total++;
    if (motion.states[motion.stateOf[i]].s <= GATE_WINDOW) kept++;
    else mask[i] = 0;
  }
  return { mask, kept: kept / total };
}

/** Simulates the measurement: contrast, motion, sampling and thermal noise. */
export function acquire(p: MriParams, options: { fast?: boolean } = {}): Acquisition {
  const fft = plan(N);
  const image = renderPhantom(p);
  const reference = magnitude(image);
  const sampling = buildSampling(p);
  const motion = buildMotion(p, sampling);
  const sigma = noiseSigma(p);
  const y = complexImage(N * N);

  if (motion) {
    // Non-Cartesian shots all cross the k-space centre, so it is averaged over the
    // motion states that contribute; corrections keep only the reference-like ones.
    const centre = (i: number) =>
      p.trajectory !== "cartesian" && Math.hypot((i % N) - N / 2, Math.floor(i / N) - N / 2) < CENTRE * (p.matrix / 2);
    const share = motion.states.map(() => 0);
    for (let i = 0; i < motion.stateOf.length; i++) if (sampling.mask[i]) share[motion.stateOf[i]]++;
    const rest = motion.states.reduce((best, st, s) => (share[s] > 0 && st.s < motion.states[best].s ? s : best), share.findIndex((v) => v > 0));
    const weights = share.map((v, s) =>
      p.correction === "off" ? v : p.correction === "nonrigid" ? Number(s === rest) : motion.states[s].s <= GATE_WINDOW ? v : 0,
    );
    const total = weights.reduce((a, b) => a + b, 0);
    if (total === 0) weights[rest] = 1;
    const norm = total || 1;
    const tmp = complexImage(N * N);
    const k = complexImage(N * N);
    motion.states.forEach((state, s) => {
      if (share[s] === 0) return;
      fft.forward2(warp(image, state, tmp), k);
      for (let i = 0; i < y.re.length; i++) {
        if (!sampling.mask[i]) continue;
        const w = centre(i) ? weights[s] / norm : Number(motion.stateOf[i] === s);
        y.re[i] += w * k.re[i];
        y.im[i] += w * k.im[i];
      }
    });
    for (let i = 0; i < motion.stateOf.length; i++) if (sampling.mask[i] && centre(i)) motion.stateOf[i] = rest;
  } else {
    const k = fft.forward2(image);
    for (let i = 0; i < y.re.length; i++)
      if (sampling.mask[i]) {
        y.re[i] = k.re[i];
        y.im[i] = k.im[i];
      }
  }
  const rng = new Rng(20240517);
  for (let i = 0; i < y.re.length; i++) {
    const a = rng.normal();
    const b = rng.normal();
    if (sampling.mask[i]) {
      y.re[i] += sigma * a;
      y.im[i] += sigma * b;
    }
  }

  let mask = sampling.mask;
  let kept = 1;
  let data = y;
  if (motion && p.correction === "gated") {
    ({ mask, kept } = gate(sampling, motion));
    for (let i = 0; i < mask.length; i++)
      if (!mask[i]) {
        y.re[i] = 0;
        y.im[i] = 0;
      }
  } else if (motion && p.correction === "nonrigid") {
    const estimated = buildMotion(p, sampling, 1 - ESTIMATE_ERROR);
    if (estimated) data = motionCompensate(y, mask, { ...estimated, stateOf: motion.stateOf }, options.fast ? 4 : 12);
  }

  let samples = 0;
  let peak = 0;
  const kspaceView = new Float32Array(N * N);
  for (let i = 0; i < mask.length; i++) {
    samples += mask[i];
    kspaceView[i] = Math.log1p(Math.hypot(data.re[i], data.im[i]) * 40);
    peak = Math.max(peak, kspaceView[i]);
  }
  for (let i = 0; i < kspaceView.length; i++) kspaceView[i] = mask[i] ? 0.06 + (0.94 * kspaceView[i]) / peak : 0;

  const { roi, key } = getPhantom(p.anatomy);
  const rEff = (p.matrix * p.matrix) / samples;
  // Larger voxels gain signal, skipped samples cost sqrt(R); g-factor of one coil is not modelled
  const imageNoise = sigma * (p.matrix / N) * Math.sqrt(rEff);
  const sA = tissueSignal(p, key[0]);
  const sB = tissueSignal(p, key[1]);
  return {
    reference,
    y: data,
    mask,
    kspaceView,
    roi,
    trace: motion?.trace ?? [],
    info: {
      rEff,
      gateEfficiency: kept,
      scanTime: scanTime(p, sampling.shots),
      sigma,
      thermalSnr: sA / imageNoise,
      cnr: Math.abs(sA - sB) / imageNoise,
      shots: sampling.shots,
      samples,
    },
  };
}

export function reconstruct(acq: Acquisition, method: ReconMethod, lambda: number, net: NetWeights | null, fast = false): Float32Array {
  if (method === "cs") return magnitude(tvReconstruction(acq.y, acq.mask, lambda, fast ? 12 : 40));
  if (method === "ai") {
    if (!net) throw new Error("PhasorNet weights are not loaded");
    return magnitude(phasorNet(net, acq.y, acq.mask, acq.info.sigma));
  }
  return magnitude(zeroFilled(acq.y));
}

export const evaluate = (img: Float32Array, acq: Acquisition): Metrics => computeMetrics(img, acq.reference, N, acq.roi);
