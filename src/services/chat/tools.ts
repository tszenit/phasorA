import { DEMOS, type DemoId } from "../../data/guides";
import { PROFILE_RULES, type Profile, type ToolName } from "../../data/profiles";
import { ORGAN_PATCH } from "../../data/parameters";
import type { Job } from "../../engines/execute";
import type { ReconMethod } from "../../engines/mri/types";
import type { Discipline, Lang, Params, Results } from "../../store/types";
import { decodeParams, isParam } from "../../store/url";
import { localAnalysis, type Insight } from "../copilot";
import { runJob } from "../jobs";
import type { Parts } from "../sandbox";
import { scriptsFor } from "../scripts";
import { searchLibrary } from "./library";
import type { Card, Expectation, MetricId, Paper, Setting, VisitSheet } from "./types";

export interface ToolContext { profile: Profile; lang: Lang; literature?: (query: string, recent: boolean) => Promise<{ papers: Paper[]; abstracts: string[] }> }
export interface ToolResult { output: Record<string, unknown>; card?: Card }

type Dict = Record<string, unknown>;
export class ToolError extends Error {}

const isObject = (v: unknown): v is Dict => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 600): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strings = (v: unknown, max: number): string[] => (Array.isArray(v) ? v.map((x) => str(x, 300)).filter(Boolean).slice(0, max) : []);
const round = (v: number) => Number(v.toPrecision(4));

/** Turns loose model input into valid parameters, and reports what was ignored or clamped. */
export function toSetting(discipline: unknown, params: unknown, method: unknown, base?: Setting): { setting: Setting; adjusted: string[] } {
  const kind: Discipline | null = discipline === "mri" || discipline === "neuro" ? discipline : discipline === "heart" || discipline === "lung" ? "bio" : null;
  if (!kind) throw new ToolError("discipline must be mri, neuro, heart or lung");
  if (params !== undefined && !isObject(params)) throw new ToolError("params must be an object");
  const given: Dict = params ?? {};
  const start: Dict = base ? { ...base.params } : kind === "bio" ? { organ: discipline, ...ORGAN_PATCH[discipline as "heart" | "lung"] } : {};
  const decoded = decodeParams(kind, { ...start, ...given, ...(kind === "bio" ? { organ: discipline } : {}) });
  const adjusted: string[] = [];
  for (const [key, value] of Object.entries(given)) {
    const applied = (decoded as unknown as Dict)[key];
    if (!isParam(kind, key)) adjusted.push(`${key}: unknown parameter, ignored`);
    else if (String(applied) !== String(value) && !(typeof applied === "number" && Math.abs(applied - Number(value)) < 1e-9)) adjusted.push(`${key}: ${String(value)} is not available, used ${String(applied)}`);
  }
  const m: ReconMethod = method === "zf" || method === "ai" || method === "cs" ? method : base?.method ?? "cs";
  return { setting: { discipline: kind, params: decoded, method: m } as Setting, adjusted };
}

export const jobFor = (s: Setting): Job =>
  s.discipline === "mri" ? { kind: "mri", params: s.params, methods: [s.method], fast: false }
    : s.discipline === "neuro" ? { kind: "neuro", params: s.params }
      : { kind: "bio", params: s.params, inverse: false, fast: true };

