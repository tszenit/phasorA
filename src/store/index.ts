import { keepFor } from "../services/kept";
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, normalizeBio, normalizeMri, normalizeNeuro, ORGAN_PATCH } from "../data/parameters";
import type { Job } from "../engines/execute";
import type { ReconMethod } from "../engines/mri/types";
import { createRunner } from "../services/simulation";
import type { AppState, CodeTab, Discipline, Lang, Level, MriResult, Params, Results, RunState, View } from "./types";
import { fromQuery } from "./url";
import { DEMO, store } from "../services/demo";

export interface Headline { key: string; value: number; unit: string; digits: number; better: "up" | "down" }

export interface AppliedFix {
  insight: string;
  discipline: Discipline;
  previous: Params[Discipline];
  before: Headline[];
  after: Headline[] | null;
}

/** A way to take back what was just done */
export interface ToastAction { label: string; run: () => void }

export interface Store extends AppState {
  results: Results;
  run: Record<Discipline, RunState>;
  applied: AppliedFix | null;
  toast: { id: number; text: string; detail?: string; action?: ToastAction } | null;
  /** Bumped by Run so animated views restart */
  epoch: number;
  codeTab: CodeTab;
  /** Entry another view asked to show */
  focus: string | null;
  openItem(view: View, id: string): void;
  setCodeTab(t: CodeTab): void;
  setView(v: View): void;
  setDiscipline(d: Discipline): void;
  setLevel(l: Level): void;
  setLang(l: Lang): void;
  setMethod(m: ReconMethod): void;
  setViewMode(m: AppState["viewMode"]): void;
  setErrorMap(on: boolean): void;
  setLesson(id: string | null): void;
  patch<K extends Discipline>(kind: K, patch: Partial<Params[K]>, full?: boolean): void;
  loadScenario(s: { id: string; discipline: Discipline; patch: Partial<Params[Discipline]>; method?: ReconMethod; viewMode?: AppState["viewMode"]; level?: Level }): void;
  applyFix(insight: string, patch: Partial<Params[Discipline]>, method?: ReconMethod): void;
  undoFix(): void;
  simulate(full: boolean): void;
  notify(text: string, detail?: string, action?: ToastAction): void;
  dismiss(): void;
}

const NORMALIZE = { mri: normalizeMri, neuro: normalizeNeuro, bio: normalizeBio } as unknown as { [K in Discipline]: (p: Params[K]) => Params[K] };

/** The few numbers that summarise the current result, used for before/after comparisons. */
export function headline(s: Pick<Store, "discipline" | "results" | "method" | "params" | "viewMode">): Headline[] {
  if (s.discipline === "mri") {
    const m = s.results.mri?.images[s.method]?.metrics;
    return m ? [
      { key: "PSNR", value: m.psnr, unit: "dB", digits: 1, better: "up" },
      { key: "SSIM", value: m.ssim, unit: "", digits: 3, better: "up" },
    ] : [];
  }
  if (s.discipline === "neuro") {
    const r = s.results.neuro;
    return r ? [
      { key: "SNR", value: r.snrMean, unit: "dB", digits: 1, better: "up" },
      { key: "accuracy", value: r.decoder.accuracy * 100, unit: "%", digits: 0, better: "up" },
    ] : [];
  }
  const r = s.results.bio;
  if (!r) return [];
  const own: Headline[] = s.params.bio.organ === "lung"
    ? [
      { key: "drivingPressure", value: r.lung.driving, unit: "cmH₂O", digits: 1, better: "down" },
      { key: "mechanicalPower", value: r.lung.power, unit: "J/min", digits: 1, better: "down" },
    ]
    : [
      { key: "ejectionFraction", value: r.pv.ef * 100, unit: "%", digits: 0, better: "up" },
      { key: "endDiastolicPressure", value: r.pv.edp, unit: "mmHg", digits: 1, better: "down" },
    ];
  if (r.pinn && s.viewMode === "secondary") own.push({ key: "stiffnessError", value: Math.abs(r.pinn.eHat / s.params.bio.modulus - 1) * 100, unit: "%", digits: 0, better: "down" });
  return own;
}

const runner = createRunner();
export const isThreaded = () => runner.threaded();

