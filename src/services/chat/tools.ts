import { CALCULATORS, calculate, type CalcInput } from "../../data/calculators";
import { DEMOS, type DemoId } from "../../data/guides";
import { PROFILE_RULES, type Profile, type ToolName } from "../../data/profiles";
import { ORGAN_PATCH } from "../../data/parameters";
import type { Job } from "../../engines/execute";
import type { ReconMethod } from "../../engines/mri/types";
import type { Discipline, Lang, Params, Results } from "../../store/types";
import { decodeParams, isParam } from "../../store/url";
import { localAnalysis, type Insight } from "../copilot";
import { flagOf, printed, readLabs } from "../exam/labs";
import { runJob } from "../jobs";
import type { Parts } from "../sandbox";
import { scriptsFor } from "../scripts";
import { addTo, clockNow, compute, daysBetween, iso, readDay, sayDay, sayTime, today, zoneOf } from "./everyday";
import { proposeMemory } from "./exact";
import { searchLibrary } from "./library";
import { skillById } from "./skills";
import type { Card, Certainty, Differential, ExamReview, Expectation, MetricId, Note, Paper, Setting, VisitSheet } from "./types";

export interface ToolContext { profile: Profile; lang: Lang; /** Text of the attached documents, and whether there are pictures */ documents?: string; pictures?: boolean; literature?: (query: string, recent: boolean) => Promise<{ papers: Paper[]; abstracts: string[] }> }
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
  async review_exam(input, c) {
    const docs = c.documents ?? "";
    if (!docs && !c.pictures) throw new ToolError("There is no exam attached. Ask the person to attach it.");
    const what = str(input.what, 200);
    if (!what) throw new ToolError("what is required");
    const known = readLabs(docs);
    const values = (Array.isArray(input.values) ? input.values : []).filter(isObject).slice(0, 40).map((v) => {
      const name = str(v.name, 80), value = str(String(v.value ?? ""), 30), meaning = str(v.meaning, 300);
      // The range that counts is the printed one next to this number, when the app could read it itself
      const row = known.find((r) => r.value === value && (r.name.toLowerCase().includes(name.toLowerCase().slice(0, 6)) || name.toLowerCase().includes(r.name.toLowerCase().slice(0, 6))));
      if (row) return { name, value, unit: row.unit || str(v.unit, 20), range: row.range, flag: row.flag, meaning, found: true };
      const range = str(v.range, 60);
      const n = value.replace(/[^\d.,]/g, "");
      const both = /(\d[\d.,]*)\s*(?:-|–|a|to|bis)\s*(\d[\d.,]*)/i.exec(range), one = /(\d[\d.,]*)/.exec(range);
      const flag = !n ? "unknown" : both ? flagOf(n, both[1], both[2]) : one ? (/[<≤]|hasta|menor|up to|less|bis|unter/i.test(range) ? flagOf(n, null, one[1]) : /[>≥]|mayor|more|least|desde|ab|über/i.test(range) ? flagOf(n, one[1], null) : "unknown") : "unknown";
      return { name, value, unit: str(v.unit, 20), range, flag, meaning, found: !!c.pictures || printed(value, docs) } as const;
    }).filter((v) => v.name && v.value);
    const review: ExamReview = {
      what, quality: str(input.quality, 400),
      findings: (Array.isArray(input.findings) ? input.findings : []).filter(isObject).slice(0, 10).map((f) => ({ text: str(f.text, 400), where: str(f.where, 160), why: str(f.why, 400), certainty: (["clear", "possible", "uncertain"].includes(String(f.certainty)) ? f.certainty : "uncertain") as Certainty })).filter((f) => f.text),
      values, limits: strings(input.limits, 6), urgent: str(input.urgent, 400), next: strings(input.next, 6), fromImage: !!c.pictures,
    };
    if (!review.findings.length && !values.length && !review.limits.length) throw new ToolError("Give at least one finding, value or limit");
    const ghosts = values.filter((v) => !v.found).map((v) => `${v.name} ${v.value}`);
    return {
      output: { shown: true, flags: values.map((v) => ({ name: v.name, value: v.value, range: v.range, flag: v.flag })), ...(ghosts.length ? { not_in_document: ghosts, warning: "These numbers are not in the attached document. Correct yourself in the answer." } : {}), note: "The person already sees this review. Do not repeat it: say what matters most and what to do next." },
      card: { kind: "exam", review },
    };
  },
  async build_differential(input) {
    const items = (Array.isArray(input.items) ? input.items : []).filter(isObject).slice(0, 8).map((d) => ({
      name: str(d.name, 160), likelihood: (["high", "medium", "low"].includes(String(d.likelihood)) ? d.likelihood : "low") as "high" | "medium" | "low", mustNotMiss: d.must_not_miss === true, favour: strings(d.favour, 5), against: strings(d.against, 5), test: str(d.test, 300),
    })).filter((d) => d.name);
    if (items.length < 2) throw new ToolError("A differential needs at least two options");
    const differential: Differential = { summary: str(input.summary, 500), items, missing: strings(input.missing, 8), redFlags: strings(input.red_flags, 6) };
    return { output: { shown: true, note: "The clinician sees the table. Add only the reasoning behind the first choice and the next step." }, card: { kind: "differential", differential } };
  },
  async draft_note(input) {
    const type = (["soap", "referral", "discharge", "patient"].includes(String(input.type)) ? input.type : "soap") as Note["type"];
    const sections = (Array.isArray(input.sections) ? input.sections : []).filter(isObject).slice(0, 8).map((s) => ({ heading: str(s.heading, 80), text: str(s.text, 5000) })).filter((s) => s.heading || s.text);
    if (!sections.length) throw new ToolError("sections are required");
    return { output: { shown: true, note: "The clinician can edit, copy and save it. Mention only what they must confirm." }, card: { kind: "note", note: { type, title: str(input.title, 160), sections, missing: strings(input.missing, 10) } } };
  },
  async calculate(input) {
    const calc = CALCULATORS.find((x) => x.id === input.calculator);
    if (!calc) throw new ToolError(`calculator must be one of ${CALCULATORS.map((x) => x.id).join(", ")}`);
    const r = calculate(calc, (isObject(input.inputs) ? input.inputs : {}) as CalcInput);
    if (!("result" in r)) throw new ToolError([r.missing.length ? `Missing: ${r.missing.join(", ")}. Ask for them, do not assume them` : "", r.wrong.length ? `Out of range: ${r.wrong.join("; ")}` : ""].filter(Boolean).join(". "));
    return {
      output: { calculator: calc.name.en, inputs: r.values, results: Object.fromEntries(r.result.lines.map((l) => [l.label.en, `${Number(l.value.toFixed(l.digits))} ${l.unit}`.trim()])), ...(r.result.reading ? { reading: r.result.reading.en } : {}), limits: calc.note.en, source: calc.source },
      card: { kind: "calc", id: calc.id, values: r.values },
    };
  },
  async open_speciality(input, c) {
    const s = skillById(str(input.id, 64));
    if (!s?.spaces.includes(c.profile)) throw new ToolError("This space has no speciality with that id");
    return { output: { name: s.name.en, instructions: s.body } };
  },
  async remember(input, c) {
    const fact = str(input.fact, 240);
    if (!fact) throw new ToolError("fact is required");
    const card = proposeMemory(fact, c.profile, false);
    if (!card.text) return { output: { saved: false, note: card.state === "secret" ? "Passwords and document numbers are never saved. Tell the person." : "Data about patients is not saved in this space. Tell the person." } };
    return { output: { saved: false, note: "The app is asking the person whether to save it. Do not say that it is saved." }, card };
  },
  async work_out(input, c) {
    const clock = clockNow(), out: Dict = {};
    const expression = str(input.expression, 200), place = str(input.place, 80), until = str(input.until, 40), date = str(input.date, 40);
    if (expression) {
      const value = compute(expression);
      if (value === null) throw new ToolError("That expression cannot be computed. Use numbers, + - * / ^ %, parentheses, sqrt, ln, log, exp, sin, cos, tan");
      out.expression = expression; out.value = value;
    }
    if (place) {
      const zone = zoneOf(place);
      if (!zone) throw new ToolError("Unknown place, or a country with several time zones. Ask for the city");
      out.place = place; out.time = `${sayDay(today({ ...clock, zone }), c.lang)}, ${sayTime({ ...clock, zone }, c.lang)}`;
    }
    if (date || until || input.add !== undefined) {
      const from = date ? readDay(date, today(clock)) : today(clock);
      if (!from) throw new ToolError("date must be YYYY-MM-DD");
      out.from = sayDay(from, c.lang);
      if (until) { const to = readDay(until, today(clock)); if (!to) throw new ToolError("until must be YYYY-MM-DD"); out.until = sayDay(to, c.lang); out.days = daysBetween(from, to); }
      const add = Number(input.add), unit = (["day", "week", "month", "year"] as const).find((u) => u === input.unit) ?? "day";
      if (input.add !== undefined && Number.isInteger(add) && Math.abs(add) < 100_000) { const to = addTo(from, add, unit); out.result = `${sayDay(to, c.lang)} (${iso(to)})`; }
    }
    if (!Object.keys(out).length) throw new ToolError("Give an expression, a place or a date");
    return { output: out };
  },
};

/** Runs a tool if this profile may use it. The input comes from a model, so nothing in it is trusted. */
export async function runTool(name: string, input: unknown, c: ToolContext): Promise<ToolResult> {
  if (!PROFILE_RULES[c.profile].tools.includes(name as ToolName)) throw new ToolError(`Tool ${name} is not available in this profile`);
  return HANDLERS[name as ToolName](isObject(input) ? input : {}, c);
}
