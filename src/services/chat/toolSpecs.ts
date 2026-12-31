import { PROFILE_RULES, type Profile, type ToolName } from "../../data/profiles";

/** Plain JSON, shared by the browser and the server. The tools themselves run in the browser. */
export interface ToolSpec { name: ToolName; description: string; inputSchema: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: boolean } }

const DISCIPLINE = { type: "string", enum: ["mri", "neuro", "heart", "lung"] };
const PARAMS = { type: "object", description: "Only the parameters that differ from the default. Keys and ranges are in the instructions.", additionalProperties: true };
const METHOD = { type: "string", enum: ["zf", "cs", "ai"], description: "MRI only. Reconstruction: zero-filled, compressed sensing (TV) or the PhasorNet-0 network. Default cs." };
const METRIC = { type: "string", enum: ["psnr", "ssim", "nrmse", "cnr", "scanTime", "snr", "accuracy", "ef", "edp", "strokeVolume", "peakStress", "driving", "power", "strain", "plateau"], description: "mri: psnr ssim nrmse cnr scanTime. neuro: snr accuracy. heart: ef edp strokeVolume peakStress. lung: driving power strain plateau." };

const schema = (properties: Record<string, unknown>, required: string[]) => ({ type: "object" as const, properties, required, additionalProperties: false });
const text = (description: string) => ({ type: "string", description });
const list = (description: string, maxItems = 8) => ({ type: "array", items: { type: "string" }, maxItems, description });

const SPECS: Record<ToolName, ToolSpec> = {
  search_library: {
    name: "search_library",
    description: "Searches PhasorA's own reviewed content: patient guides about tests, lessons, tool catalogue and applications. Returns short extracts with their sources. Use it before answering from memory when the topic could be covered.",
    inputSchema: schema({ query: text("Keywords, in the person's language") }, ["query"]),
  },
  show_demo: {
    name: "show_demo",
    description: "Shows a before/after picture made by the simulator, explained in plain words. Use it when seeing it helps: why staying still matters, why a scan takes time, what blinking does to an EEG, what a weaker magnet changes.",
    inputSchema: schema({ demo: { type: "string", enum: ["stay_still", "faster_scan", "blink", "smaller_magnet"] } }, ["demo"]),
  },
  prepare_visit: {
    name: "prepare_visit",
    description: "Creates a one-page sheet the person can save and take to their appointment. Call it only with facts the person gave. Leave out what they did not say. Never put a diagnosis in it.",
    inputSchema: schema({
      reason: text("Main reason for the visit, in the person's own words"),
      since: text("When it started and how it changed"),
      details: list("Facts they mentioned: where, how strong, what makes it better or worse, other symptoms"),
      history: list("Conditions, operations, pregnancy, allergies they mentioned"),
      medicines: list("Medicines and doses they mentioned"),
      questions: list("3 to 6 questions worth asking the clinician", 6),
    }, ["reason", "questions"]),
  },
  simulate: {
    name: "simulate",
    description: "Runs the real simulator once and shows the result to the person. Returns the applied parameters, metrics and what the built-in physical rules found. Quote only numbers it returns.",
    inputSchema: schema({ discipline: DISCIPLINE, params: PARAMS, method: METHOD }, ["discipline"]),
  },
  compare: {
    name: "compare",
    description: "Runs the simulator twice, with a base protocol and with one change, and shows both side by side. Returns the metric before and after, and whether your prediction held. Use it to check any claim of the form 'changing X improves Y'.",
    inputSchema: schema({ discipline: DISCIPLINE, base: PARAMS, change: { ...PARAMS, description: "What changes with respect to base" }, metric: METRIC, method: METHOD, expect: { type: "string", enum: ["increase", "decrease", "no_change"], description: "Your prediction for the metric" } }, ["discipline", "change", "metric"]),
  },
  sweep: {
    name: "sweep",
    description: "Runs the simulator over 2 to 8 values of one numeric parameter and plots a metric. Use it for ablations and to find an optimum.",
    inputSchema: schema({ discipline: DISCIPLINE, base: PARAMS, parameter: text("Key of the parameter to vary"), values: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 8 }, metric: METRIC, method: METHOD }, ["discipline", "parameter", "values", "metric"]),
  },
  get_script: {
    name: "get_script",
    description: "Generates a runnable script for these exact parameters and shows it with copy and download buttons. Do not repeat the code in your answer.",
    inputSchema: schema({ discipline: DISCIPLINE, params: PARAMS, library: { type: "string", enum: ["komamri", "pytorch", "mne", "scipy", "pinn", "scikit-fem", "ventilator"], description: "mri: komamri, pytorch. neuro: mne, scipy. heart: pinn, scikit-fem. lung: ventilator, pinn." } }, ["discipline", "library"]),
  },
  make_quiz: {
    name: "make_quiz",
    description: "Shows an interactive quiz. Write 1 to 5 questions, each with 3 or 4 options, one correct answer and a short reason.",
    inputSchema: schema({
      questions: { type: "array", minItems: 1, maxItems: 5, items: schema({ prompt: text("Question"), options: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 4 }, answer: { type: "integer", minimum: 0, maximum: 3 }, why: text("Why the answer is right, one or two sentences") }, ["prompt", "options", "answer", "why"]) },
    }, ["questions"]),
  },
  report_finding: {
    name: "report_finding",
    description: "Records a structured finding and tests its ablation on the simulator before showing it. Use it to close a diagnosis or a hypothesis. The verdict comes from the simulator, not from you: if it contradicts you, say so and revise.",
    inputSchema: schema({
      claim: text("The diagnosis or hypothesis in one sentence"),
      mechanism: text("The physics behind it, two sentences at most"),
      operator: text("Forward model or equation in LaTeX, without dollar signs"),
      discipline: DISCIPLINE, base: PARAMS, change: { ...PARAMS, description: "Minimal ablation: the smallest change that separates your claim from the alternatives" },
      metric: METRIC, method: METHOD, expect: { type: "string", enum: ["increase", "decrease", "no_change"] },
      falsifier: text("The observation that would prove the claim wrong"),
      unverified: list("Statements that need a source or real data", 6),
      confidence: { type: "number", minimum: 0, maximum: 1 },
    }, ["claim", "mechanism", "discipline", "change", "metric", "expect", "falsifier", "confidence"]),
  },
  search_literature: {
    name: "search_literature",
    description: "Searches Europe PMC (PubMed and preprints) and returns titles, authors, year, journal, DOI and abstract extracts. Cite only papers it returns, and say when a paper is a preprint.",
    inputSchema: schema({ query: text("Search terms in English"), recent: { type: "boolean", description: "true: only the last five years" } }, ["query"]),
  },
};

export const toolSpecs = (profile: Profile, literature: boolean): ToolSpec[] =>
  PROFILE_RULES[profile].tools.filter((n) => literature || n !== "search_literature").map((n) => SPECS[n]);
