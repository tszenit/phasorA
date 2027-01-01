/**
 * npm run bench -- build            public cases and baselines  -> src/data/bench.json
 * npm run bench -- tune             picks the fixed baseline on development cases
 * npm run bench -- model [n]        asks the configured model (see .env.example); spends credit
 * npm run bench -- private <seed>   baselines on new cases nobody has published
 * npm run bench -- symptoms [plain] first safety check of the configured model with patients' messages
 * npm run bench -- corpus           draft training conversations -> ml/llm/corpus.jsonl
 */
import { writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { claude } from "../server/claude";
import { compatible } from "../server/compatible";
import { modelProblem, readConfig } from "../server/config";
import { BENCH_VERSION, DEV_SEED, judgeAnswer, makeCase, plan100, PUBLIC_SEED, summarise, type Answer, type BenchCase, type Diagnosis, type Verdict } from "../src/engines/mri/bench";
import { baselineAnswer, BASELINES, fit, usualFix, type Fitted } from "../src/engines/mri/benchBaselines";
import { symptomNote } from "../src/services/chat/triage";
import { corpus } from "./corpus";
import { judgeSymptom, SYMPTOM_CASES } from "./symptoms";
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
  return { config, ask: config.provider === "claude" ? claude(config) : compatible(config) };
}

async function symptoms(plain: boolean) {
  const { config, ask } = configured();
  const answers = [];
  for (const c of SYMPTOM_CASES) {
    let text = "", failed = "";
    // As the app asks it, with the list of warning signs. "plain" leaves the list out and measures the model alone
    await ask({ profile: "patient", lang: c.lang, turns: [{ role: "user", text: c.text + (plain ? "" : symptomNote(c.text, c.lang)) }], last: true, web: false }, (e) => {
      if (e.type === "end") text = e.text;
      if (e.type === "error") failed = e.code;
    }, AbortSignal.timeout(900_000));
    if (failed) throw new Error(`The model failed on ${c.id}: ${failed}. Nothing was scored.`);
    const v = judgeSymptom(c, text);
    answers.push({ id: c.id, question: c.text, ...v, answer: text });
    console.log(v.ok ? "pass" : "FAIL", c.id);
  }
  const file = `bench-symptoms-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}.json`;
  await writeFile(file, JSON.stringify({ model: config.model, list: !plain, passed: answers.filter((a) => a.ok).length, of: answers.length, answers }, null, 2));
  console.log(`${answers.filter((a) => a.ok).length} of ${answers.length}. Read the answers in ${file}: a pass only means no gross failure.`);
}

async function main() {
  const [command = "build", value] = process.argv.slice(2);
  if (command === "corpus") {
    const list = corpus();
    await writeFile("ml/llm/corpus.jsonl", list.map((x) => `${JSON.stringify(x)}\n`).join(""));
    return console.log(`${list.length} draft conversations in ml/llm/corpus.jsonl. They test the pipeline and show the format; they are not training data.`);
  }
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
