import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PHASORNET_0 } from "../src/data/phasornet0";
import { decodeNet, phasorNet } from "../src/engines/mri/phasorNet";
import { acquire, evaluate, reconstruct } from "../src/engines/mri/mriEngine";
import { complexImage, plan } from "../src/engines/shared/fft";
import { base } from "./helpers";

const net = decodeNet(PHASORNET_0);

describe("PhasorNet-0", () => {
  it("reproduces the PyTorch output", () => {
    const n = 256;
    const x = complexImage(n * n);
    const mask = new Uint8Array(n * n);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        x.re[i] = Math.exp(-((c - 120) ** 2 + (r - 140) ** 2) / 4000) + (Math.hypot(c - 150, r - 100) < 30 ? 0.4 : 0);
        x.im[i] = 0.1 * Math.sin(c / 9);
        mask[i] = Number((c * 7 + r * 13) % 4 === 0 || Math.hypot(c - 128, r - 128) < 12);
      }
    const k = plan(n).forward2(x);
    for (let i = 0; i < mask.length; i++)
      if (!mask[i]) {
        k.re[i] = 0;
        k.im[i] = 0;
      }
    const out = phasorNet(net, k, mask, 0.02);
    const ref = JSON.parse(readFileSync(new URL("./phasornet.fixture.json", import.meta.url), "utf8")) as { points: number[][]; norm: number };
    for (const [r, c, re, im] of ref.points) {
      expect(out.re[r * n + c]).toBeCloseTo(re, 3);
      expect(out.im[r * n + c]).toBeCloseTo(im, 3);
    }
    let s = 0;
    for (let i = 0; i < mask.length; i++) s += out.re[i] ** 2 + out.im[i] ** 2;
    expect(Math.sqrt(s) / ref.norm).toBeCloseTo(1, 4);
  });
  it("improves on zero filling on the held-out slice", () => {
    const a = acquire(base);
    expect(evaluate(reconstruct(a, "ai", 0, net), a).psnr).toBeGreaterThan(evaluate(reconstruct(a, "zf", 0, null), a).psnr + 3);
  });
});
