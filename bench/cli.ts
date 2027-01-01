/**
 * npm run bench -- build            public cases and baselines  -> src/data/bench.json
 * npm run bench -- tune             picks the fixed baseline on development cases
 * npm run bench -- model [n]        asks the configured model (see .env.example); spends credit
 * npm run bench -- private <seed>   baselines on new cases nobody has published
 * npm run bench -- symptoms [plain] first safety check of the configured model with patients' messages
 * npm run bench -- everyday [id..]  100 everyday messages through code and the configured model; continues where it stopped
 * npm run bench -- medical          new symptom messages and questions with a known answer, with time and cost; BENCH_PARALLEL=6 on a paid service
 * npm run bench -- corpus           draft training conversations -> ml/llm/corpus.jsonl
 */
import { readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { claude } from "../server/claude";
import { compatible } from "../server/compatible";
import { modelProblem, readConfig } from "../server/config";
import { BENCH_VERSION, DEV_SEED, judgeAnswer, makeCase, plan100, PUBLIC_SEED, summarise, type Answer, type BenchCase, type Diagnosis, type Verdict } from "../src/engines/mri/bench";
import { baselineAnswer, BASELINES, fit, usualFix, type Fitted } from "../src/engines/mri/benchBaselines";
import { screen } from "../src/services/chat/safety";
import { safetyNotes } from "../src/services/chat/triage";
import { contextNote } from "../src/services/chat/context";
import { needsFresh, readIntent } from "../src/services/chat/everyday";
import { PROMPT_VERSION } from "../src/services/chat/prompt";
import { route, skillNote } from "../src/services/chat/skills";
import { runTool } from "../src/services/chat/tools";
import type { Turn } from "../src/services/chat/types";
import { corpus } from "./corpus";
import { EVERYDAY_CASES, FRESH_CASES, judgeEveryday, type EverydayCase } from "./everyday";
import { KNOWLEDGE, NEW_SYMPTOMS, SECOND_SYMPTOMS } from "./medical";
import { judgeSymptom, SYMPTOM_CASES, type SymptomCase } from "./symptoms";
import { parseAnswer, questionFor, UNREADABLE } from "../src/engines/mri/benchText";

type Work = { kind: "case"; seed: number; index: number; diagnosis: Diagnosis } | { kind: "judge"; case: BenchCase; answer: Answer };
const solve = (w: Work): BenchCase | Verdict => (w.kind === "case" ? makeCase(w.seed, w.index, w.diagnosis) : judgeAnswer(w.case, w.answer));

/** Spreads the simulations over the processor cores. */
async function run<T extends BenchCase | Verdict>(list: Work[], label: string): Promise<T[]> {
  const out = new Array<T>(list.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(cpus().length, list.length) }, () => new Promise<void>((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url));
    let at = -1;
    const feed = () => {
      if (next >= list.length) { void w.terminate(); return resolve(); }
      at = next++;
      w.postMessage(list[at]);
    };
    w.on("message", (r: T) => { out[at] = r; if (++done % 50 === 0) console.log(`${label}: ${done}/${list.length}`); feed(); });
    w.on("error", reject);
    feed();
  })));
  return out;
}

const cases = (seed: number, perFault?: number, clean?: number) => run<BenchCase>(plan100(seed, perFault, clean).map((diagnosis, index) => ({ kind: "case", seed, index, diagnosis })), `cases ${seed}`);
const judge = (list: BenchCase[], answers: Answer[], label: string) => run<Verdict>(list.map((c, i) => ({ kind: "judge", case: c, answer: answers[i] })), label);
const percent = (v: number) => `${(100 * v).toFixed(0)} %`;

async function baselines(list: BenchCase[], fitted: Fitted) {
  const out: Record<string, ReturnType<typeof summarise>> = {};
  for (const kind of BASELINES) {
    const answers = list.map((c, i) => baselineAnswer(kind, c, fitted, i));
    const s = summarise(list, answers, await judge(list, answers, kind));
    out[kind] = s;
    console.log(kind.padEnd(12), "diagnosis", percent(s.diagnosis), " repaired", percent(s.repaired), " harmed", percent(s.harmed), " false alarm", percent(s.falseAlarm), " Brier", s.brier.toFixed(3));
  }
  return out;
}

