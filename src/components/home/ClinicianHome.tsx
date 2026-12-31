import { ExternalLink, FlaskConical, RotateCcw } from "lucide-react";
import { useMemo } from "react";
import { APPLICATIONS } from "../../data/applications";
import { BIO_RANGE, DEFAULT_BIO, DEFAULT_MRI, FIELD_OPTIONS, mriRange, normalizeBio, normalizeMri, ORGAN_PATCH, type Range } from "../../data/parameters";
import { useI18n } from "../../i18n";
import { jobFor, METRIC_UNIT, readAll, rulesFor } from "../../services/chat/tools";
import type { MetricId, Setting } from "../../services/chat/types";
import { DEMO } from "../../services/demo";
import { useKept } from "../../services/kept";
import { useSweep } from "../../services/sandbox";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { paramName, paramValue } from "../chat/describe";
import { PvPlot } from "../lab/BioViewport";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { Assistant } from "../clinic/Assistant";
import { Calculators } from "../clinic/Calculator";
import { Button, Segmented, Slider } from "../ui";

type CaseId = "lung" | "heart" | "field";
interface Case { app: string; start: Setting; controls: { key: string; range: Range }[]; metrics: MetricId[] }

const mri = (patch: object): Setting => ({ discipline: "mri", method: "cs", params: normalizeMri({ ...DEFAULT_MRI, ...patch }) });
const bio = (patch: object): Setting => ({ discipline: "bio", method: "cs", params: normalizeBio({ ...DEFAULT_BIO, ...patch }) });
const CASES: Record<CaseId, Case> = {
  lung: { app: "ventilation", start: bio({ organ: "lung", ...ORGAN_PATCH.lung, aeration: 0.45, vt: 8, peep: 5, rr: 20 }), controls: [{ key: "vt", range: BIO_RANGE.vt }, { key: "peep", range: BIO_RANGE.peep }, { key: "rr", range: BIO_RANGE.rr }], metrics: ["driving", "plateau", "power", "strain"] },
  heart: { app: "digital-twin", start: bio({ organ: "heart", contractility: 1.2, preload: 16 }), controls: [{ key: "contractility", range: BIO_RANGE.contractility }, { key: "preload", range: BIO_RANGE.preload }], metrics: ["ef", "strokeVolume", "edp", "peakStress"] },
  field: { app: "accessible-mri", start: mri({ b0: 0.55, r: 2, averages: 1, lambda: 0.006 }), controls: [{ key: "averages", range: { ...mriRange("averages", "se"), max: 8 } }, { key: "r", range: { ...mriRange("r", "se"), max: 6 } }], metrics: ["scanTime", "cnr", "ssim"] },
};
const AERATION = [1, 0.7, 0.45] as const;

const withParam = (s: Setting, patch: object): Setting => (s.discipline === "mri" ? { ...s, params: normalizeMri({ ...s.params, ...patch }) } : s.discipline === "bio" ? { ...s, params: normalizeBio({ ...s.params, ...patch }) } : s);

