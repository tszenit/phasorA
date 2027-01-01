import { Monitor } from "lucide-react";
import { useKept } from "../../services/kept";
import { useI18n } from "../../i18n";
import { isThreaded, useStore } from "../../store";
import { useChat } from "../../store/chat";
import type { Panel as PanelId } from "../../store/types";
import { cx, Equation, Segmented } from "../ui";
import { BioViewport } from "./BioViewport";
import { CaseBench } from "./CaseBench";
import { CodePanel } from "./CodePanel";
import { CopilotPanel } from "./CopilotPanel";
import { MriViewport } from "./MriViewport";
import { NeuroViewport } from "./NeuroViewport";
import { ParametersPanel } from "./ParametersPanel";
import { SignalsPanel } from "./SignalsPanel";

const MODEL = {
  mri: String.raw`\hat{x}=\arg\min_x\;\tfrac12\lVert M\mathcal F x-y\rVert_2^2+\lambda\,\mathrm{TV}(x)`,
  neuro: String.raw`\hat{\mathbf x}(t)=A\,\mathrm{diag}(\mathbf m)\,W\,(h*\mathbf x)(t),\qquad \hat y=\arg\max_c\,\mathbf w_c^{\top}\log\mathbf P+b_c`,
  heart: String.raw`\nabla\!\cdot\boldsymbol\sigma=0,\quad \boldsymbol\sigma=J^{-1}\tfrac{\partial W}{\partial F}F^{\top}\;\Big|\;\min_\theta\,\lVert u_\theta-u\rVert^2+\lambda\lVert\mathcal N[u_\theta]\rVert^2`,
  lung: String.raw`P_{aw}=E_{cw}V+E_\mathrm{spec}\tfrac{V}{V_0}\Big[1+\big(\tfrac{V}{2.2V_0}\big)^4\Big]+R\,\dot V+P_0`,
};

export function StatusBar() {
  const { t, num } = useI18n();
  const d = useStore((s) => s.discipline);
  const run = useStore((s) => s.run[s.discipline]);
  const fem = useStore((s) => s.results.bio?.fem);
  const info = useStore((s) => s.results.mri?.info);
  const organ = useStore((s) => s.params.bio.organ);
  const dot = { idle: "bg-muted", running: "bg-secondary animate-pulse", preview: "bg-amber", ready: "bg-ok", error: "bg-amber" }[run.status];
  const note = d === "mri" ? t.mri.simulated : d === "neuro" ? t.neuro.simulated : t.bio.simulated;
  return (
    <footer className="flex min-h-9 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-1.5 text-2xs text-secondary">
      <span className="min-w-0 max-sm:w-full">{run.status === "error" ? `${t.status.errorHelp} ${run.error ?? ""}` : run.status === "preview" ? t.status.previewHint : note}</span>
      <span className="num ml-auto flex items-center gap-4 text-secondary max-sm:ml-0">
        {d === "mri" && info && <span>σ {num(info.sigma, 3)}</span>}
        {d === "bio" && fem && <span className="max-2xl:hidden">{organ === "heart" ? `${t.bio.newton} ${fem.newtonIterations}` : `${t.bio.compliance}`}</span>}
        {run.ms > 0 && <span>{num(run.ms)} ms</span>}
      </span>
      <span className="flex items-center gap-1.5 font-medium text-primary" role="status"><span className={cx("size-1.5 rounded-full", dot)} />{t.status[run.status]}</span>
    </footer>
  );
}

/** Honest runtime facts: where the computation ran and on what. */
export function RuntimeInfo({ className }: { className?: string }) {
  const { t, num } = useI18n();
  const ms = useStore((s) => s.run[s.discipline].ms);
  return (
    <span className={cx("num text-2xs whitespace-nowrap text-secondary", className)}>
      {isThreaded() ? t.status.worker : t.status.main} · {t.status.cores(navigator.hardwareConcurrency || 1)}{ms > 0 && ` · ${num(ms)} ms`}
    </span>
  );
}