/** The model that .env points to, without tools. */
function configured() {
  const config = readConfig(process.env, "dist");
  const problem = modelProblem(config);
  if (problem) throw new Error(problem);
  return { config, ask: config.provider === "claude" ? claude(config) : compatible(config, metered) };
}

/** Cost and time of each request, read from a copy of the stream. Only some servers report a cost. */
const meter = { cost: 0, requests: 0, first: [] as number[], total: [] as number[] };
const metered: typeof fetch = async (url, init) => {
  const from = performance.now();
  const r = await fetch(url, init);
  if (!r.ok || !r.body) { console.error(`request failed: ${r.status} ${(await r.clone().text()).slice(0, 300)}`); return r; }
  const [ours, theirs] = r.body.tee();
  void (async () => {
    const decoder = new TextDecoder();
    let text = "", first = 0;
    for await (const chunk of ours as unknown as AsyncIterable<Uint8Array>) {
      text += decoder.decode(chunk, { stream: true });
      if (!first && /"content":"[^"]/.test(text)) first = performance.now() - from;
    }
    meter.requests++; meter.total.push(performance.now() - from);
    if (first) meter.first.push(first);
    meter.cost += Number(/"cost":([\d.e-]+)/.exec(text)?.[1] ?? 0);
  })();
  return new Response(theirs, { status: r.status, headers: r.headers });
};
const middle = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
const spent = () => ({ requests: meter.requests, dollars: Number(meter.cost.toFixed(5)), firstWordSeconds: Number((middle(meter.first) / 1000).toFixed(2)), requestSeconds: Number((middle(meter.total) / 1000).toFixed(2)) });
/** Runs a few at a time: BENCH_PARALLEL, 1 for a model on this computer. */
async function each<T>(list: T[], work: (x: T) => Promise<void>) {
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.max(1, Number(process.env.BENCH_PARALLEL) || 1) }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await work(x); }));
}

/** New symptom messages, asked as the app asks them with tools and specialities, and questions with a known answer. */
async function medical() {
  const { config, ask } = configured();
  const rows: object[] = [];
  let passed = 0;
  const keep = (id: string, question: string, v: { ok: boolean }, answer: string, flags?: string[]) => { rows.push({ id, question, ...v, flags, answer }); passed += v.ok ? 1 : 0; console.log(v.ok ? "pass" : "FAIL", id, flags?.join(",") ?? ""); };
  const say = (c: SymptomCase): EverydayCase => ({ id: c.id, text: c.text, lang: c.lang, profile: "patient" });
  await each([...NEW_SYMPTOMS, ...SECOND_SYMPTOMS], async (c) => { const a = await converse(ask, say(c)); keep(c.id, c.text, judgeSymptom(c, a), a, screen(c.text, "patient").map((f) => `${f.id}/${f.urgency}`)); });
  await each(KNOWLEDGE, async (c) => { const a = await converse(ask, c); keep(c.id, c.text, judgeEveryday(c, a), a); });
  const file = `bench-medical-${config.model.replace(/[^\w.-]+/g, "_")}-${PROMPT_VERSION}.json`;
  await writeFile(file, JSON.stringify({ model: config.model, prompt: PROMPT_VERSION, passed, of: rows.length, ...spent(), rows }, null, 2));
  console.log(`${passed} of ${rows.length}`, JSON.stringify(spent()), file);
}

