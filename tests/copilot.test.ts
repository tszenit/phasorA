import { describe, expect, it } from "vitest";
import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, normalizeBio, normalizeMri, normalizeNeuro } from "../src/data/parameters";
import { runForward, runInverse } from "../src/engines/biomech/biomechEngine";
import type { BioParams } from "../src/engines/biomech/types";
import { acquire, evaluate, reconstruct } from "../src/engines/mri/mriEngine";
import type { MriParams, ReconMethod } from "../src/engines/mri/types";
import { runNeuro } from "../src/engines/neuro/neuroEngine";
import type { NeuroParams } from "../src/engines/neuro/types";
import { localAnalysis, type CopilotContext } from "../src/services/copilot";
import type { MriResult } from "../src/store/types";

const blank = { params: { mri: DEFAULT_MRI, neuro: DEFAULT_NEURO, bio: DEFAULT_BIO }, results: { mri: null, neuro: null, bio: null }, level: 2, lang: "en", intent: "diagnose", method: "cs" } as const;

function mri(p: MriParams, method: ReconMethod = "cs") {
  const a = acquire(p, { fast: true });
  const image = reconstruct(a, method, p.lambda, null, true);
  const result: MriResult = { reference: a.reference, kspace: a.kspaceView, info: a.info, trace: a.trace, images: { [method]: { image, metrics: evaluate(image, a), ms: 0 } }, params: p };
  const context: CopilotContext = { ...blank, discipline: "mri", method, params: { ...blank.params, mri: p }, results: { ...blank.results, mri: result } };
  return { psnr: result.images[method]!.metrics.psnr, top: localAnalysis(context)[0] };
}
function neuro(p: NeuroParams) {
  const r = runNeuro(p);
  return { r, top: localAnalysis({ ...blank, discipline: "neuro", params: { ...blank.params, neuro: p }, results: { ...blank.results, neuro: r } })[0] };
}
function bio(p: BioParams, inverse = false) {
  const r = { ...runForward(p), pinn: inverse ? runInverse(p, 800) : null };
  return { r, top: localAnalysis({ ...blank, discipline: "bio", params: { ...blank.params, bio: p }, results: { ...blank.results, bio: r } })[0] };
}

describe("suggested fixes measurably improve the result", () => {
  const respiratory = { anatomy: "cardiac", sequence: "bssfp", tr: 4, te: 2, flip: 60, slice: 8, motion: "respiratory", motionAmp: 12 } as const;
  it.each([
    ["stack", { b0: 0.55, r: 4, motion: "rigid" as const, motionAmp: 6 }, 3],
    ["stack", { ...respiratory, b0: 0.55, r: 4, trajectory: "cartesian" as const }, 3],
    ["motion", { ...respiratory, r: 2, trajectory: "radial" as const }, 3],
    ["gate", { motion: "rigid" as const, motionAmp: 6, correction: "gated" as const }, 2],
    ["coherent", { trajectory: "cartesian" as const }, 3],
    ["noise", { b0: 0.55, slice: 3 }, 2],
  ])("MRI %s", (id, patch, gain) => {
    const p = normalizeMri({ ...DEFAULT_MRI, ...patch } as MriParams);
    const before = mri(p);
    expect(before.top.id).toBe(id);
    const after = mri(normalizeMri({ ...p, ...(before.top.fix!.patch as Partial<MriParams>) }));
    expect(after.psnr).toBeGreaterThan(before.psnr + gain);
  });
  it("neuro: blinks without ICA, wrong band, missing notch", () => {
    for (const [id, patch] of [["ocular", { ica: false }], ["band", { lowCut: 11, highCut: 18 }], ["mains", { notch: 60 }]] as const) {
      const p = normalizeNeuro({ ...DEFAULT_NEURO, ...patch } as NeuroParams);
      const before = neuro(p);
      expect(before.top.id).toBe(id);
      const after = neuro(normalizeNeuro({ ...p, ...(before.top.fix!.patch as Partial<NeuroParams>) }));
      if (id === "band") expect(after.r.decoder.accuracy).toBeGreaterThan(before.r.decoder.accuracy);
      else expect(after.r.snrMean).toBeGreaterThan(before.r.snrMean + (id === "mains" ? 0.3 : 2)); // with ICA on, a component absorbs most of the hum;
    }
  });
  it("biomechanics: over-weighted physics, failing pump, injurious ventilation", () => {
    const over = bio({ ...DEFAULT_BIO, logLambda: 2 }, true);
    expect(over.top.id).toBe("over");
    const fixed = bio(normalizeBio({ ...DEFAULT_BIO, ...(over.top.fix!.patch as Partial<BioParams>) }), true);
    expect(Math.abs(fixed.r.pinn!.eHat - 40)).toBeLessThan(Math.abs(over.r.pinn!.eHat - 40) / 3);
    expect(bio({ ...DEFAULT_BIO, contractility: 1 }).top.id).toBe("ef");
    const lung = bio({ ...DEFAULT_BIO, organ: "lung", modulus: 15, vt: 10, aeration: 0.35 });
    expect(lung.top.id).toBe("driving");
    expect(bio(normalizeBio({ ...DEFAULT_BIO, organ: "lung", modulus: 15, aeration: 0.35, ...(lung.top.fix!.patch as Partial<BioParams>) })).r.lung.driving).toBeLessThan(15);
  });
  it("defaults are healthy in every discipline", () => {
    expect(mri(DEFAULT_MRI).top.severity).toBe("ok");
    expect(neuro(DEFAULT_NEURO).top.severity).toBe("ok");
    expect(bio(DEFAULT_BIO, true).top.severity).toBe("ok");
    expect(bio({ ...DEFAULT_BIO, organ: "lung", modulus: 15 }).top.severity).toBe("ok");
  });
});
