import { describe, expect, it } from "vitest";
import { designFilter, filtfilt, response, welch, bandPower } from "../src/engines/neuro/dsp";
import { runNeuro } from "../src/engines/neuro/neuroEngine";
import { FS, type NeuroParams } from "../src/engines/neuro/types";

const p: NeuroParams = { lowCut: 1, highCut: 40, notch: 50, eog: 90, emg: 6, ica: true, intent: "left", erd: 0.65 };

describe("filters", () => {
  it("has -6 dB at the cut-offs (forward-backward Butterworth) and kills the notch", () => {
    const sos = designFilter(1, 40, 50, FS);
    expect(20 * Math.log10(response(sos, 1, FS))).toBeCloseTo(-6.02, 1);
    expect(response(sos, 10, FS)).toBeGreaterThan(0.99);
    expect(response(sos, 50, FS)).toBeLessThan(1e-9);
  });
  it("is zero-phase", () => {
    const x = Float32Array.from({ length: 2000 }, (_, i) => Math.sin((2 * Math.PI * 10 * i) / FS));
    const y = filtfilt(x, designFilter(1, 40, 0, FS));
    for (let i = 500; i < 1500; i += 37) expect(Math.abs(y[i] - x[i])).toBeLessThan(0.02);
  });
  it("Welch integrates to the signal variance", () => {
    const x = Float32Array.from({ length: 8192 }, (_, i) => 3 * Math.sin((2 * Math.PI * 12 * i) / FS));
    expect(bandPower(welch(x, FS), FS, 0, 125)).toBeCloseTo(4.5, 1);
  });
});

describe("pipeline", () => {
  const on = runNeuro(p);
  const off = runNeuro({ ...p, ica: false });
  it("ICA finds the blink and muscle sources and raises SNR", () => {
    expect(on.excluded.map((e) => e.kind)).toContain("ocular");
    expect(on.excluded.length).toBeLessThanOrEqual(3);
    expect(on.snrMean).toBeGreaterThan(off.snrMean + 2);
  });
  it("decodes the intended hand", () => {
    expect(on.decoder.probabilities.left).toBeGreaterThan(0.5);
    const right = runNeuro({ ...p, intent: "right" });
    expect(right.decoder.probabilities.right).toBeGreaterThan(0.5);
    expect(on.decoder.accuracy).toBeGreaterThan(0.6);
  });
  it("falls to chance without desynchronisation", () => {
    expect(runNeuro({ ...p, erd: 0 }).decoder.accuracy).toBeLessThan(0.52);
  });
});
