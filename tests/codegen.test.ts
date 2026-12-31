import { describe, expect, it } from "vitest";
import { DEFAULT_BIO, DEFAULT_NEURO } from "../src/data/parameters";
import { bioScripts, mriScripts, neuroScripts, parseConstants, writeConstants } from "../src/engines/codegen";
import { fromQuery, toQuery } from "../src/store/url";
import type { AppState } from "../src/store/types";
import { base } from "./helpers";

describe("two-way code", () => {
  it("is stable: generated scripts imply no parameter change", () => {
    for (const s of mriScripts(base)) expect(parseConstants(s.text, s.constants, base)).toEqual({});
    for (const s of mriScripts({ ...base, tr: 4.3, sequence: "bssfp", te: 2.15 })) expect(parseConstants(s.text, s.constants, { ...base, tr: 4.3, sequence: "bssfp", te: 2.15 })).toEqual({});
    for (const s of neuroScripts(DEFAULT_NEURO)) expect(parseConstants(s.text, s.constants, DEFAULT_NEURO)).toEqual({});
    for (const p of [DEFAULT_BIO, { ...DEFAULT_BIO, organ: "lung" as const }]) for (const s of bioScripts(p, p.load)) expect(parseConstants(s.text, s.constants, p)).toEqual({});
  });
  it("reads edits in the units of each script", () => {
    const [jl, py] = mriScripts(base);
    expect(parseConstants(jl.text.replace(/^TR\s*=\s*4/m, "TR        = 2.5"), jl.constants, base).tr).toBeCloseTo(2500);
    expect(parseConstants(py.text.replace(/^R\s*=\s*4/m, "R         = 6"), py.constants, base)).toEqual({ r: 6 });
  });
  it("updates constants without touching other edits", () => {
    const [jl] = mriScripts(base);
    const edited = `# my note\n${jl.text}`;
    const next = writeConstants(edited, jl.constants, { ...base, tr: 3000, r: 2 });
    expect(next).toContain("# my note");
    expect(parseConstants(next, jl.constants, base)).toMatchObject({ r: 2 });
  });
});

describe("shareable links", () => {
  const state: AppState = {
    view: "lab", discipline: "mri", level: 3, lang: "de", params: { mri: { ...base, b0: 0.55, r: 6 }, neuro: { ...DEFAULT_NEURO, ica: false }, bio: { ...DEFAULT_BIO, organ: "lung" } },
    method: "ai", viewMode: "secondary", errorMap: true, scenario: "low-field", lesson: null,
  };
  it("round-trips the whole state", () => {
    expect(fromQuery(toQuery(state))).toMatchObject({ ...state });
  });
  it("rejects invalid values", () => {
    const s = fromQuery("d=mri&b0=99&tr=abc&trajectory=%3Cscript%3E&level=9");
    expect(s.params!.mri.b0).toBe(3);
    expect(s.params!.mri.tr).toBe(4000);
    expect(s.params!.mri.trajectory).toBe("poisson");
    expect(s.level).toBeUndefined();
  });
});