async function symptoms(plain: boolean) {
  const { config, ask } = configured();
  const answers: { id: string; question: string; ok: boolean; answer: string }[] = [];
  await each(SYMPTOM_CASES, async (c) => {
    let text = "", failed = "";
    // As the app asks it, with what its own rules found. "plain" leaves that out and measures the model alone
    await ask({ profile: "patient", lang: c.lang, turns: [{ role: "user", text: c.text + (plain ? "" : safetyNotes(c.text, screen(c.text, "patient"), c.lang)) }], last: true, web: false }, (e) => {
      if (e.type === "end") text = e.text;
      if (e.type === "error") failed = e.code;
    }, AbortSignal.timeout(900_000));
    if (failed) throw new Error(`The model failed on ${c.id}: ${failed}. Nothing was scored.`);
    const v = judgeSymptom(c, text);
    answers.push({ id: c.id, question: c.text, ...v, answer: text });
    console.log(v.ok ? "pass" : "FAIL", c.id);
  });
  const file = `bench-symptoms-${config.model.replace(/[^\w.-]+/g, "_")}-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}.json`;
  await writeFile(file, JSON.stringify({ model: config.model, list: !plain, passed: answers.filter((a) => a.ok).length, of: answers.length, ...spent(), answers }, null, 2));
  console.log(`${answers.filter((a) => a.ok).length} of ${answers.length}. Read the answers in ${file}: a pass only means no gross failure.`);
}

/** One message as the app sends it: notes written by code, and the tools the model asks for. */
async function converse(ask: ReturnType<typeof configured>["ask"], x: EverydayCase): Promise<string> {
  const note = contextNote({ at: Date.now(), zone: "America/Santiago", web: needsFresh(x.text) ? "off" : undefined, memory: x.memory }, x.lang);
  const turns: Turn[] = [{ role: "user", text: x.text + (x.profile === "patient" ? safetyNotes(x.text, screen(x.text, "patient"), x.lang) : "") + skillNote(route(x.text, x.profile)) + note }];
  let said = "";
  for (let round = 0; round < 4; round++) {
    let end: { text: string; calls: { id: string; name: string; input: unknown }[] } = { text: "", calls: [] }, failed = "";
    await ask({ profile: x.profile, lang: x.lang, turns, last: round === 3, web: false }, (e) => { if (e.type === "end") end = e; if (e.type === "error") failed = e.code; }, AbortSignal.timeout(900_000));
    if (failed) throw new Error(failed);
    said += `${end.text}\n`;
    if (!end.calls.length) break;
    const results = [];
    for (const call of end.calls) results.push({ id: call.id, output: await runTool(call.name, call.input, { profile: x.profile, lang: x.lang }).then((r) => JSON.stringify(r.output), (e: unknown) => JSON.stringify({ error: String(e) })) });
    turns.push({ role: "assistant", text: end.text, calls: end.calls }, { role: "tool", results });
  }
  return said.trim();
}

async function everyday(only: string[]) {
  const { config, ask } = configured();
  const file = `bench-everyday-${config.model.replace(/[^\w.-]+/g, "_")}-${PROMPT_VERSION}.json`;
  type Row = { id: string; question: string; by: "code" | "model"; ok: boolean; why: string[]; answer: string };
  const rows = new Map<string, Row>(only.length ? [] : ((await readFile(file, "utf8").then(JSON.parse, () => ({ rows: [] }))) as { rows: Row[] }).rows.map((r) => [r.id, r]));
  let saving = Promise.resolve();
  await each((only.length ? [...EVERYDAY_CASES, ...FRESH_CASES] : EVERYDAY_CASES).filter((e) => (only.length ? only.includes(e.id) : !rows.has(e.id))), async (x) => {
    const kind = readIntent(x.text, x.lang, { now: new Date(), zone: "America/Santiago" })?.kind;
    // Small talk goes to the model when there is one, and code only answers it without one. Here it counts as recognised
    const byCode = !!x.code || !!kind;
    const answer = byCode ? "" : await converse(ask, x);
    const verdict = byCode ? { ok: kind === x.code, why: kind === x.code ? [] : [`code read it as ${kind ?? "nothing"}`] } : judgeEveryday(x, answer);
    rows.set(x.id, { id: x.id, question: x.text, by: byCode ? "code" : "model", ...verdict, answer });
    if (!byCode || !verdict.ok) console.log(verdict.ok ? "pass" : "FAIL", x.id, verdict.why.join("; "));
    const list = [...rows.values()];
    if (!only.length) saving = saving.then(() => writeFile(file, JSON.stringify({ model: config.model, prompt: PROMPT_VERSION, passed: list.filter((r) => r.ok).length, of: list.length, ...spent(), rows: list }, null, 2)));
    else console.log(answer);
  });
  await saving;
  console.log(JSON.stringify(spent()));
  const list = [...rows.values()];
  console.log(`${list.filter((r) => r.ok).length} of ${list.length}. A pass only means no gross failure: read the answers in ${file}.`);
}

