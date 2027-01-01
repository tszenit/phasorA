import { DEMOS, type DemoId } from "../../data/guides";
import type { Profile } from "../../data/profiles";
import { dictionaries } from "../../i18n";
import type { Lang } from "../../store/types";
import { readLabs } from "../exam/labs";
import { SIGNS, symptomById } from "../../data/symptoms";
import { runJob } from "../jobs";
import { searchLibrary, words } from "./library";
import { plain } from "./safety";
import { isMedical } from "./skills";
import { readSymptoms, signsFor } from "./triage";
import { jobFor, rulesFor, runTool, toSetting } from "./tools";
import type { Attachment, Card } from "./types";

type Field = "mri" | "neuro" | "heart" | "lung";
export interface Request { discipline: Field; params: Record<string, unknown>; method?: "zf" | "cs" | "ai"; sweep?: { parameter: string; values: number[]; metric: string }; explicit: boolean }

const NUM = String.raw`\s*(?:=|:|de|of|a|to|at|von|auf|es|is)?\s*(\d+(?:[.,]\d+)?)`;
const number = (text: string, key: string): number | undefined => {
  const m = new RegExp(String.raw`(?:^|[\s(,])(?:${key})${NUM}`).exec(text);
  return m ? Number(m[1].replace(",", ".")) : undefined;
};
const SWEEPS: Record<string, { of: Field; key: RegExp; values: number[]; metric: string }> = {
  r: { of: "mri", key: /\b(undersampl\w*|submuestreo|unterabtast\w*|acelera\w*|accelerat\w*|r(?!\s*[=:]))\b/, values: [1, 2, 3, 4, 6, 8], metric: "ssim" },
  lambda: { of: "mri", key: /λ|\blambda\b|\btv\b|regulari\w*/, values: [0.0005, 0.001, 0.003, 0.01, 0.03, 0.1], metric: "ssim" },
  b0: { of: "mri", key: /\b(b0|field|campo|feld\w*)\b/, values: [0.05, 0.55, 1.5, 3], metric: "ssim" },
  averages: { of: "mri", key: /\b(averag\w*|promedi\w*|mittelung\w*)\b/, values: [1, 2, 4, 8, 16], metric: "ssim" },
  vt: { of: "lung", key: /\b(vt|tidal|volumen corriente|tidalvolumen)\b/, values: [4, 5, 6, 8, 10, 12], metric: "driving" },
  peep: { of: "lung", key: /\bpeep\b/, values: [0, 5, 8, 12, 16, 20], metric: "driving" },
  contractility: { of: "heart", key: /\b(contractil\w*|kontraktil\w*)\b/, values: [0.8, 1.5, 2.4, 3.5, 5], metric: "ef" },
};