const METRICS: Record<MetricId, { of: "mri" | "neuro" | "heart" | "lung"; read: (p: Parts, s: Setting) => number | undefined }> = {
  psnr: { of: "mri", read: (p) => p.images[0]?.metrics.psnr },
  ssim: { of: "mri", read: (p) => p.images[0]?.metrics.ssim },
  nrmse: { of: "mri", read: (p) => p.images[0]?.metrics.nrmse },
  cnr: { of: "mri", read: (p) => p.acquisition?.info.cnr },
  scanTime: { of: "mri", read: (p) => p.acquisition?.info.scanTime },
  snr: { of: "neuro", read: (p) => p.neuro?.result.snrMean },
  accuracy: { of: "neuro", read: (p) => (p.neuro ? p.neuro.result.decoder.accuracy * 100 : undefined) },
  ef: { of: "heart", read: (p) => (p.bio ? p.bio.result.pv.ef * 100 : undefined) },
  edp: { of: "heart", read: (p) => p.bio?.result.pv.edp },
  strokeVolume: { of: "heart", read: (p) => p.bio?.result.pv.sv },
  peakStress: { of: "heart", read: (p) => p.bio?.result.fem.peak.value },
  driving: { of: "lung", read: (p) => p.bio?.result.lung.driving },
  power: { of: "lung", read: (p) => p.bio?.result.lung.power },
  strain: { of: "lung", read: (p) => p.bio?.result.lung.strain },
  plateau: { of: "lung", read: (p) => p.bio?.result.lung.plateau },
};
export const METRIC_UNIT: Record<MetricId, { unit: string; digits: number }> = {
  psnr: { unit: "dB", digits: 1 }, ssim: { unit: "", digits: 3 }, nrmse: { unit: "", digits: 3 }, cnr: { unit: "", digits: 1 }, scanTime: { unit: "s", digits: 0 },
  snr: { unit: "dB", digits: 1 }, accuracy: { unit: "%", digits: 0 }, ef: { unit: "%", digits: 0 }, edp: { unit: "mmHg", digits: 1 }, strokeVolume: { unit: "mL", digits: 0 }, peakStress: { unit: "kPa", digits: 1 },
  driving: { unit: "cmH₂O", digits: 1 }, power: { unit: "J/min", digits: 1 }, strain: { unit: "", digits: 2 }, plateau: { unit: "cmH₂O", digits: 1 },
};

const field = (s: Setting) => (s.discipline === "bio" ? s.params.organ : s.discipline);
export const metricsFor = (s: Setting): MetricId[] => (Object.keys(METRICS) as MetricId[]).filter((m) => METRICS[m].of === field(s));

function readMetric(id: MetricId, parts: Parts, s: Setting): number {
  const v = METRICS[id].read(parts, s);
  if (v === undefined || !Number.isFinite(v)) throw new ToolError(`The simulation did not produce ${id}`);
  return v;
}
const metricOf = (v: unknown, s: Setting): MetricId => {
  const options = metricsFor(s);
  if (!options.includes(v as MetricId)) throw new ToolError(`metric for ${field(s)} must be one of ${options.join(", ")}`);
  return v as MetricId;
};

export const readAll = (parts: Parts, s: Setting): Record<string, number> =>
  Object.fromEntries(metricsFor(s).map((m) => [m, round(readMetric(m, parts, s))]));

/** The Lab's physical rules, evaluated on a chat simulation. */
export function rulesFor(s: Setting, parts: Parts, lang: Lang): Insight[] {
  const params = { [s.discipline]: s.params } as unknown as Params;
  const a = parts.acquisition;
  const results: Results = {
    mri: a && s.discipline === "mri" ? { reference: a.reference, kspace: a.kspace, info: a.info, trace: a.trace, params: s.params, images: Object.fromEntries(parts.images.map((i) => [i.method, i])) } : null,
    neuro: parts.neuro?.result ?? null,
    bio: parts.bio?.result ?? null,
  };
  return localAnalysis({ discipline: s.discipline, level: 3, lang, intent: "diagnose", params, results, method: s.method });
}

/** Changes smaller than 2 % of the starting value count as no change. */
export function judge(before: number, after: number, expect: Expectation): boolean {
  const rel = (after - before) / Math.max(Math.abs(before), 1e-9);
  const seen: Expectation = Math.abs(rel) < 0.02 ? "no_change" : rel > 0 ? "increase" : "decrease";
  return seen === expect;
}

