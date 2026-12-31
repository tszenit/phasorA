export const FS = 250;
export const TRIAL_S = 4;
export const CUE_S = 0.5;
export const CHANNELS = ["Fp1", "Fp2", "F3", "F4", "C3", "Cz", "C4", "P3", "P4", "O1", "O2"] as const;
export type Channel = (typeof CHANNELS)[number];
export type Intent = "left" | "right" | "rest";

export interface NeuroParams {
  /** Hz */
  lowCut: number;
  /** Hz */
  highCut: number;
  /** Mains notch: 0 disables it */
  notch: 0 | 50 | 60;
  /** Blink peak amplitude at Fp1/Fp2, uV */
  eog: number;
  /** Muscle artefact RMS, uV */
  emg: number;
  ica: boolean;
  intent: Intent;
  /** Mu/beta suppression during imagery, 0..0.9 */
  erd: number;
}

/** Mains frequency of the simulated room, Hz (Chile and Europe). */
export const MAINS = 50;

export interface Psd {
  f: number[];
  /** uV^2/Hz */
  raw: number[];
  clean: number[];
}

export interface NeuroResult {
  /** [channel][sample], uV */
  raw: Float32Array[];
  clean: Float32Array[];
  psd: Record<Channel, Psd>;
  bands: Record<"delta" | "theta" | "mu" | "beta" | "gamma", number>;
  /** dB per 0.2 s */
  snr: { t: number; db: number }[];
  snrMean: number;
  excluded: { index: number; kind: "ocular" | "muscle" }[];
  /** Topography of each component, [component][channel] */
  topographies: number[][];
  decoder: {
    accuracy: number;
    probabilities: Record<Intent, number>;
    path: { x: number; y: number }[];
    trials: number;
  };
}
