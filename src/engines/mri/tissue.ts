/**
 * Relaxation times per tissue and field strength, in ms.
 *
 * 50 mT:  O'Reilly & Webb, MRM 2022 (doi:10.1002/mrm.29009) for brain, muscle, fat.
 * 0.55 T: Campbell-Washburn et al., Radiology 2019 (doi:10.1148/radiol.2019190452).
 *         Myocardium, blood and fat were cross-checked against the low-field CMRA
 *         notebook published with KomaMRI.jl.
 * 1.5/3 T: Stanisz et al., MRM 2005 (doi:10.1002/mrm.20605).
 *
 * `x` marks values with no direct measurement found: extrapolated from the
 * neighbouring fields. They are documented in docs/PHYSICS.md.
 */
export type Tissue =
  | "air" | "csf" | "gm" | "wm" | "fat" | "muscle" | "skin" | "bone"
  | "vessel" | "marrow" | "myocardium" | "blood" | "liver" | "lung";

export const FIELDS = [0.05, 0.55, 1.5, 3] as const;

interface TissueRow {
  /** Proton density relative to water */
  pd: number;
  t1: readonly [number, number, number, number];
  t2: readonly [number, number, number, number];
  /** Field indices whose value is extrapolated */
  x?: readonly number[];
}

export const TISSUES: Record<Tissue, TissueRow> = {
  air: { pd: 0, t1: [1, 1, 1, 1], t2: [1, 1, 1, 1] },
  csf: { pd: 1, t1: [3695, 4000, 4000, 4000], t2: [1584, 1800, 2000, 2000], x: [1, 2, 3] },
  gm: { pd: 0.86, t1: [327, 717, 1124, 1820], t2: [102, 112, 95, 99] },
  wm: { pd: 0.77, t1: [275, 493, 884, 1084], t2: [102, 89, 72, 69] },
  fat: { pd: 0.95, t1: [130, 183, 288, 371], t2: [90, 93, 100, 100], x: [2, 3] },
  muscle: { pd: 0.8, t1: [171, 701, 1008, 1412], t2: [39, 44, 44, 50], x: [1] },
  skin: { pd: 0.7, t1: [170, 420, 700, 900], t2: [39, 42, 40, 38], x: [0, 1, 2, 3] },
  bone: { pd: 0.03, t1: [200, 300, 400, 500], t2: [1, 1, 1, 1], x: [0, 1, 2, 3] },
  vessel: { pd: 0.1, t1: [600, 1122, 1441, 1932], t2: [150, 263, 290, 275], x: [0] },
  marrow: { pd: 0.77, t1: [135, 200, 300, 390], t2: [85, 85, 80, 75], x: [0, 1, 2, 3] },
  myocardium: { pd: 0.8, t1: [280, 701, 1030, 1471], t2: [55, 58, 40, 47], x: [0] },
  blood: { pd: 0.95, t1: [600, 1122, 1441, 1932], t2: [250, 263, 290, 275], x: [0] },
  liver: { pd: 0.75, t1: [180, 339, 576, 812], t2: [60, 66, 46, 42], x: [0] },
  lung: { pd: 0.1, t1: [500, 971, 1200, 1300], t2: [40, 61, 35, 30], x: [0, 2, 3] },
};

export interface Relaxation {
  pd: number;
  t1: number;
  t2: number;
  t2s: number;
}

const SUSCEPTIBILITY_R2 = 3.9; // 1/s per T, reproduces cortical T2* of about 45 ms at 3 T

/** Interpolates log-relaxation over log-field so any B0 in the table range is valid. */
export function relaxation(tissue: Tissue, b0: number): Relaxation {
  const row = TISSUES[tissue];
  const b = Math.min(3, Math.max(0.05, b0));
  let i = 0;
  while (i < FIELDS.length - 2 && b > FIELDS[i + 1]) i++;
  const f = Math.log(b / FIELDS[i]) / Math.log(FIELDS[i + 1] / FIELDS[i]);
  const mix = (v: readonly number[]) => Math.exp((1 - f) * Math.log(v[i]) + f * Math.log(v[i + 1]));
  const t1 = mix(row.t1);
  const t2 = mix(row.t2);
  return { pd: row.pd, t1, t2, t2s: 1000 / (1000 / t2 + SUSCEPTIBILITY_R2 * b0) };
}