async function compare(input: Dict): Promise<{ card: Extract<Card, { kind: "compare" }>; output: Dict }> {
  const a = toSetting(input.discipline, input.base, input.method);
  if (!isObject(input.change) || !Object.keys(input.change).length) throw new ToolError("change must name at least one parameter");
  const { method: methodChange, ...change } = input.change;
  const b = toSetting(input.discipline, change, methodChange, a.setting);
  if (JSON.stringify(a.setting) === JSON.stringify(b.setting)) throw new ToolError(`The change has no effect. ${b.adjusted.join("; ")}`);
  const metric = metricOf(input.metric, a.setting);
  const [pa, pb] = [await runJob(jobFor(a.setting)), await runJob(jobFor(b.setting))];
  const values: [number, number] = [readMetric(metric, pa, a.setting), readMetric(metric, pb, b.setting)];
  const expect = ["increase", "decrease", "no_change"].includes(String(input.expect)) ? (input.expect as Expectation) : undefined;
  const held = expect ? judge(values[0], values[1], expect) : undefined;
  return {
    card: { kind: "compare", before: a.setting, after: b.setting, metric, values, ...(expect ? { expect, held } : {}) },
    output: { metric, before: round(values[0]), after: round(values[1]), all_before: readAll(pa, a.setting), all_after: readAll(pb, b.setting), ...(expect ? { expected: expect, prediction_held: held } : {}), adjusted: [...a.adjusted, ...b.adjusted] },
  };
}

const LIBRARIES: Record<string, { of: string; label: string }[]> = {
  komamri: [{ of: "mri", label: "KomaMRI.jl" }], pytorch: [{ of: "mri", label: "PyTorch" }], mne: [{ of: "neuro", label: "MNE-Python" }], scipy: [{ of: "neuro", label: "SciPy" }],
  pinn: [{ of: "heart", label: "PyTorch PINN" }, { of: "lung", label: "PyTorch PINN" }], "scikit-fem": [{ of: "heart", label: "scikit-fem" }], ventilator: [{ of: "lung", label: "" }],
};

