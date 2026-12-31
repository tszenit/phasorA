export type Organ = "heart" | "lung";

export interface BioParams {
  organ: Organ;
  /** Small-strain Young's modulus of the tissue, kPa */
  modulus: number;
  /** Cavity pressure, kPa */
  load: number;
  /** Kelvin-Voigt viscosity, kPa s */
  viscosity: number;
  /** Fibre helix angle at endocardium (+) and epicardium (-), degrees */
  fiber: number;
  /** log10 of the physics-loss weight in the PINN */
  logLambda: number;
  /** Poisson ratio */
  nu: number;
  /** End-systolic elastance, mmHg/mL */
  contractility: number;
  /** Venous filling pressure, mmHg */
  preload: number;
  /** Tidal volume, mL per kg of predicted body weight */
  vt: number;
  /** cmH2O */
  peep: number;
  /** Breaths per minute */
  rr: number;
  /** Fraction of the resting lung volume that is still aerated */
  aeration: number;
}

export interface VentilationResult {
  wave: { t: number; p: number; flow: number }[];
  loop: { p: number; v: number }[];
  /** Quasi-static pressure-volume curve of the respiratory system */
  statics: { p: number; v: number }[];
  /** cmH2O */
  plateau: number;
  peak: number;
  driving: number;
  /** mL/cmH2O */
  compliance: number;
  /** Transpulmonary pressure at end inspiration, cmH2O */
  stress: number;
  /** End-inspiratory volume over resting aerated volume */
  strain: number;
  /** J/min */
  power: number;
  /** Volume not exhaled before the next breath, mL */
  trapped: number;
  /** mL */
  tidal: number;
}

export interface FemResult {
  /** Reference and deformed node coordinates, mm, interleaved xy */
  X: Float64Array;
  x: Float64Array;
  quads: Uint32Array;
  /** Cauchy hoop stress per node, kPa */
  hoop: Float64Array;
  peak: { value: number; node: number };
  maxDisplacement: number;
  /** Mean wall thickness, reference and deformed, mm */
  wall: [number, number];
  /** Pressure actually reached by the solver, kPa */
  reached: number;
  converged: boolean;
  newtonIterations: number;
  residuals: number[];
  nTheta: number;
  nR: number;
}

export interface CurvePoint { x: number; y: number }

export interface PvResult {
  loop: { v: number; p: number }[];
  ef: number;
  sv: number;
  edv: number;
  esv: number;
  esp: number;
  edp: number;
  v0: number;
  edpvr: CurvePoint[];
}

export interface ActionPotential {
  trace: { t: number; mv: number }[];
  distal: { t: number; mv: number }[];
  /** m/s */
  cv: number;
  /** ms */
  apd90: number;
}

export interface PinnResult {
  r: number[];
  truth: number[];
  fit: number[];
  data: CurvePoint[];
  history: { it: number; data: number; pde: number }[];
  /** Modulus recovered from the trained displacement field, kPa */
  eHat: number;
  rmse: number;
}
