import { DIAGNOSES, parseChanges, recordOf, type Answer, type BenchCase, type Descriptors, type Diagnosis } from "./bench";

/** The question every language model receives. Same text for all of them, so scores can be compared. */
export function questionFor(c: BenchCase, typical: Descriptors): string {
  return `PhasorA-Bench case. An MRI scan was simulated with at most one fault in its protocol. Settings marked "not recorded" are unknown; every recorded setting is normal. Find the fault and propose a repair. A physics simulator will run the repaired protocol on the same patient.

Record:
${JSON.stringify(recordOf(c))}

Typical image values for this kind of scan without a fault:
${JSON.stringify(typical)}

Image values: contrast = 100(A-B)/(A+B) between the two tissues; roughness = spread inside tissue A, % of its mean; background = mean outside the body, % of A; structure = correlation of background pixels 3 px apart (noise is near 0, ghosts and streaks are higher); edges = 95th percentile gradient, % of A; detail = image energy beyond half of k_max, ppm.

Diagnoses: aliasing (r too high), motion (patient moved, not corrected), noise (too few averages), flip (wrong flip angle), te (wrong echo time), lambda_high (too much regularisation), lambda_low (too little), matrix (too coarse), none.

Repair: new absolute values for at most two of r, trajectory (cartesian|poisson|radial|spiral), averages, flip, te, tr, lambda, matrix (64-256), correction (off|gated|nonrigid). The scan must fit in time_budget_s. Use {} if nothing is wrong.

Do not call tools. Answer with one JSON object and nothing else:
{"diagnosis":"...","confidence":0.0,"changes":{}}
confidence is the probability that the diagnosis is right.`;
}

/** Reads the last JSON object of an answer. Anything unreadable counts as a wrong answer, never as a skipped one. */
export function parseAnswer(text: string): Answer | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  for (let i = start; i >= 0; i = text.indexOf("{", i + 1)) {
    for (let j = text.lastIndexOf("}"); j > i; j = text.lastIndexOf("}", j - 1)) {
      let v: unknown;
      try { v = JSON.parse(text.slice(i, j + 1)); } catch { continue; }
      const o = v as Record<string, unknown>;
      if (!DIAGNOSES.includes(o.diagnosis as Diagnosis)) break;
      const confidence = typeof o.confidence === "number" && o.confidence >= 0 && o.confidence <= 1 ? o.confidence : 0.5;
      // Invalid changes stay in the answer, so the verdict reports them
      return { diagnosis: o.diagnosis as Diagnosis, confidence, changes: parseChanges(o.changes) ?? (o.changes as Answer["changes"]) };
    }
  }
  return null;
}

/** What an unreadable answer is worth: a confident miss. */
export const UNREADABLE: Answer = { diagnosis: "none", confidence: 1, changes: {} };
