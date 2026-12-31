import { actionPotential, pvLoop } from "./cardio";
import { solveVentricle } from "./fem";
import { CMH2O_TO_KPA, ventilate } from "./lung";
import { stressStrain, type StressStrain } from "./material";
import { trainPinn } from "./pinn";
import type { ActionPotential, BioParams, FemResult, PinnResult, PvResult, VentilationResult } from "./types";

export interface BioResult {
  fem: FemResult;
  curve: StressStrain;
  pv: PvResult;
  ap: ActionPotential;
  lung: VentilationResult;
  /** Pressure applied to the wall, kPa */
  wallPressure: number;
  pinn: PinnResult | null;
}

/** The airway wall sees the end-inspiratory transpulmonary pressure; the ventricle its cavity pressure. */
export const wallPressure = (p: BioParams): number => (p.organ === "heart" ? p.load : ventilate(p).stress * CMH2O_TO_KPA);

/** Forward physics: finite elements, constitutive curve, haemodynamics, electrophysiology, ventilation. */
export function runForward(p: BioParams): BioResult {
  const load = wallPressure(p);
  const fem = solveVentricle({ ...p, load }, p.organ === "heart" ? {} : { septalLoad: false, support: 0.02, scale: 0.4 });
  return { fem, curve: stressStrain(p), pv: pvLoop(p), ap: actionPotential(p), lung: ventilate(p), wallPressure: load, pinn: null };
}

/** Inverse problem: train the physics-informed network on noisy wall displacements. */
export const runInverse = (p: BioParams, iterations = 1600): PinnResult => trainPinn({ ...p, load: wallPressure(p) }, iterations);
