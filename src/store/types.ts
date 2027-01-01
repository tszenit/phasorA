import type { BioResult } from "../engines/biomech/biomechEngine";
import type { BioParams } from "../engines/biomech/types";
import type { AcquisitionInfo, Metrics, MriParams, ReconMethod } from "../engines/mri/types";
import type { NeuroParams, NeuroResult } from "../engines/neuro/types";

export const VIEWS = ["chat", "guides", "visit", "exams", "account", "skills", "memory", "assistant", "experiments", "learn", "lab", "models", "applications"] as const;
export type View = (typeof VIEWS)[number];
export type Discipline = "mri" | "neuro" | "bio";
export type Level = 1 | 2 | 3;
export type Lang = "en" | "es" | "de";
export type Panel = "parameters" | "copilot" | "code" | "signals";
export type ViewMode = "primary" | "secondary";
export type CodeTab = 0 | 1;

export interface ReconImage { image: Float32Array; metrics: Metrics; ms: number }
export interface MriResult {
  reference: Float32Array;
  kspace: Float32Array;
  info: AcquisitionInfo;
  trace: { t: number; mm: number }[];
  images: Partial<Record<ReconMethod, ReconImage>>;
  /** Protocol these arrays were computed with */
  params: MriParams;
}

export interface Results { mri: MriResult | null; neuro: NeuroResult | null; bio: BioResult | null }
export interface Params { mri: MriParams; neuro: NeuroParams; bio: BioParams }

export type RunStatus = "idle" | "running" | "preview" | "ready" | "error";
export interface RunState { status: RunStatus; ms: number; error?: string }

export interface AppState {
  view: View;
  discipline: Discipline;
  level: Level;
  lang: Lang;
  params: Params;
  method: ReconMethod;
  viewMode: ViewMode;
  errorMap: boolean;
  scenario: string | null;
  lesson: string | null;
}
