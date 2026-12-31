import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { complexImage, plan } from "../src/engines/shared/fft";
import { Rng } from "../src/engines/shared/rng";
import { computeMetrics } from "../src/engines/mri/metrics";
import { buildMotion, warp, warpAdjointAdd } from "../src/engines/mri/motion";
import { acquire, evaluate, reconstruct } from "../src/engines/mri/mriEngine";
import { buildSampling } from "../src/engines/mri/sampling";
import { ernstAngle, noiseSigma, relativeSnr, steadyState } from "../src/engines/mri/signal";
import { relaxation } from "../src/engines/mri/tissue";
import { N, type Trajectory } from "../src/engines/mri/types";
import { base } from "./helpers";

const random = (seed: number) => {
  const r = new Rng(seed);
  const a = complexImage(N * N);
  for (let i = 0; i < a.re.length; i++) {
    a.re[i] = r.normal();
    a.im[i] = r.normal();
  }
  return a;
};
const inner = (a: ReturnType<typeof random>, b: ReturnType<typeof random>) => {
  let s = 0;
  for (let i = 0; i < a.re.length; i++) s += a.re[i] * b.re[i] + a.im[i] * b.im[i];
  return s;
};

describe("Fourier transform", () => {
  it("is unitary and invertible", () => {
    const x = random(1);
    const k = plan(N).forward2(x);
    expect(inner(k, k) / inner(x, x)).toBeCloseTo(1, 5);
    const y = plan(N).inverse2(k);
    expect(Math.max(...Array.from(y.re.subarray(0, 4000), (v, i) => Math.abs(v - x.re[i])))).toBeLessThan(1e-4);
  });
  it("puts the image sum at the centre of k-space", () => {
    const x = complexImage(N * N);
    x.re.fill(1);
    const k = plan(N).forward2(x);
    expect(k.re[(N / 2) * N + N / 2]).toBeCloseTo(N, 3);
  });
});

describe("signal model", () => {
  it("peaks at the Ernst angle", () => {
    const r = relaxation("wm", 1.5);
    const s = (flip: number) => steadyState({ sequence: "gre", tr: 20, te: 5, flip }, r);
    const e = ernstAngle(20, r.t1);
    expect(s(e)).toBeGreaterThan(s(e - 3));
    expect(s(e)).toBeGreaterThan(s(e + 3));
  });
  it("returns tabulated relaxation times and shortens T1 at low field", () => {
    expect(relaxation("myocardium", 0.55).t1).toBeCloseTo(701, 3);
    expect(relaxation("blood", 0.55).t2).toBeCloseTo(263, 3);
    expect(relaxation("wm", 0.55).t1).toBeLessThan(relaxation("wm", 3).t1);
  });
  it("scales SNR with field between B0 and B0^(7/4)", () => {
    expect(relativeSnr(1.5)).toBe(1);
    expect(relativeSnr(3)).toBeGreaterThan(1.9);
    expect(relativeSnr(3)).toBeLessThan(2.3);
    expect(Math.log(relativeSnr(0.05) / relativeSnr(0.025)) / Math.log(2)).toBeCloseTo(1.75, 1);
    expect(noiseSigma({ b0: 1.5, slice: 5, averages: 4 })).toBeCloseTo(0.006);
  });
});

describe("sampling", () => {
  it.each(["poisson", "radial", "spiral"] as Trajectory[])("%s reaches the requested acceleration", (trajectory) => {
    for (const r of [2, 4, 8]) {
      const s = buildSampling({ trajectory, r, matrix: 256 });
      const eff = (N * N) / s.mask.reduce((a, b) => a + b, 0);
      expect(eff).toBeGreaterThan(r * 0.93);
      expect(eff).toBeLessThan(r * 1.07);
    }
  });
});

describe("motion", () => {
  it("has an exact adjoint", () => {
    const p = { ...base, motion: "rigid" as const, motionAmp: 6 };
    const m = buildMotion(p, buildSampling(p))!.states[4];
    const x = random(2);
    const y = random(3);
    const back = complexImage(N * N);
    warpAdjointAdd(y, m, back);
    expect(inner(warp(x, m), y)).toBeCloseTo(inner(x, back), 0);
  });
  const p = { ...base, anatomy: "cardiac" as const, sequence: "bssfp" as const, tr: 4, te: 2, flip: 70, slice: 8, trajectory: "radial" as const, r: 2, motion: "respiratory" as const, motionAmp: 14 };
  const score = (correction: "off" | "gated" | "nonrigid") => {
    const a = acquire({ ...p, correction });
    return { psnr: evaluate(reconstruct(a, "cs", 0.003, null), a).psnr, r: a.info.rEff };
  };
  it("is recovered by both corrections; gating pays in acceleration", () => {
    const off = score("off");
    const gated = score("gated");
    const nonrigid = score("nonrigid");
    expect(gated.psnr).toBeGreaterThan(off.psnr + 3);
    expect(nonrigid.psnr).toBeGreaterThan(off.psnr + 3);
    expect(gated.r).toBeGreaterThan(nonrigid.r * 1.3);
  });
});

describe("reconstruction", () => {
  it("compressed sensing beats zero filling on incoherent sampling", () => {
    const a = acquire(base);
    const zf = evaluate(reconstruct(a, "zf", 0, null), a);
    const cs = evaluate(reconstruct(a, "cs", 0.003, null), a);
    expect(cs.psnr).toBeGreaterThan(zf.psnr + 3);
    expect(cs.ssim).toBeGreaterThan(zf.ssim);
  });
  it("matches scikit-image PSNR and SSIM", () => {
    const ref = JSON.parse(readFileSync(new URL("./skimage.fixture.json", import.meta.url), "utf8"));
    const n = 64;
    const a = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = Math.min(1, Math.max(0, Math.sin(x / 7) * Math.cos(y / 9) * 0.5 + 0.5));
    const top = Math.max(...a);
    const b = a.map((v) => v / top);
    const c = b.map((v, i) => Math.max(0, v + 0.08 * Math.cos((i % n) * 1.7 + Math.floor(i / n) * 0.9)));
    const m = computeMetrics(c, b, n);
    expect(m.psnr).toBeCloseTo(ref.psnr, 2);
    expect(m.ssim).toBeCloseTo(ref.ssim, 3);
  });
});
