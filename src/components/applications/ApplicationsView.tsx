import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo } from "react";
import { APPLICATIONS, type Application } from "../../data/applications";
import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, normalizeBio, normalizeMri, normalizeNeuro } from "../../data/parameters";
import type { BenchJob, Job as AnyJob } from "../../engines/execute";
import type { BioParams } from "../../engines/biomech/types";
import type { MriParams } from "../../engines/mri/types";
import type { NeuroParams } from "../../engines/neuro/types";
import { useI18n } from "../../i18n";
import { useSweep, type Parts } from "../../services/sandbox";
import { useStore } from "../../store";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { MeshView, PvPlot } from "../lab/BioViewport";
import { PsdPlot } from "../lab/NeuroViewport";
import { Button } from "../ui";

type Job = Exclude<AnyJob, BenchJob>;
const jobOf = (a: Application): Job =>
  a.discipline === "mri" ? { kind: "mri", params: normalizeMri({ ...DEFAULT_MRI, ...(a.scenario.patch as Partial<MriParams>) }), methods: [a.scenario.method ?? "zf"], fast: true }
    : a.discipline === "neuro" ? { kind: "neuro", params: normalizeNeuro({ ...DEFAULT_NEURO, ...(a.scenario.patch as Partial<NeuroParams>) }) }
      : { kind: "bio", params: normalizeBio({ ...DEFAULT_BIO, ...(a.scenario.patch as Partial<BioParams>) }), inverse: false, fast: true };

function useSummary(job: Job): string {
  const { t, num } = useI18n();
  if (job.kind === "mri") {
    const p = job.params;
    return [`${num(p.b0, 2)} T`, `R ${num(p.r)}`, t.mri.trajectories[p.trajectory], `${p.averages}×`, p.motion === "none" ? null : `${t.mri.motions[p.motion]} ${num(p.motionAmp)} mm`].filter(Boolean).join(" · ");
  }
  if (job.kind === "neuro") {
    const p = job.params;
    return [`${num(p.lowCut)}–${num(p.highCut)} Hz`, `Notch ${p.notch} Hz`, `EOG ${num(p.eog)} µV`, `EMG ${num(p.emg)} µV`, `ICA ${p.ica ? "on" : "off"}`].join(" · ");
  }
  const p = job.params;
  return p.organ === "lung" ? [`${num(p.vt)} mL/kg`, `PEEP ${num(p.peep)}`, `${num(p.rr)}/min`, `${t.bio.aeration} ${num(p.aeration * 100)} %`].join(" · ") : [`E ${num(p.modulus)} kPa`, `${num(p.load, 1)} kPa`, `λ 10^${num(p.logLambda, 1)}`].join(" · ");
}

/** Every figure on this page is the scenario itself, solved when the page opens. */
function Figure({ parts, job }: { parts: Parts | undefined; job: Job }) {
  const { t } = useI18n();
  if (!parts) return <p className="grid h-full place-items-center text-xs text-secondary">{t.experiments.measuring}…</p>;
  if (job.kind === "mri") {
    const a = parts.acquisition;
    const im = parts.images[0];
    return a && im ? <ImageCanvas data={im.image} max={displayMax(a.reference, job.params)} alt={t.mri.recon} className="mx-auto h-full" /> : null;
  }
  if (job.kind === "neuro") return parts.neuro ? <div className="h-full p-3"><PsdPlot result={parts.neuro.result} /></div> : null;
  return parts.bio ? <div className="h-full p-3">{job.params.organ === "lung" ? <PvPlot result={parts.bio.result} organ="lung" /> : <MeshView fem={parts.bio.result.fem} />}</div> : null;
}

function Entry({ a, job, parts }: { a: Application; job: Job; parts: Parts | undefined }) {
  const { t, pick } = useI18n();
  const load = useStore((s) => s.loadScenario);
  const level = useStore((s) => s.level);
  const summary = useSummary(job);
  return (
    <article className="grid gap-x-10 gap-y-5 border-t py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" id={a.id}>
      <div className="min-w-0 lg:order-2">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">{pick(a.title)}</h2>
        <dl className="mt-3 max-w-[68ch] space-y-3 text-[0.9375rem] leading-relaxed">
          {([["problem", a.problem], ["approach", a.approach], ["limits", a.limits]] as const).map(([k, v]) => (
            <div key={k}><dt className="text-sm font-semibold">{t.apps[k]}</dt><dd className="mt-0.5 text-[#C3C9D2]">{pick(v)}</dd></div>
          ))}
          <div>
            <dt className="text-sm font-semibold">{t.apps.evidence}</dt>
            <dd className="mt-1 flex flex-col items-start gap-1">
              {a.evidence.map((e) => <a key={e.url} href={e.url} target="_blank" rel="noreferrer" className="inline-flex items-baseline gap-1 text-sm text-secondary underline decoration-strong underline-offset-4 hover:text-primary">{e.label}<ArrowUpRight size={12} aria-hidden="true" /></a>)}
            </dd>
          </div>
        </dl>
      </div>
      <figure className="m-0 min-w-0 self-start">
        <div className="panel h-72 overflow-hidden bg-black"><div className={job.kind === "mri" ? "h-full bg-black" : "h-full bg-panel"}><Figure parts={parts} job={job} /></div></div>
        <figcaption className="num mt-2 text-2xs leading-relaxed text-secondary">{summary}</figcaption>
        <Button className="mt-3 max-sm:w-full" onClick={() => load({ id: `app:${a.id}`, discipline: a.discipline, patch: a.scenario.patch, method: a.scenario.method, viewMode: level > 1 ? a.scenario.viewMode : "primary" })}>{t.apps.load}<ArrowRight size={14} /></Button>
      </figure>
    </article>
  );
}

export function ApplicationsView() {
  const { t } = useI18n();
  const discipline = useStore((s) => s.discipline);
  // The active discipline comes first; the rest keep their order
  const list = useMemo(() => [...APPLICATIONS].sort((a, b) => Number(b.discipline === discipline) - Number(a.discipline === discipline)), [discipline]);
  const fixed = useMemo(() => APPLICATIONS.map(jobOf), []);
  const { parts } = useSweep(fixed);
  useEffect(() => { const id = useStore.getState().focus; if (id) document.getElementById(id)?.scrollIntoView(); }, []);
  return (
    <div className="mx-auto max-w-[1240px] p-4 max-lg:pb-28 lg:p-6">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">{t.apps.title}</h1>
      <p className="mt-1.5 mb-6 text-[0.9375rem] text-secondary">{t.apps.intro}</p>
      {list.map((a) => { const i = APPLICATIONS.indexOf(a); return <Entry key={a.id} a={a} job={fixed[i]} parts={parts[i]} />; })}
    </div>
  );
}