/** Reads a simulation request without a language model. Returns null when the text does not ask for one. */
export function parseRequest(message: string): Request | null {
  const t = plain(message).replace(/λ/g, " lambda ");
  const has = (r: RegExp) => r.test(t);
  const lung = has(/\b(lung|pulmon\w*|lunge\w*|ventila\w*|beatmung\w*|peep|tidal|sdra|ards)\b/);
  const mri = has(/\b(mri|mrt|resonancia|k-?space|espacio-?k|k-?raum|undersampl\w*|submuestreo|unterabtast\w*|bssfp|spin echo|e?spiral\w*|radial\w*|poisson|cartesian\w*|kartesisch\w*|tesla|lambda|phasornet|compressed sensing)\b/) || has(/\d\s*t\b/);
  const neuro = has(/\b(eeg|bci|ica|blink\w*|parpade\w*|blinzel\w*|notch|erd|ritmo mu|mu rhythm)\b/);
  const heart = has(/\b(heart|cardiac|corazon|cardiac[oa]|herz\w*|ventric\w*|ventrik\w*|eyeccion|ejection|contractil\w*|kontraktil\w*|myocard\w*|miocard\w*|myokard\w*)\b/);
  const discipline: Field | null = mri ? "mri" : neuro ? "neuro" : lung ? "lung" : heart ? "heart" : null;
  if (!discipline) return null;
  const params: Record<string, unknown> = {};
  const put = (key: string, v: unknown) => { if (v !== undefined) params[key] = v; };
  let method: Request["method"];
  if (discipline === "mri") {
    if (heart) Object.assign(params, { anatomy: "cardiac", sequence: "bssfp", tr: 4, flip: 60, slice: 8 });
    const field = /(\d+(?:[.,]\d+)?)\s*(?:t|tesla)\b/.exec(t);
    if (field) put("b0", Number(field[1].replace(",", ".")));
    put("r", number(t, "r"));
    put("tr", number(t, "tr"));
    put("te", number(t, "te"));
    put("lambda", number(t, "lambda"));
    put("averages", number(t, "averages?|promedios?|mittelungen"));
    for (const [r, v] of [[/\be?spiral\w*/, "spiral"], [/\bradial\w*/, "radial"], [/\b(cartesian\w*|kartesisch\w*)/, "cartesian"], [/\bpoisson\b/, "poisson"]] as const) if (has(r)) put("trajectory", v);
    if (has(/\b(motion|move\w*|movimiento|bewegung\w*|breath\w*|respira\w*|atmung|atmen\w*)\b/)) Object.assign(params, { motion: heart ? "respiratory" : "rigid", motionAmp: heart ? 14 : 6 });
    if (has(/\b(phasornet\w*|neural|red neuronal|netz)\b/)) method = "ai";
    else if (has(/\b(zero-?fill\w*|sin corregir|relleno)\b/)) method = "zf";
  } else if (discipline === "neuro") {
    if (has(/\b(blink\w*|parpade\w*|blinzel\w*)\b/)) put("eog", 150);
    if (has(/\b(without|sin|ohne) ica\b/)) put("ica", false);
    put("notch", number(t, "notch"));
  } else if (discipline === "lung") {
    put("vt", number(t, "vt|tidal volume|volumen corriente|tidalvolumen"));
    put("peep", number(t, "peep"));
    put("rr", number(t, "rr|fr|af"));
    if (has(/\b(ards|sdra|collaps\w*|colaps\w*|injured|lesionad\w*|kollab\w*)\b/)) put("aeration", 0.35);
  } else {
    put("contractility", number(t, "contractility|contractilidad|kontraktilitat"));
    put("preload", number(t, "preload|precarga|vorlast"));
    if (has(/\b(weak\w*|debil\w*|failing|insuficien\w*|schwach\w*|herzschwache)\b/)) put("contractility", 1.1);
    if (has(/\b(stiff\w*|rigid\w*|steif\w*)\b/)) put("modulus", 90);
  }
  const explicit = has(/\b(simul\w*|run|corre|muestra\w*|show|zeig\w*|prueba|try|teste?)\b/);
  let sweep: Request["sweep"];
  if (has(/\b(sweep|barrido|barre|variar|vary|variier\w*|optim\w*|ablation|ablacion)\b/)) {
    // The first quantity named is the one to vary; the rest stay fixed
    const found = Object.entries(SWEEPS).filter(([, s]) => s.of === discipline && s.key.test(t)).sort(([, a], [, b]) => t.search(a.key) - t.search(b.key))[0];
    if (found) {
      sweep = { parameter: found[0], values: found[1].values, metric: found[1].metric };
      delete params[found[0]];
    }
  }
  if (!explicit && !sweep && !Object.values(params).some((v) => typeof v === "number" && v !== 4 && v !== 60 && v !== 8)) return null;
  return { discipline, params, method, sweep, explicit };
}

/** Which plain-language picture fits a patient's question, if any. */
export function demoFor(message: string): DemoId | null {
  const asked = new Set(words(message));
  const best = (Object.keys(DEMOS) as DemoId[]).map((id) => ({ id, n: DEMOS[id].words.split(" ").filter((w) => asked.has(w)).length })).sort((a, b) => b.n - a.n)[0];
  return best.n > 0 ? best.id : null;
}

const SYMBOL: Record<string, string> = { r: "R", lambda: "λ", b0: "B₀", vt: "VT", peep: "PEEP", contractility: "Ees" };

export interface LocalStep { text?: string; tool?: { name: Parameters<typeof runTool>[0]; input: unknown }; card?: Card }

/**
 * Answers without a language model: reviewed guides, lessons and real simulations.
 * It never pretends to understand more than its rules do.
 */