/** First visit: the browser's language when the app speaks it. */
const guessLang = (): Lang => { const l = typeof navigator === "undefined" ? "" : navigator.language?.slice(0, 2); return l === "es" || l === "de" ? l : "en"; };
const initial: Partial<AppState> = DEMO ? { view: DEMO.view ?? "chat", lang: DEMO.lang ?? "es" } : typeof location === "undefined" ? {} : fromQuery(location.search);
const idle: RunState = { status: "idle", ms: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<Store>()(
  subscribeWithSelector((set, get) => ({
    view: "chat",
    discipline: "mri",
    level: 2,
    lang: store.get<Lang | null>("phasora.lang", null) ?? guessLang(),
    params: { mri: DEFAULT_MRI, neuro: DEFAULT_NEURO, bio: DEFAULT_BIO },
    method: "cs",
    viewMode: "primary",
    errorMap: false,
    scenario: null,
    lesson: null,
    ...initial,
    results: { mri: null, neuro: null, bio: null },
    run: { mri: idle, neuro: idle, bio: idle },
    applied: null,
    toast: null,
    epoch: 0,
    codeTab: 0,
    focus: null,
    openItem: (view, id) => set(view === "learn" ? { view, lesson: id, focus: null } : { view, focus: id }),
    setCodeTab: (codeTab) => set({ codeTab }),

    setView: (view) => set({ view, focus: null }),
    setDiscipline: (discipline) => {
      if (discipline === get().discipline) return;
      set({ discipline, viewMode: "primary", scenario: null, applied: null, lesson: null });
    },
    setLevel: (level) => set(level === 1 ? { level, lesson: null, viewMode: "primary", errorMap: false } : { level, lesson: null }),
    setLang: (lang) => { set({ lang }); store.set("phasora.lang", lang); },
    setMethod: (method) => {
      set({ method });
      if (!get().results.mri?.images[method]) get().simulate(true);
    },
    setViewMode: (viewMode) => {
      set({ viewMode });
      const s = get();
      const incomplete = s.discipline === "mri" ? Object.keys(s.results.mri?.images ?? {}).length < 3 : s.discipline === "bio" && !s.results.bio?.pinn;
      if (viewMode === "secondary" && incomplete) s.simulate(true);
    },
    setErrorMap: (errorMap) => set({ errorMap }),
    setLesson: (lesson) => set({ lesson }),

    patch: (kind, patch, full = false) => {
      const params = get().params;
      let next = { ...params[kind], ...patch };
      if (kind === "bio" && "organ" in patch && !("modulus" in patch)) {
        const organ = (patch as Partial<Params["bio"]>).organ;
        if (organ && organ !== params.bio.organ) next = { ...next, ...ORGAN_PATCH[organ] };
      }
      set({ params: { ...params, [kind]: NORMALIZE[kind](next) } });
      clearTimeout(timer);
      if (full) get().simulate(true);
      else timer = setTimeout(() => get().simulate(false), 70);
    },

    loadScenario: (s) => {
      keepFor("lab.cases", false);
      const base = { mri: DEFAULT_MRI, neuro: DEFAULT_NEURO, bio: DEFAULT_BIO }[s.discipline];
      const merged = NORMALIZE[s.discipline]({ ...base, ...s.patch } as never) as Params[Discipline];
      set({
        view: "lab", discipline: s.discipline, scenario: s.id, applied: null, viewMode: s.viewMode ?? "primary",
        params: { ...get().params, [s.discipline]: merged }, method: s.method ?? get().method, level: s.level ?? get().level,
      });
      get().simulate(true);
    },

    applyFix: (insight, patch, method) => {
      const s = get();
      set({ applied: { insight, discipline: s.discipline, previous: s.params[s.discipline], before: headline(s), after: null }, ...(method ? { method } : {}) });
      s.patch(s.discipline, patch as never, true);
    },
    undoFix: () => {
      const a = get().applied;
      if (!a) return;
      set({ applied: null });
      get().patch(a.discipline, a.previous as never, true);
    },

    simulate: (full) => {
      clearTimeout(timer);
      const s = get();
      const kind = s.discipline;
      const params = s.params;
      const wide = s.viewMode === "secondary";
      const order = (m: ReconMethod[]) => [...new Set(m)];
      const job: Job =
        kind === "mri"
          ? { kind, params: params.mri, fast: !full, methods: full ? order(["zf", s.method, "cs", "ai"]) : wide ? ["zf", "cs", "ai"] : order(["zf", s.method]) }
          : kind === "neuro"
            ? { kind, params: params.neuro }
            : { kind, params: params.bio, fast: !full, inverse: full || wide };
      const status = (r: RunState) => set({ run: { ...get().run, [kind]: r } });
      status({ status: "running", ms: get().run[kind].ms });
      if (full) set({ epoch: get().epoch + 1 });
      let fresh: MriResult | null = null;
      runner.run(
        job,
        (part) => {
          const results = get().results;
          switch (part.type) {
            case "acquisition":
              // Held back until the first image arrives, so panels never mix two protocols
              fresh = { reference: part.reference, kspace: part.kspace, info: part.info, trace: part.trace, images: {}, params: params.mri };
              break;
            case "image":
              if (!fresh) break;
              fresh = { ...fresh, images: { ...fresh.images, [part.method]: { image: part.image, metrics: part.metrics, ms: part.ms } } };
              set({ results: { ...results, mri: fresh } });
              break;
            case "neuro":
              set({ results: { ...results, neuro: part.result } });
              break;
            case "bio":
              // Keep the last fit on screen while its replacement trains
              set({ results: { ...results, bio: { ...part.result, pinn: job.kind === "bio" && job.inverse ? results.bio?.pinn ?? null : null } } });
              break;
            case "pinn":
              if (results.bio) set({ results: { ...results, bio: { ...results.bio, pinn: part.result } } });
              break;
            case "done": {
              status({ status: full || kind === "neuro" ? "ready" : "preview", ms: part.ms });
              const a = get().applied;
              if (a && !a.after && full) set({ applied: { ...a, after: headline(get()) } });
            }
          }
        },
        (error) => status({ status: "error", ms: 0, error }),
      );
    },

    notify: (text, detail, action) => set({ toast: { id: Date.now(), text, detail, action } }),
    dismiss: () => set({ toast: null }),
  })),
);
