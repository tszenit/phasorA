import { ArrowDown, ArrowRight, ArrowUp, Check, Download, FlaskConical, Play, Trash2, X } from "lucide-react";
import { useEffect } from "react";
import bench from "../../data/bench.json";
import { BIO_RANGE, DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, mriRange, NEURO_RANGE, normalizeBio, normalizeMri, normalizeNeuro, ORGAN_PATCH, type Range } from "../../data/parameters";
import { useI18n } from "../../i18n";
import { jobFor, judge, METRIC_UNIT, metricsFor, readAll } from "../../services/chat/tools";
import type { Expectation, MetricId, Setting } from "../../services/chat/types";
import { DEMO } from "../../services/demo";
import { download } from "../../services/download";
import { runJob } from "../../services/jobs";
import { useKept } from "../../services/kept";
import { readNotebook, toCsv, writeNotebook, type Entry } from "../../services/notebook";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { fieldOf, paramName } from "../chat/describe";
import { Plot } from "../charts/Plot";
import { Button, cx } from "../ui";
import { AskBar } from "./AskBar";

type System = "mri" | "neuro" | "heart" | "lung";
const mri = (patch: object): Setting => ({ discipline: "mri", method: "cs", params: normalizeMri({ ...DEFAULT_MRI, ...patch }) });
const SYSTEMS: Record<System, { base: Setting; params: { key: string; range: Range; with?: object }[]; metric: MetricId }> = {
  mri: {
    base: mri({ r: 3 }), metric: "psnr",
    params: [{ key: "r", range: { ...mriRange("r", "se"), max: 8 } }, { key: "averages", range: { ...mriRange("averages", "se"), max: 8 } }, { key: "b0", range: { ...mriRange("b0", "se"), min: 0.25 } }, { key: "lambda", range: { ...mriRange("lambda", "se"), min: 0.0005 } }, { key: "motionAmp", range: { ...mriRange("motionAmp", "se"), max: 10 }, with: { motion: "rigid" } }],
  },
  neuro: { base: { discipline: "neuro", method: "cs", params: { ...DEFAULT_NEURO, ica: false } }, metric: "snr", params: [{ key: "eog", range: NEURO_RANGE.eog }, { key: "emg", range: NEURO_RANGE.emg }, { key: "highCut", range: NEURO_RANGE.highCut }, { key: "erd", range: NEURO_RANGE.erd }] },
  heart: { base: { discipline: "bio", method: "cs", params: { ...DEFAULT_BIO, ...ORGAN_PATCH.heart, organ: "heart" } }, metric: "ef", params: [{ key: "contractility", range: BIO_RANGE.contractility }, { key: "preload", range: BIO_RANGE.preload }, { key: "modulus", range: { ...BIO_RANGE.modulus, min: 15 } }] },
  lung: { base: { discipline: "bio", method: "cs", params: { ...DEFAULT_BIO, ...ORGAN_PATCH.lung, organ: "lung", aeration: 0.6 } }, metric: "driving", params: [{ key: "peep", range: BIO_RANGE.peep }, { key: "vt", range: BIO_RANGE.vt }, { key: "rr", range: BIO_RANGE.rr }, { key: "aeration", range: BIO_RANGE.aeration }] },
};
const POINTS = 7;
/** The latest experiment. It runs on while the person looks at something else. */
const turn = { current: 0 };

/** Evenly spaced values of a range, in log space when the control is logarithmic, snapped to its step. */
export function samples(r: Range, n = POINTS): number[] {
  const list = Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1);
    const v = r.log ? r.min * (r.max / r.min) ** f : r.min + (r.max - r.min) * f;
    return Number((r.log ? v : Math.round(v / r.step) * r.step).toPrecision(4));
  });
  return [...new Set(list)];
}
const apply = (s: Setting, patch: object): Setting => (s.discipline === "mri" ? { ...s, params: normalizeMri({ ...s.params, ...patch }) } : s.discipline === "neuro" ? { ...s, params: normalizeNeuro({ ...s.params, ...patch }) } : { ...s, params: normalizeBio({ ...s.params, ...patch }) });

const select = "h-11 max-w-full rounded-lg border border-strong bg-input px-2.5 pr-8 text-[1.0625rem] font-medium text-primary hover:border-teal";