export default function ClinicianHome() {
  const { t, lang, num, pick } = useI18n();
  const x = t.spaces.clinician;
  const go = useAccount((s) => s.go);
  const loadScenario = useStore((s) => s.loadScenario);
  const [id, setId] = useKept<CaseId>("clinician.case", "lung");
  const [settings, setSettings] = useKept<Record<CaseId, Setting>>("clinician.settings", { lung: DEMO ? withParam(CASES.lung.start, { vt: 6, peep: 8, rr: 18 }) : CASES.lung.start, heart: CASES.heart.start, field: CASES.field.start });
  const [base, setBase] = useKept<Setting>("clinician.base", CASES.lung.start);
  const c = CASES[id];
  const from = id === "lung" ? base : c.start;
  const now = settings[id];
  const jobs = useMemo(() => [jobFor(from), jobFor(now)], [from, now]);
  const { parts, busy } = useSweep(jobs);
  const kindOk = (i: number) => (now.discipline === "mri" ? !!parts[i]?.images[0] : !!parts[i]?.bio && (parts[i]!.bio!.result.lung !== undefined));
  const a = kindOk(0) ? readAllSafe(parts[0]!, from) : null;
  const b = kindOk(1) ? readAllSafe(parts[1]!, now) : null;
  const rules = b ? rulesFor(now, parts[1]!, lang).slice(0, 3) : [];
  const app = APPLICATIONS.find((q) => q.id === c.app)!;
  const set = (patch: object) => setSettings((s) => ({ ...s, [id]: withParam(s[id], patch) }));
  const params = now.params as unknown as Record<string, number>;
  const first = from.params as unknown as Record<string, number>;
  const fmt = (m: MetricId, v: number) => `${num(v, METRIC_UNIT[m].digits)}${METRIC_UNIT[m].unit === "%" ? " %" : METRIC_UNIT[m].unit ? ` ${METRIC_UNIT[m].unit}` : ""}`;
  const image = (i: number, s: Setting, label: string) => {
    const p = parts[i];
    return s.discipline === "mri" && p?.images[0] && p.acquisition
      ? <figure className="relative aspect-square bg-black"><ImageCanvas data={p.images[0].image} max={displayMax(p.acquisition.reference, s.params)} alt={`${label}: ${paramValue(s, "averages", t, lang)}`} className="size-full" /><figcaption className="absolute bottom-0 left-0 p-2.5 text-sm font-medium text-white">{label}</figcaption></figure>
      : <div className="aspect-square bg-black" />;
  };
  return (
    <div className="mx-auto max-w-[1200px] space-y-10 px-4 py-6 sm:px-8 sm:py-8">
      <Assistant />
      <Calculators />
      <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div><h2 className="title-lg">{t.clinic.assistant.bench}</h2><p className="mt-1.5 max-w-[62ch] text-base text-secondary">{x.body} <strong className="font-medium text-primary">{x.notice}</strong></p></div>
        <Segmented label={t.nav.applications} value={id} onChange={setId} options={(["lung", "heart", "field"] as const).map((k) => ({ value: k, label: x.cases[k].tab }))} className="max-md:w-full" />
      </div>
      <div className="panel grid overflow-hidden lg:grid-cols-[290px_minmax(0,1fr)_300px]">
        <div className="space-y-4 border-b p-5 lg:border-r lg:border-b-0">
          <h3 className="title-md text-balance">{x.cases[id].question}</h3>
          {id === "lung" && (
            <div><p className="mb-1.5 text-sm text-secondary">{x.severity}</p>
              <Segmented fill dense label={x.severity} value={params.aeration} onChange={(v) => { set({ aeration: v }); setBase((s) => withParam(s, { aeration: v })); }} options={AERATION.map((v, i) => ({ value: v, label: x.severities[i] }))} /></div>
          )}
          {id === "field" && (
            <div><p className="mb-1.5 text-sm text-secondary">{paramName(now, "b0", t)}</p>
              <Segmented fill label={paramName(now, "b0", t)} value={params.b0} onChange={(v) => set({ b0: v })} options={FIELD_OPTIONS.filter((v) => v >= 0.5).map((v) => ({ value: v, label: `${num(v, 2)} T` }))} /></div>
          )}
          {c.controls.map(({ key, range }) => (
            <div key={key}><Slider label={String((now.discipline === "mri" ? t.mri : t.bio)[key as never] ?? paramName(now, key, t))} range={range} value={params[key]} onChange={(v) => set({ [key]: v })} />
              <p className="text-xs text-secondary">{x.start}: {paramValue(from, key, t, lang)}</p></div>
          ))}
          <Button className="w-full" onClick={() => setSettings((s) => ({ ...s, [id]: from }))} disabled={c.controls.every(({ key }) => first[key] === params[key]) && first.b0 === params.b0}><RotateCcw size={15} aria-hidden="true" />{x.reset}</Button>
        </div>
        <div className="flex min-w-0 flex-col">
          {id === "field"
            ? <div className="grid flex-1 grid-cols-2 content-center gap-px bg-black">{image(0, from, x.start)}{image(1, now, x.now)}</div>
            : <div className="h-[320px] p-3 lg:h-auto lg:min-h-[320px] lg:flex-1">{kindOk(1) && parts[1]!.bio && <PvPlot result={parts[1]!.bio.result} organ={id === "lung" ? "lung" : "heart"} ghost={kindOk(0) ? parts[0]!.bio?.result : undefined} />}</div>}
          <table className="w-full border-t text-left text-[0.9375rem]">
            <thead><tr className="text-sm text-secondary"><th scope="col" className="px-4 py-2 font-normal"><span className="sr-only">{t.nav.applications}</span></th><th scope="col" className="px-2 py-2 text-right font-normal">{x.start}</th><th scope="col" className="px-4 py-2 text-right font-normal">{x.now}</th></tr></thead>
            <tbody aria-busy={busy}>
              {c.metrics.map((m) => {
                const moved = a && b && Math.abs(b[m] - a[m]) > 0.02 * Math.abs(a[m]);
                return <tr key={m} className="border-t"><th scope="row" className="px-4 py-2.5 font-normal">{t.chat.metrics[m]}</th><td className="num px-2 py-2.5 text-right text-sm whitespace-nowrap text-secondary">{a ? fmt(m, a[m]) : "…"}</td><td className="num px-4 py-2.5 text-right text-sm font-medium whitespace-nowrap">{b ? <span className={moved ? "rounded bg-teal-dim px-1.5 py-1 text-teal" : ""}>{moved ? (b[m] > a![m] ? "↑ " : "↓ ") : ""}{fmt(m, b[m])}</span> : "…"}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <div className="space-y-5 border-t p-5 lg:border-t-0 lg:border-l">
          <section aria-live="polite"><h4 className="text-sm font-semibold">{x.reading}</h4>
            {rules.length ? <ul className="mt-2 space-y-3">{rules.map((r) => <li key={r.id}><p className="text-[0.9375rem] leading-snug font-medium">{r.title}</p><p className="mt-0.5 text-sm leading-relaxed text-secondary">{r.body}</p></li>)}</ul> : <p className="mt-2 text-sm text-secondary">{x.none}</p>}</section>
          <section><h4 className="text-sm font-semibold">{x.evidence}</h4><ul className="mt-1">{app.evidence.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noreferrer noopener" className="flex min-h-9 items-center gap-1.5 text-sm text-secondary underline underline-offset-4 hover:text-primary">{e.label}<ExternalLink size={12} className="shrink-0" aria-hidden="true" /></a></li>)}</ul></section>
          <section><h4 className="text-sm font-semibold">{x.limits}</h4><p className="mt-1 text-sm leading-relaxed text-secondary">{pick(app.limits)}</p></section>
          <Button className="w-full" onClick={() => go("lab", () => loadScenario({ id: app.id, discipline: now.discipline, patch: now.params, method: "cs" }))}><FlaskConical size={15} aria-hidden="true" />{x.lab}</Button>
        </div>
      </div>
      </section>
    </div>
  );
}

function readAllSafe(parts: Parameters<typeof readAll>[0], s: Setting): Record<string, number> | null {
  try { return readAll(parts, s); } catch { return null; }
}