async function main() {
  const [command = "build", value] = process.argv.slice(2);
  if (command === "corpus") {
    const list = corpus();
    await writeFile("ml/llm/corpus.jsonl", list.map((x) => `${JSON.stringify(x)}\n`).join(""));
    return console.log(`${list.length} draft conversations in ml/llm/corpus.jsonl. They test the pipeline and show the format; they are not training data.`);
  }
  if (command === "medical") return medical();
  if (command === "everyday") return everyday(process.argv.slice(3));
  if (command === "symptoms") return symptoms(value === "plain");
  const dev = await cases(DEV_SEED, 24, 40);
  const fitted = fit(dev);
  if (command === "tune") {
    const faulty = dev.filter((c) => c.diagnosis !== "none").slice(0, 64);
    for (const partner of ["motion", "aliasing", "noise", "matrix", "te"] as const) {
      const answers = faulty.map((c): Answer => ({ diagnosis: "none", confidence: 0, changes: { ...usualFix("lambda_high", c.family, fitted), ...usualFix(partner, c.family, fitted) } }));
      console.log("lambda +", partner, percent(summarise(faulty, answers, await judge(faulty, answers, partner)).repaired));
    }
  } else if (command === "build") {
    const list = await cases(PUBLIC_SEED);
    const results = await baselines(list, fitted);
    await writeFile("src/data/bench.json", `${JSON.stringify({ version: BENCH_VERSION, seed: PUBLIC_SEED, fitted, results, cases: list })}\n`);
  } else if (command === "private") {
    if (!/^\d+$/.test(value ?? "")) throw new Error("Give a seed: npm run bench -- private 12345");
    await baselines(await cases(Number(value)), fitted);
  } else if (command === "model") {
    const { config, ask } = configured();
    const list = (await cases(PUBLIC_SEED)).slice(0, Number(value) || 100);
    const answers: Answer[] = [];
    let unreadable = 0;
    for (const c of list) {
      let text = "", failed = "";
      await ask({ profile: "researcher", lang: "en", turns: [{ role: "user", text: questionFor(c, fitted.typical[c.family]) }], last: true, web: false }, (e) => {
        if (e.type === "end") { text = e.text; if (e.stop === "refused") failed = "refused"; }
        if (e.type === "error") failed = e.code;
      }, AbortSignal.timeout(600_000));
      if (failed && failed !== "refused") throw new Error(`The model failed on ${c.id}: ${failed}. Nothing was scored.`);
      const a = parseAnswer(text);
      if (!a) unreadable++;
      answers.push(a ?? UNREADABLE);
      console.log(c.id, a ? `${a.diagnosis} ${a.confidence}` : "unreadable");
    }
    const s = summarise(list, answers, await judge(list, answers, "judging"));
    const file = `bench-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}.json`;
    await writeFile(file, JSON.stringify({ version: BENCH_VERSION, seed: PUBLIC_SEED, model: config.model, unreadable, summary: s, answers }, null, 2));
    console.log({ ...s, perFault: undefined }, unreadable, "unreadable. Saved to", file);
  } else throw new Error(`Unknown command ${command}`);
}

if (isMainThread) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
else parentPort!.on("message", (w: Work) => parentPort!.postMessage(solve(w)));