export default function ResearcherHome() {
  const { t, num, lang } = useI18n();
  const x = t.spaces.researcher;
  const name = useAccount((s) => s.account?.name ?? "");
  const go = useAccount((s) => s.go);
  const loadScenario = useStore((s) => s.loadScenario);
  const notify = useStore((s) => s.notify);
  const [system, setSystem] = useKept<System>("bench.system", "mri");
  const sys = SYSTEMS[system];
  const [key, setKey] = useKept("bench.param", sys.params[0].key);
  const [metric, setMetric] = useKept<MetricId>("bench.metric", sys.metric);
  const [expect, setExpect] = useKept<Expectation | null>("bench.expect", null);
  const [points, setPoints] = useKept<{ x: number; y: number }[]>("bench.points", []);
  const [state, setState] = useKept<"idle" | "running" | "done">("bench.state", "idle");
  const [notes, setNotes] = useKept<Entry[]>("bench.notes", readNotebook);
  const param = sys.params.find((p) => p.key === key) ?? sys.params[0];
  const base = param.with ? apply(sys.base, param.with) : sys.base;
  const reset = () => { turn.current++; setPoints([]); setState("idle"); setExpect(null); };
  const change = (s: System) => { setSystem(s); setKey(SYSTEMS[s].params[0].key); setMetric(SYSTEMS[s].metric); reset(); };

  const run = async (guess: Expectation) => {
    const me = ++turn.current;
    setExpect(guess);
    setState("running");
    setPoints([]);
    const out: { x: number; y: number }[] = [];
    try {
      for (const v of samples(param.range)) {
        const s = apply(base, { [param.key]: v });
        const y = readAll(await runJob(jobFor(s)), s)[metric];
        if (turn.current !== me) return;
        out.push({ x: v, y });
        setPoints([...out]);
      }
    } catch {
      if (turn.current === me) { setState("idle"); notify(t.chat.toolFailed); }
      return;
    }
    const first = out[0].y;
    const last = out[out.length - 1].y;
    setState("done");
    const entry: Entry = { id: `${Date.now()}`, at: Date.now(), experiment: `${t.chat.fields[fieldOf(base)]}: ${paramName(base, param.key, t)} ${num(out[0].x, param.range.digits)} → ${num(out[out.length - 1].x, param.range.digits)}`, metric, expect: guess, first, last, held: judge(first, last, guess) };
    setNotes((n) => { const next = [entry, ...n]; writeNotebook(next); return next; });
  };
  useEffect(() => { if (DEMO && state === "idle" && !notes.length) void run("decrease"); }, []);

  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const pad = Math.max((hi - lo) * 0.15, Math.abs(hi) * 0.02, 1e-3);
  const edge = (param.range.max - param.range.min) * 0.03;
  const unit = METRIC_UNIT[metric];
  const held = state === "done" && expect ? judge(ys[0], ys[ys.length - 1], expect) : null;
  const label = (e: Expectation) => (e === "increase" ? x.up : e === "decrease" ? x.down : x.same);
  const rows = (["random", "fixed", "statistical"] as const).map((id, i) => ({ id, name: x.benchRows[i], v: bench.results[id].repaired }));
  return (
    <div className="mx-auto max-w-[1400px] space-y-10 px-4 py-6 sm:px-8 sm:py-8">
      <div><h1 className="title-lg">{x.hello(name)}</h1><p className="mt-1.5 text-base text-secondary">{x.body}</p></div>
      <section aria-label={x.hello("")} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-10">
        <div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 text-[1.0625rem]">
            <label htmlFor="r-system" className="text-secondary">{x.system}</label>
            <select id="r-system" className={select} value={system} onChange={(e) => change(e.target.value as System)}>{(Object.keys(SYSTEMS) as System[]).map((s) => <option key={s} value={s}>{t.chat.fields[s]}</option>)}</select>
            <label htmlFor="r-param" className="text-secondary">{x.parameter}</label>
            <select id="r-param" className={select} value={key} onChange={(e) => { setKey(e.target.value); reset(); }}>{sys.params.map((p) => <option key={p.key} value={p.key}>{String((base.discipline === "mri" ? t.mri : base.discipline === "neuro" ? t.neuro : t.bio)[p.key as never] ?? paramName(base, p.key, t))}</option>)}</select>
            <label htmlFor="r-metric" className="text-secondary">{x.metric}</label>
            <select id="r-metric" className={select} value={metric} onChange={(e) => { setMetric(e.target.value as MetricId); reset(); }}>{metricsFor(base).map((m) => <option key={m} value={m}>{t.chat.metrics[m]}</option>)}</select>
            <span className="text-secondary">{x.predict}</span>
            <div role="group" aria-label={x.predict} className="grid grid-cols-3 gap-2">
              {([["increase", ArrowUp], ["decrease", ArrowDown], ["no_change", ArrowRight]] as const).map(([e, Icon]) => (
                <button key={e} type="button" aria-pressed={expect === e} disabled={state === "running"} onClick={() => void run(e)} className={cx("flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center text-sm leading-tight font-medium disabled:opacity-60", expect === e ? "border-teal bg-teal-dim" : "border-strong bg-panel hover:border-teal")}><Icon size={18} className="text-teal" aria-hidden="true" />{label(e)}</button>
              ))}
            </div>
          </div>
          <p role="status" className="mt-5 flex min-h-12 items-center gap-2.5 text-lg font-semibold">
            {state === "running" ? <><Play size={18} className="chat-pulse text-teal" aria-hidden="true" />{x.running}</> : held === null ? null : held ? <><Check size={20} className="text-ok" aria-hidden="true" />{x.held}</> : <><X size={20} className="text-warn" aria-hidden="true" />{x.failed}</>}
          </p>
          <p className="max-w-[52ch] text-sm leading-relaxed text-secondary">{x.end}. {x.hint}</p>
          <Button className="mt-4" onClick={() => go("lab", () => loadScenario({ id: `${system}-${key}`, discipline: base.discipline, patch: base.params, method: "cs" }))}><FlaskConical size={15} aria-hidden="true" />{x.lab}</Button>
        </div>
        <div className="panel h-[340px] p-3 sm:h-[400px]">
          {points.length > 1
            ? <Plot className="h-full" legend={false} alt={`${paramName(base, param.key, t)}, ${t.chat.metrics[metric]}: ${points.map((p) => `${num(p.x, 3)} → ${num(p.y, unit.digits)}`).join("; ")}`} x={[Math.max(0, param.range.min - edge), param.range.max + edge]} y={[lo - pad, hi + pad]} xDigits={param.range.digits} xLabel={`${paramName(base, param.key, t)}${param.range.unit ? `, ${param.range.unit}` : ""}`} yLabel={`${t.chat.metrics[metric]}${unit.unit ? `, ${unit.unit}` : ""}`} series={[{ label: t.chat.metrics[metric], points, color: "var(--accent-teal)", width: 2, digits: unit.digits }, { label: t.chat.metrics[metric], points, color: "var(--accent-teal)", dots: true, hover: false }]} />
            : <div className="grid h-full place-items-center px-6 text-center text-base text-secondary"><p className="max-w-[34ch]">{state === "running" ? x.running : x.body}</p></div>}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="notebook">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="notebook" className="title-md">{x.notebook}</h2>
            {notes.length > 0 && <div className="flex gap-1.5"><Button onClick={async () => { const ok = await download("phasora-notebook.csv", toCsv(notes), "text/csv"); notify(ok ? t.toast.exported(ok) : t.toast.exportBlocked); }}><Download size={14} aria-hidden="true" />{x.csv}</Button><Button variant="ghost" onClick={() => { const old = notes; setNotes([]); writeNotebook([]); notify(x.cleared, undefined, { label: t.spaces.undo, run: () => { setNotes(old); writeNotebook(old); } }); }}><Trash2 size={14} aria-hidden="true" />{x.clear}</Button></div>}</div>
          {notes.length ? (
            <div className="mt-2 max-h-[340px] overflow-auto"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-canvas text-secondary"><tr>{x.cols.slice(0, 3).map((c) => <th key={c} scope="col" className="border-b py-2 pr-3 font-normal">{c}</th>)}</tr></thead>
              <tbody>{notes.map((n) => <tr key={n.id} className="border-b align-top"><td className="py-2.5 pr-3">{n.experiment}<span className="block text-xs text-secondary">{t.chat.metrics[n.metric] ?? n.metric} · {new Date(n.at).toLocaleString(lang, { dateStyle: "short", timeStyle: "short" })}</span></td><td className="py-2.5 pr-3">{label(n.expect)}</td><td className="py-2.5"><span className="num text-xs whitespace-nowrap">{num(n.first, METRIC_UNIT[n.metric]?.digits ?? 2)} → {num(n.last, METRIC_UNIT[n.metric]?.digits ?? 2)}</span><span className={cx("mt-0.5 flex items-center gap-1 text-xs", n.held ? "text-ok" : "text-warn")}>{n.held ? <Check size={13} aria-hidden="true" /> : <X size={13} aria-hidden="true" />}{n.held ? x.held : x.failed}</span></td></tr>)}</tbody></table></div>
          ) : <p className="mt-2 text-base text-secondary">{x.empty}</p>}
        </section>
        <section aria-labelledby="bench">
          <h2 id="bench" className="title-md">{x.bench}</h2><p className="mt-1 text-sm text-secondary">{x.benchBody}</p>
          <dl className="mt-4 space-y-3">{rows.map((r) => <div key={r.id}><div className="flex justify-between gap-3 text-sm"><dt>{r.name}</dt><dd className="num">{num(r.v * 100)} %</dd></div><div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-hairline"><div className="h-full rounded-full bg-teal" style={{ width: `${r.v * 100}%` }} /></div></div>)}</dl>
          <Button className="mt-4" onClick={() => go("models")}>{x.benchOpen}<ArrowRight size={14} aria-hidden="true" /></Button>
        </section>
      </div>
      <AskBar placeholder={x.ask} />
    </div>
  );
}
