export const N = 256;

export type Anatomy = "brain" | "cardiac";
export type SequenceType = "se" | "gre" | "bssfp";
export type Trajectory = "cartesian" | "poisson" | "radial" | "spiral";
export type MotionType = "none" | "respiratory" | "rigid";
export type Correction = "off" | "gated" | "nonrigid";
export type ReconMethod = "zf" | "cs" | "ai";

export interface MriParams {
  anatomy: Anatomy;
  sequence: SequenceType;
  /** Main field strength, T */
  b0: number;
  /** ms */
  tr: number;
  /** ms */
  te: number;
  /** degrees */
  flip: number;
  /** mm */
  slice: number;
  averages: number;
  /** Acquired matrix (zero-filled to 256) */
  matrix: number;
  /** Acceleration factor */
  r: number;
  trajectory: Trajectory;
  motion: MotionType;
  /** mm */
  motionAmp: number;
  correction: Correction;
  /** Total-variation weight, relative to image maximum */
  lambda: number;
}

export const FOV_MM: Record<Anatomy, number> = { brain: 230, cardiac: 320 };

export interface Metrics {
  psnr: number;
  ssim: number;
  nrmse: number;
  /** Mean ROI signal over ROI error standard deviation */
  snr: number;
}

export interface AcquisitionInfo {
  /** Achieved acceleration, after calibration lines and gating */
  rEff: number;
  /** Fraction of data kept by the gate */
  gateEfficiency: number;
  /** seconds */
  scanTime: number;
  /** Per-sample k-space noise, relative to M0 */
  sigma: number;
  /** Expected thermal SNR in the ROI tissue */
  thermalSnr: number;
  /** Contrast-to-noise between the two key tissues */
  cnr: number;
  shots: number;
  samples: number;
}