function Viewport({ className }: { className?: string }) {
  const { t } = useI18n();
  const d = useStore((s) => s.discipline);
  const level = useStore((s) => s.level);
  const mode = useStore((s) => s.viewMode);
  const setMode = useStore((s) => s.setViewMode);
  const errorMap = useStore((s) => s.errorMap);
  const setErrorMap = useStore((s) => s.setErrorMap);
  const anatomy = useStore((s) => s.params.mri.anatomy);
  const organ = useStore((s) => s.params.bio.organ);
  const title = d === "mri" ? t.mri.title[anatomy] : d === "neuro" ? t.neuro.title : organ === "heart" ? t.bio.titleHeart : t.bio.titleLung;
  const modes = t[d].modes;
  return (
    <section className={cx("panel flex min-h-0 min-w-0 flex-col overflow-hidden", className)} aria-label={t.panels.viewport}>
      <header className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-1">
        <Monitor size={14} className="text-secondary" aria-hidden="true" />
        <h1 className="panel-title min-w-0 flex-1 truncate max-sm:basis-3/4">{title}</h1>
        {level > 1 && d === "mri" && (
          <button type="button" aria-pressed={errorMap} onClick={() => setErrorMap(!errorMap)} title={t.mri.errorScale}
            className={cx("h-7 rounded-md border px-2 text-xs font-medium transition-colors max-lg:h-9", errorMap ? "border-amber/60 bg-amber-dim text-primary" : "text-secondary hover:text-primary")}>
            {t.mri.errorMap}
          </button>
        )}
        {level > 1 && <Segmented dense label={t.panels.viewport} value={mode} onChange={setMode} options={(["primary", "secondary"] as const).map((v) => ({ value: v, label: modes[v] }))} />}
      </header>
      {level > 2 && <Equation tex={d === "bio" ? MODEL[organ] : MODEL[d]} className="shrink-0 rounded-none border-b text-xs" />}
      <div className="min-h-0 flex-1">{d === "mri" ? <MriViewport /> : d === "neuro" ? <NeuroViewport /> : <BioViewport />}</div>
      <StatusBar />
    </section>
  );
}

/** Clinicians start from a case; everyone else, and any shared setting, from the whole Lab. */
export function useCases(): [boolean, (on: boolean) => void] {
  const clinician = useChat((s) => s.profile === "clinician");
  const [on, set] = useKept("lab.cases", true);
  return [clinician && on, set];
}

export function LabView() {
  const [cases] = useCases();
  return cases ? <CaseBench /> : <Bench />;
}

function Bench() {
  const { t } = useI18n();
  const [panel, setPanel] = useKept<PanelId>("lab.panel", "copilot");
  const only = (id: PanelId) => (panel === id ? "" : "max-lg:hidden");
  return (
    <div className="grid gap-2 p-2 max-lg:pb-24 lg:h-full lg:min-h-[620px] lg:grid-cols-[clamp(268px,21vw,340px)_minmax(0,1fr)_clamp(280px,22vw,360px)] lg:grid-rows-[minmax(0,1fr)]">
      <Viewport className="lg:col-start-2 lg:row-start-1" />
      <Segmented fill label={t.panels.parameters} value={panel} onChange={setPanel} className="lg:hidden"
        options={([["copilot", "copilotShort"], ["parameters", "parameters"], ["signals", "signals"], ["code", "code"]] as const).map(([v, k]) => ({ value: v, label: t.panels[k] }))} />
      <div className="contents lg:col-start-1 lg:row-start-1 lg:grid lg:min-h-0 lg:grid-rows-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-2">
        <CodePanel className={only("code")} />
        <ParametersPanel className={only("parameters")} />
      </div>
      <div className="contents lg:col-start-3 lg:row-start-1 lg:grid lg:min-h-0 lg:grid-rows-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-2">
        <CopilotPanel className={only("copilot")} />
        <SignalsPanel className={only("signals")} />
      </div>
    </div>
  );
}
