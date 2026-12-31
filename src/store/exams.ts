import { create } from "zustand";
import { DEFAULT_MRI } from "../data/parameters";
import { SAMPLE_BLOOD } from "../data/samples";
import { N } from "../engines/mri/types";
import { DEMO, store } from "../services/demo";
import { sampleHealth, type HealthData } from "../services/exam/health";
import { readFiles, textExam, type Exam, type Names, type Problem } from "../services/exam/read";
import { readLabs } from "../services/exam/labs";
import { runJob } from "../services/jobs";
import type { Lang } from "./types";

const KEY = "phasora.health.1";
function loadHealth(): HealthData | null {
  const h = store.get<HealthData | null>(KEY, null);
  return h && Array.isArray(h.days) && h.days.every((d) => typeof d?.date === "string" && d.v) ? h : null;
}

interface ExamStore {
  /** Open files. In memory only: nothing about them is ever written. */
  exams: Exam[];
  active: string | null;
  busy: boolean;
  problems: Problem[];
  health: HealthData | null;
  healthKept: boolean;
  add(files: File[], names: Names): Promise<void>;
  sample(kind: "blood" | "scan", lang: Lang, name: string): Promise<void>;
  select(id: string): void;
  edit(id: string, text: string): void;
  /** Returns the way to undo it */
  remove(id: string): () => void;
  setHealth(h: HealthData | null): void;
  keepHealth(on: boolean): void;
  reload(): void;
}

const saved = loadHealth();
export const useExams = create<ExamStore>()((set, get) => {
  const put = (exams: Exam[], problems: Problem[] = []) => set({ exams: [...get().exams, ...exams], active: exams[0]?.id ?? get().active, problems, busy: false });
  return {
    exams: DEMO?.view === "exams" ? [textExam(SAMPLE_BLOOD[DEMO.lang ?? "es"], "", true)] : [], active: null, busy: false, problems: [],
    health: saved, healthKept: !!saved,
    add: async (files, names) => {
      if (!files.length || get().busy) return;
      set({ busy: true, problems: [] });
      const { exams, problems } = await readFiles(files, names);
      put(exams, problems);
    },
    sample: async (kind, lang, name) => {
      if (kind === "blood") return put([textExam(SAMPLE_BLOOD[lang], name, true)]);
      set({ busy: true });
      const parts = await runJob({ kind: "mri", params: { ...DEFAULT_MRI, r: 1, averages: 4 }, methods: ["cs"], fast: false }).catch(() => null);
      const image = parts?.images[0]?.image;
      if (!image) return set({ busy: false });
      const id = `x${Date.now().toString(36)}`;
      put([{ id, kind: "scan", name, sample: true, scan: {
        id, name, modality: "MR", count: 1, spacing: [220 / N, 220 / N], window: null, inverted: false, colour: false, burned: false,
        facts: [["Modality", "MR"], ["Field", `${DEFAULT_MRI.b0} T`], ["TR", `${DEFAULT_MRI.tr} ms`], ["TE", `${DEFAULT_MRI.te} ms`], ["Note", "simulated digital phantom, not a real person"]], frame: async () => ({ w: N, h: N, data: image }),
      } }]);
    },
    select: (active) => set({ active, problems: [] }),
    edit: (id, text) => set({ exams: get().exams.map((e) => (e.id === id && e.kind === "text" ? { ...e, text, labs: readLabs(text) } : e)) }),
    remove: (id) => {
      const { exams, active } = get();
      const at = exams.findIndex((e) => e.id === id);
      const left = exams.filter((e) => e.id !== id);
      set({ exams: left, active: active === id ? (left[Math.min(at, left.length - 1)]?.id ?? null) : active });
      return () => { const now = [...get().exams]; now.splice(at, 0, exams[at]); set({ exams: now, active: id }); };
    },
    setHealth: (health) => { set({ health, healthKept: false }); store.set(KEY, null); },
    keepHealth: (on) => set({ healthKept: store.set(KEY, on ? get().health : null) && on }),
    reload: () => { const h = loadHealth(); set({ exams: [], active: null, problems: [], health: h, healthKept: !!h }); },
  };
});
export const demoHealth = (): HealthData => sampleHealth();
