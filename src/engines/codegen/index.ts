import type { BioParams } from "../biomech/types";
import type { MriParams } from "../mri/types";
import type { NeuroParams } from "../neuro/types";
import { femScript, pinnScript, ventilatorScript } from "./biomech";
import { juliaScript, pythonScript } from "./mri";
import { mneScript, scipyScript } from "./neuro";

/** A constant in the script's parameter block that maps back to one simulator parameter. */
export interface Constant<P> { key: string; read(p: P): number; write(v: number, p: P): Partial<P> }

export interface Script<P> {
  file: string;
  language: "julia" | "python";
  label: string;
  text: string;
  constants: Constant<P>[];
}

const direct = <P>(key: string, field: keyof P & string, scale = 1): Constant<P> => ({
  key,
  read: (p) => Number(p[field]) / scale,
  write: (v) => ({ [field]: v * scale }) as Partial<P>,
});

const mriConstants = (scale: number, p: MriParams): Constant<MriParams>[] => [
  direct("B0", "b0"), direct("TR", "tr", scale),
  { key: "TE", read: (q) => (q.sequence === "bssfp" ? q.tr / 2 : q.te) / scale, write: (v) => (p.sequence === "bssfp" ? {} : { te: v * scale }) },
  direct("FLIP", "flip"), direct("SLICE_MM", "slice"), direct("AVERAGES", "averages"), direct("MATRIX", "matrix"), direct("R", "r"),
  { key: "MOTION_MM", read: (q) => (q.motion === "none" ? 0 : q.motionAmp), write: (v, q) => (v > 0 ? { motionAmp: v, motion: q.motion === "none" ? (q.anatomy === "brain" ? "rigid" : "respiratory") : q.motion } : { motion: "none" }) },
  direct("LAMBDA", "lambda"),
];

const neuroConstants: Constant<NeuroParams>[] = [
  direct("LOW_CUT", "lowCut"), direct("HIGH_CUT", "highCut"), direct("NOTCH", "notch"), direct("EOG_UV", "eog"), direct("EMG_UV", "emg"), direct("ERD", "erd"),
  { key: "USE_ICA", read: (p) => Number(p.ica), write: (v) => ({ ica: v !== 0 }) },
];

const wallConstants: Constant<BioParams>[] = [
  direct("E_KPA", "modulus"), direct("LOAD_KPA", "load"), direct("NU", "nu"), direct("ETA", "viscosity"), direct("FIBER_DEG", "fiber"),
  { key: "LAMBDA", read: (p) => 10 ** p.logLambda, write: (v) => (v > 0 ? { logLambda: Math.log10(v) } : {}) },
];
const lungConstants: Constant<BioParams>[] = [direct("VT_ML_KG", "vt"), direct("PEEP", "peep"), direct("RR", "rr"), direct("AERATION", "aeration")];

export function mriScripts(p: MriParams): Script<MriParams>[] {
  const stem = `${p.anatomy}_${p.sequence}_${p.trajectory}`;
  return [
    { file: `${stem}.jl`, language: "julia", label: "KomaMRI.jl", text: align(juliaScript(p)), constants: mriConstants(1000, p) },
    { file: `${stem}.py`, language: "python", label: "PyTorch", text: align(pythonScript(p)), constants: mriConstants(1, p) },
  ];
}
export const neuroScripts = (p: NeuroParams): Script<NeuroParams>[] => [
  { file: "motor_imagery_mne.py", language: "python", label: "MNE-Python", text: align(mneScript(p)), constants: neuroConstants },
  { file: "motor_imagery_scipy.py", language: "python", label: "SciPy", text: align(scipyScript(p)), constants: neuroConstants },
];
/** `load` is the pressure acting on the wall; in the lung it follows from the ventilator settings. */
export const bioScripts = (p: BioParams, load: number): Script<BioParams>[] => {
  const q = { ...p, load };
  const wall = p.organ === "heart" ? wallConstants : wallConstants.filter((c) => c.key !== "LOAD_KPA");
  const pinn: Script<BioParams> = { file: "wall_stiffness_pinn.py", language: "python", label: "PyTorch PINN", text: align(pinnScript(q)), constants: wall };
  return p.organ === "heart"
    ? [pinn, { file: "ventricle_fem.py", language: "python", label: "scikit-fem", text: align(femScript(q)), constants: wall }]
    : [{ file: "protective_ventilation.py", language: "python", label: "SciPy", text: align(ventilatorScript(p)), constants: lungConstants }, pinn];
};

/** Lines up the trailing comments of each parameter block. */
function align(text: string): string {
  const row = /^([A-Za-z_][\w, ]*?\s*= [^#]*?)(?:\s+(# .*))?$/;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    let j = i;
    while (j < lines.length && row.test(lines[j])) j++;
    if (j - i > 1) {
      const cells = lines.slice(i, j).map((l) => row.exec(l) as RegExpExecArray);
      const noted = cells.filter((c) => c[2]);
      const width = Math.max(0, ...noted.map((c) => c[1].length));
      cells.forEach((c, k) => { if (c[2]) lines[i + k] = `${c[1].padEnd(width)}  ${c[2]}`; });
    }
    i = Math.max(i, j);
  }
  return lines.join("\n");
}

const pattern = (key: string) => new RegExp(`^(${key}\\s*=\\s*)(-?\\d+(?:\\.\\d*)?(?:e-?\\d+)?)`, "m");
const show = (v: number) => String(Number(v.toPrecision(6)));

/** Reads the constants a person edited and returns the parameter changes they imply. */
export function parseConstants<P>(text: string, constants: Constant<P>[], p: P): Partial<P> {
  let patch: Partial<P> = {};
  for (const c of constants) {
    const m = pattern(c.key).exec(text);
    if (!m) continue;
    const v = Number(m[2]);
    const now = c.read(p);
    if (Number.isFinite(v) && Math.abs(v - now) > 1e-6 * Math.max(1, Math.abs(now)) && show(v) !== show(Number(now.toFixed(6)))) patch = { ...patch, ...c.write(v, p) };
  }
  return patch;
}

/** Writes current parameter values into a script that already has local edits. */
export function writeConstants<P>(text: string, constants: Constant<P>[], p: P): string {
  return constants.reduce((t, c) => {
    const m = pattern(c.key).exec(t);
    if (!m || Number(m[2]) === Number(show(Number(c.read(p).toFixed(6))))) return t;
    return t.replace(pattern(c.key), (_, head: string) => head + show(Number(c.read(p).toFixed(6))));
  }, text);
}