const HANDLERS: Record<ToolName, (input: Dict, c: ToolContext) => Promise<ToolResult>> = {
  async search_library(input, c) {
    const hits = searchLibrary(str(input.query, 200), c.lang, c.profile);
    if (!hits.length) return { output: { results: [], note: "Nothing in the library. Answer from general knowledge and say so." } };
    return {
      output: { results: hits.map((h) => ({ kind: h.kind, title: h.title, text: h.text.slice(0, 900), sources: h.sources })) },
      card: { kind: "library", hits: hits.map(({ kind, id }) => ({ kind, id })) },
    };
  },
  async show_demo(input) {
    const id = str(input.demo) as DemoId;
    const d = Object.hasOwn(DEMOS, id) ? DEMOS[id] : null;
    if (!d) throw new ToolError(`demo must be one of ${Object.keys(DEMOS).join(", ")}`);
    const { card } = await compare({ discipline: d.discipline, base: d.base, change: d.change, metric: d.metric, method: d.method });
    return { output: { shown: d.title.en, explanation: d.text.en, note: "Simulated with a digital phantom, not a real person." }, card: { ...card, demo: id } };
  },
  async prepare_visit(input) {
    const sheet: VisitSheet = { reason: str(input.reason), since: str(input.since), details: strings(input.details, 8), history: strings(input.history, 8), medicines: strings(input.medicines, 8), questions: strings(input.questions, 6) };
    if (!sheet.reason) throw new ToolError("reason is required");
    return { output: { shown: true, note: "The person can edit, save or print the sheet." }, card: { kind: "visit", sheet } };
  },
  async simulate(input) {
    const { setting, adjusted } = toSetting(input.discipline, input.params, input.method);
    const parts = await runJob(jobFor(setting));
    const rules = rulesFor(setting, parts, "en").map((r) => ({ severity: r.severity, title: r.title, body: r.body, ...(r.fix ? { suggested_change: { ...r.fix.patch, ...(r.fix.method ? { method: r.fix.method } : {}) } } : {}) }));
    const info = parts.acquisition ? { achieved_r: round(parts.acquisition.info.rEff), thermal_snr: round(parts.acquisition.info.thermalSnr) } : {};
    return { output: { params: setting.params, ...(setting.discipline === "mri" ? { method: setting.method } : {}), metrics: readAll(parts, setting), ...info, rules, adjusted }, card: { kind: "run", setting } };
  },
  async compare(input) {
    return compare(input);
  },
  async sweep(input) {
    const { setting, adjusted } = toSetting(input.discipline, input.base, input.method);
    const key = str(input.parameter, 40);
    if (!isParam(setting.discipline, key) || typeof (setting.params as unknown as Dict)[key] !== "number") throw new ToolError(`${key || "parameter"} is not a numeric parameter of ${field(setting)}`);
    const asked = (Array.isArray(input.values) ? input.values : []).map(Number).filter(Number.isFinite).slice(0, 8);
    const metric = metricOf(input.metric, setting);
    const points = new Map<number, number>();
    for (const value of asked) {
      const s = toSetting(input.discipline, { [key]: value }, undefined, setting).setting;
      const x = (s.params as unknown as Record<string, number>)[key];
      if (!points.has(x)) points.set(x, round(readMetric(metric, await runJob(jobFor(s)), s)));
    }
    if (points.size < 2) throw new ToolError("values must give at least two different settings inside the allowed range");
    const list = [...points].map(([x, y]) => ({ x, y })).sort((p, q) => p.x - q.x);
    return { output: { parameter: key, metric, points: list, adjusted }, card: { kind: "sweep", setting, parameter: key, metric, points: list } };
  },
  async get_script(input) {
    const { setting, adjusted } = toSetting(input.discipline, input.params, undefined);
    const wanted = (LIBRARIES[str(input.library)] ?? []).find((l) => l.of === field(setting));
    const scripts = scriptsFor(setting.discipline, { [setting.discipline]: setting.params } as unknown as Params);
    const index = wanted ? (wanted.label ? scripts.findIndex((s) => s.label === wanted.label) : scripts.findIndex((s) => s.file.includes("ventilat"))) : -1;
    if (index < 0) throw new ToolError(`Libraries for ${field(setting)}: ${Object.entries(LIBRARIES).filter(([, l]) => l.some((x) => x.of === field(setting))).map(([k]) => k).join(", ")}`);
    return { output: { file: scripts[index].file, language: scripts[index].language, lines: scripts[index].text.split("\n").length, adjusted }, card: { kind: "script", setting, index } };
  },
  async make_quiz(input) {
    const questions = (Array.isArray(input.questions) ? input.questions : []).filter(isObject).slice(0, 5).map((q) => ({ prompt: str(q.prompt), options: strings(q.options, 4), answer: Number(q.answer), why: str(q.why) }));
    if (!questions.length || questions.some((q) => !q.prompt || q.options.length < 3 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length || !q.why)) throw new ToolError("Each question needs a prompt, 3 or 4 options, a valid answer index and a reason");
    return { output: { shown: questions.length }, card: { kind: "quiz", questions } };
  },
  async report_finding(input) {
    const claim = str(input.claim), falsifier = str(input.falsifier), confidence = Number(input.confidence);
    if (!claim || !falsifier) throw new ToolError("claim and falsifier are required");
    if (!["increase", "decrease", "no_change"].includes(String(input.expect))) throw new ToolError("expect must be increase, decrease or no_change");
    const { card, output } = await compare(input);
    return {
      output: { ...output, verdict: card.held ? "The simulator agrees with the prediction. This supports the claim but does not prove it." : "The simulator contradicts the prediction. Say so and revise the claim." },
      card: { ...card, finding: { claim, mechanism: str(input.mechanism), operator: str(input.operator, 400), falsifier, unverified: strings(input.unverified, 6), confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.5 } },
    };
  },
  async search_literature(input, c) {
    const query = str(input.query, 300);
    if (!c.literature) throw new ToolError("Literature search is not available here");
    if (!query) throw new ToolError("query is required");
    const { papers, abstracts } = await c.literature(query, input.recent === true);
    return { output: { results: papers.map((p, i) => ({ ...p, abstract: abstracts[i] ?? "" })) }, card: { kind: "papers", query, items: papers } };
  },
};

/** Runs a tool if this profile may use it. The input comes from a model, so nothing in it is trusted. */
export async function runTool(name: string, input: unknown, c: ToolContext): Promise<ToolResult> {
  if (!PROFILE_RULES[c.profile].tools.includes(name as ToolName)) throw new ToolError(`Tool ${name} is not available in this profile`);
  return HANDLERS[name as ToolName](isObject(input) ? input : {}, c);
}