export async function localPlan(message: string, profile: Profile, lang: Lang, urgent: "crisis" | "emergency" | null, files: Attachment[] = [], earlier: string[] = []): Promise<LocalStep[]> {
  const t = dictionaries[lang].chat.local;
  if (urgent) return [{ text: urgent === "crisis" ? t.crisis : t.urgent }];
  if (files.length) {
    const rows = files.flatMap((a) => (a.kind === "text" ? readLabs(a.text) : []));
    if (!rows.length) return [{ text: t.picture }];
    return [{ text: t.labs }, { card: { kind: "exam", review: { what: files[0].name, quality: "", findings: [], values: rows.map((r) => ({ ...r, meaning: "", found: true })), limits: [], urgent: "", next: [], fromImage: false, local: true } } }];
  }
  const hits = searchLibrary(message, lang, profile, 3);
  if (profile === "patient") {
    const triage = readSymptoms(message);
    const ask = (x: NonNullable<typeof triage>, again: boolean): LocalStep[] => {
      const names = new Intl.ListFormat(lang).format(x.symptoms.map((id) => symptomById(id)!.name[lang] + (id === "fever" && x.temperature ? t.degrees(x.temperature) : "")));
      return [{ text: again ? t.again(names) : t.heard(names) }, { card: { kind: "triage", triage: x } }];
    };
    const demo = triage ? null : demoFor(message);
    if (triage && hits.length && triage.symptoms[0] !== "unwell") return [...ask(triage, false), { text: t.alsoGuide(hits[0].title) }, { card: { kind: "library", hits: hits.slice(0, 1).map(({ kind, id }) => ({ kind, id })) } }];
    if (triage && !hits.length) return ask(triage, false);
    if (hits.length) return [{ text: t.guide(hits[0].title) }, { card: { kind: "library", hits: hits.slice(0, 1).map(({ kind, id }) => ({ kind, id })) } }, ...(demo ? [{ tool: { name: "show_demo", input: { demo } } }] : [])];
    if (demo) return [{ text: t.demo }, { tool: { name: "show_demo", input: { demo } } }];
    const before = readSymptoms(message, earlier);
    if (before) return ask(before, true);
    if (!isMedical(message)) return [{ text: t.nothing }];
    return [{ text: t.symptom }, { card: { kind: "visit", sheet: { reason: message.slice(0, 300), since: "", details: [], history: [], medicines: [], questions: [...dictionaries[lang].chat.visit.defaultQuestions] } } }];
  }
  const request = parseRequest(message);
  const seen = profile === "clinician" && !request ? readSymptoms(message) : null;
  if (seen && seen.symptoms[0] !== "unwell") {
    const { now, today } = signsFor(seen.symptoms);
    const list = (ids: typeof now) => ids.map((s) => `- ${SIGNS[s].label[lang]}`).join("\n");
    const sources = seen.symptoms.map((id) => symptomById(id)!.source).map((s) => `[${s.label}](${s.url})`).join(", ");
    return [{ text: `${t.clinician}\n\n**${dictionaries[lang].chat.triage.now}**\n\n${list(now)}\n\n**${dictionaries[lang].chat.triage.today}**\n\n${list(today)}\n\n${sources}` }];
  }
  if (request?.sweep && (profile === "student" || profile === "researcher"))
    return [{ text: t.sweep(SYMBOL[request.sweep.parameter] ?? request.sweep.parameter) }, { tool: { name: "sweep", input: { discipline: request.discipline, base: request.params, method: request.method, ...request.sweep } } }];
  if (request) {
    const { setting } = toSetting(request.discipline, request.params, request.method);
    const related = searchLibrary(message, lang, profile, 12).filter((h) => h.discipline === setting.discipline);
    const rules = rulesFor(setting, await runJob(jobFor(setting)), lang).slice(0, 2);
    return [
      { text: t.ran }, { tool: { name: "simulate", input: { discipline: request.discipline, params: request.params, method: request.method } } },
      { text: rules.map((r) => `**${r.title}.** ${r.body}${r.fix ? ` ${t.suggestion(r.fix.label)}` : ""}${r.source ? ` [${r.source.label}](${r.source.url})` : ""}`).join("\n\n") },
      ...(related.length ? [{ card: { kind: "library" as const, hits: related.slice(0, 2).map(({ kind, id }) => ({ kind, id })) } }] : []),
    ];
  }
  if (hits.length) return [{ text: t.found }, { card: { kind: "library", hits: hits.map(({ kind, id }) => ({ kind, id })) } }];
  return [{ text: t.nothing }];
}
