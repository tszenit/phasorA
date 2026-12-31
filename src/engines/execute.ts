import { runForward, runInverse, type BioResult } from "./biomech/biomechEngine";
import type { BioParams, PinnResult } from "./biomech/types";
import { judgeAnswer, type Answer, type BenchCase, type Verdict } from "./mri/bench";
import { acquire, evaluate, reconstruct } from "./mri/mriEngine";
import { decodeNet, type NetWeights } from "./mri/phasorNet";
import type { AcquisitionInfo, Metrics, MriParams, ReconMethod } from "./mri/types";
import { runNeuro } from "./neuro/neuroEngine";
import type { NeuroParams, NeuroResult } from "./neuro/types";

export interface MriJob { kind: "mri"; params: MriParams; methods: ReconMethod[]; fast: boolean }
export interface NeuroJob { kind: "neuro"; params: NeuroParams }
export interface BioJob { kind: "bio"; params: BioParams; inverse: boolean; fast: boolean }
export interface BenchJob { kind: "bench"; case: BenchCase; answer: Answer }
export type Job = MriJob | NeuroJob | BioJob | BenchJob;

export type Part =
  | { type: "acquisition"; reference: Float32Array; kspace: Float32Array; info: AcquisitionInfo; trace: { t: number; mm: number }[] }
  | { type: "image"; method: ReconMethod; image: Float32Array; metrics: Metrics; ms: number }
  | { type: "neuro"; result: NeuroResult }
  | { type: "bio"; result: BioResult }
  | { type: "pinn"; result: PinnResult }
  | { type: "verdict"; verdict: Verdict }
  | { type: "done"; ms: number };

let net: Promise<NetWeights> | null = null;
const loadNet = () => (net ??= import("../data/phasornet0").then((m) => decodeNet(m.PHASORNET_0)));

/** Runs one job, emitting results as soon as each stage finishes. `stale` stops superseded work. */
export async function execute(job: Job, emit: (part: Part) => void, stale: () => Promise<boolean>): Promise<void> {
  const t0 = performance.now();
  if (job.kind === "mri") {
    const { params, fast } = job;
    const acq = acquire(params, { fast });
    emit({ type: "acquisition", reference: acq.reference, kspace: acq.kspaceView, info: acq.info, trace: acq.trace });
    for (const method of job.methods) {
      if (await stale()) return;
      const weights = method === "ai" ? await loadNet() : null;
      const t = performance.now();
      const image = reconstruct(acq, method, params.lambda, weights, fast);
      emit({ type: "image", method, image, metrics: evaluate(image, acq), ms: performance.now() - t });
    }
  } else if (job.kind === "bench") {
    emit({ type: "verdict", verdict: judgeAnswer(job.case, job.answer) });
  } else if (job.kind === "neuro") {
    emit({ type: "neuro", result: runNeuro(job.params) });
  } else {
    emit({ type: "bio", result: runForward(job.params) });
    if (job.inverse) {
      if (await stale()) return;
      emit({ type: "pinn", result: runInverse(job.params, job.fast ? 600 : 1600) });
    }
  }
  emit({ type: "done", ms: performance.now() - t0 });
}
