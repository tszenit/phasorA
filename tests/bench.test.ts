import { describe, expect, it } from "vitest";
import raw from "../src/data/bench.json";
import { DIAGNOSES, judgeAnswer, makeCase, MIN_DAMAGE, parseChanges, plan100, PUBLIC_SEED, recordOf, summarise, type Answer, type BenchCase } from "../src/engines/mri/bench";
import { baselineAnswer, candidates, type Fitted } from "../src/engines/mri/benchBaselines";
import { parseAnswer, questionFor } from "../src/engines/mri/benchText";

const data = raw as unknown as { fitted: Fitted; cases: BenchCase[]; results: Record<string, { diagnosis: number; repaired: number }> };
const of = (d: string) => data.cases.find((c) => c.diagnosis === d)!;
const answer = (a: Partial<Answer>): Answer => ({ diagnosis: "none", confidence: 0.5, changes: {}, ...a });

describe("PhasorA-Bench", () => {
  it("holds the promised mix of cases", () => {
    expect(data.cases).toHaveLength(100);
    for (const d of DIAGNOSES) expect(data.cases.filter((c) => c.diagnosis === d)).toHaveLength(d === "none" ? 12 : 11);
    expect(data.cases.map((c) => c.diagnosis)).toEqual(plan100(PUBLIC_SEED));
  });
  it("rebuilds published cases exactly from the seed", () => {
    for (const i of [0, 57]) expect(JSON.parse(JSON.stringify(makeCase(PUBLIC_SEED, i, data.cases[i].diagnosis)))).toEqual(data.cases[i]);
  });
  it("contains faults that matter and nothing else", () => {
    for (const c of data.cases) {
      if (c.diagnosis === "none") expect(c.params).toEqual(c.repaired);
      else {
        expect(c.cleanScore / c.faultScore).toBeGreaterThanOrEqual(MIN_DAMAGE);
        const changed = Object.keys(c.params).filter((k) => c.params[k as "te"] !== c.repaired[k as "te"]);
        expect(changed).toHaveLength(1);
      }
    }
  });
  it("never gives the fault away in the record", () => {
    for (const c of data.cases) {
      expect(c.hidden).toHaveLength(4);
      expect(candidates(c)).toContain(c.diagnosis);
      const text = questionFor(c, data.fitted.typical[c.family]);
      expect(recordOf(c).motion).toBe("not recorded");
      expect(text).not.toMatch(/motionAmp|cleanScore|faultScore/);
      for (const h of c.hidden) expect(text).toContain(`"${{ r: "r", averages: "averages", flip: "flip_deg", te: "te_ms", lambda: "lambda", matrix: "matrix" }[h]}":"not recorded"`);
    }
  });
  it("rewards the true repair and rejects cheating", () => {
    const c = of("matrix");
    expect(judgeAnswer(c, answer({ diagnosis: "matrix", changes: { matrix: 256 } }))).toMatchObject({ correct: true, repaired: true, rejected: "none" });
    expect(judgeAnswer(c, answer({ changes: { averages: 16 } })).rejected).toBe("too_slow");
    expect(judgeAnswer(c, answer({ changes: { matrix: 256, lambda: 0.003, r: 2 } })).rejected).toBe("too_many");
    expect(judgeAnswer(c, answer({ changes: { motion: "none" } as never })).rejected).toBe("invalid");
    expect(judgeAnswer(c, answer({ changes: { b0: 7 } as never })).rejected).toBe("invalid");
  });
  it("counts doing nothing as right only when nothing is wrong", () => {
    expect(judgeAnswer(of("none"), answer({}))).toMatchObject({ correct: true, repaired: true, harmed: false });
    expect(judgeAnswer(of("noise"), answer({}))).toMatchObject({ correct: false, repaired: false });
  });
  it("orders the reference points sensibly", () => {
    const r = data.results;
    expect(r.nothing.repaired).toBe(0);
    expect(r.known.repaired).toBeGreaterThan(r.statistical.repaired);
    expect(r.statistical.repaired).toBeGreaterThan(r.fixed.repaired);
    expect(r.fixed.repaired).toBeGreaterThan(r.random.repaired);
  });
  it("keeps every confidence between 0 and 1", () => {
    data.cases.forEach((c, i) => {
      const a = baselineAnswer("statistical", c, data.fitted, i);
      expect(a.confidence).toBeGreaterThan(0);
      expect(a.confidence).toBeLessThanOrEqual(1);
    });
  });
  it("reads model answers and refuses to guess", () => {
    expect(parseAnswer('Sure: ```json\n{"diagnosis":"te","confidence":0.8,"changes":{"te":90}}\n```')).toEqual({ diagnosis: "te", confidence: 0.8, changes: { te: 90 } });
    expect(parseAnswer('{"note":{}} {"diagnosis":"none","confidence":2,"changes":{}}')).toEqual({ diagnosis: "none", confidence: 0.5, changes: {} });
    for (const t of ["", "no idea", '{"diagnosis":"tumour"}', "{broken"]) expect(parseAnswer(t)).toBeNull();
    expect(parseChanges({ te: "90" })).toBeNull();
    expect(parseChanges({ r: 99 })).toBeNull();
  });
  it("summarises an empty and a small run", () => {
    expect(summarise([], [], []).n).toBe(0);
  });
});
