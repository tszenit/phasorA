import { ArrowRight, Check, Play, Square, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CHANGEABLE, DIAGNOSES, FAULTS, summarise, type Answer, type BenchCase, type Changeable, type Changes, type Descriptors, type Diagnosis, type Summary, type Verdict } from "../../engines/mri/bench";
import { BASELINES, type Fitted } from "../../engines/mri/benchBaselines";
import { parseAnswer, questionFor, UNREADABLE } from "../../engines/mri/benchText";
import type { MriParams } from "../../engines/mri/types";
import { useI18n } from "../../i18n";
import { runJob } from "../../services/jobs";
import { useChat } from "../../store/chat";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { Button, cx } from "../ui";

interface Data { version: string; seed: number; fitted: Fitted; results: Record<string, Summary>; cases: BenchCase[] }
interface Run { cases: BenchCase[]; answers: Answer[]; verdicts: Verdict[] }
const EMPTY: Run = { cases: [], answers: [], verdicts: [] };

const field = "h-10 min-w-0 rounded-md border bg-input px-3 text-sm focus:border-strong max-lg:text-base";
const judge = async (c: BenchCase, answer: Answer): Promise<Verdict> => (await runJob({ kind: "bench", case: c, answer })).verdict!.verdict;

function useScan(params: MriParams | null) {
  const key = params && JSON.stringify(params);
  const [out, setOut] = useState<{ image: Float32Array; reference: Float32Array } | null>(null);
  useEffect(() => {
    let live = true;
    setOut(null);
    if (key) runJob({ kind: "mri", params: JSON.parse(key) as MriParams, methods: ["cs"], fast: false }).then((p) => live && p.images[0] && p.acquisition && setOut({ image: p.images[0].image, reference: p.acquisition.reference }), () => undefined);
    return () => { live = false; };
  }, [key]);
  return out;
}

function Shot({ label, data, params }: { label: string; data: Float32Array | null; params: MriParams }) {
  const max = useMemo(() => (data ? displayMax(data, params) : 1), [data, params]);
  return (
    <figure className="m-0 min-w-0 bg-panel">
      <figcaption className="truncate border-b px-3 py-2 text-xs font-medium">{label}</figcaption>
      <div className="aspect-square bg-black">{data && <ImageCanvas data={data} max={max} alt={label} className="size-full" />}</div>
    </figure>
  );
}

const Section = ({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx("panel min-w-0 overflow-hidden", className)}>
    <header className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b px-4 py-2"><h2 className="text-sm font-semibold">{title}</h2>{aside}</header>
    {children}
  </section>
);

function Playable({ data, onDone }: { data: Data; onDone: (c: BenchCase, a: Answer, v: Verdict) => void }) {
  const { t, num } = useI18n();
  const b = t.bench;
  const [index, setIndex] = useState(0);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | "">("");
  const [edits, setEdits] = useState<{ key: Changeable | ""; value: string }[]>([{ key: "", value: "" }, { key: "", value: "" }]);
  const [state, setState] = useState<"open" | "busy" | Verdict>("open");
  const c = data.cases[index];
  const p = c.params;
  const verdict = typeof state === "object" ? state : null;
  const changes = useMemo(() => Object.fromEntries(edits.filter((e) => e.key && e.value.trim() !== "").map((e) => [e.key, e.key === "trajectory" || e.key === "correction" ? e.value : Number(e.value.replace(",", "."))])) as Changes, [edits]);
  const before = useScan(p);
  const accepted = verdict?.rejected === "none";
  const after = useScan(accepted && Object.keys(changes).length ? { ...p, ...changes } : null);
  const truth = useScan(verdict ? c.repaired : null);
  const usual = data.fitted.typical[c.family];
  const options: Partial<Record<Changeable, Record<string, string>>> = { trajectory: t.mri.trajectories, correction: t.mri.corrections };
  const incomplete = !diagnosis || edits.some((e) => e.key && (e.value.trim() === "" || (!(e.key in options) && !Number.isFinite(Number(e.value.replace(",", "."))))));

  const next = () => { setIndex((index + 1) % data.cases.length); setDiagnosis(""); setEdits([{ key: "", value: "" }, { key: "", value: "" }]); setState("open"); };
  const check = async () => {
    if (!diagnosis) return;
    setState("busy");
    const answer: Answer = { diagnosis, confidence: 0.5, changes };
    const v = await judge(c, answer).catch(() => null);
    if (!v) return setState("open");
    setState(v);
    onDone(c, answer, v);
  };
  const show = (k: Changeable | "b0" | "slice"): ReactNode => {
    if ((c.hidden as string[]).includes(k)) return <span className="text-amber">{b.unknown}</span>;
    if (k === "trajectory") return t.mri.trajectories[p.trajectory];
    if (k === "correction") return t.mri.corrections[p.correction];
    const unit = { b0: " T", slice: " mm", tr: " ms", te: " ms", flip: "°" }[k as string] ?? "";
    return `${num(p[k], Number.isInteger(p[k]) ? 0 : k === "lambda" ? 3 : k === "b0" ? 2 : 1)}${unit}`;
  };
  const digits: Record<keyof Descriptors, number> = { contrast: 1, roughness: 1, background: 1, structure: 2, edges: 0, detail: 0 };
  const unit = (k: keyof Descriptors) => (k === "structure" ? "" : k === "detail" ? " ppm" : " %");

  return (
    <Section title={b.play} aside={<div className="flex items-center gap-3"><span className="num text-xs text-secondary">{b.case} {index + 1}/{data.cases.length}</span><Button onClick={next} disabled={state === "busy"}>{b.next}<ArrowRight size={14} aria-hidden="true" /></Button></div>}>
      <div className={cx("grid gap-px bg-hairline", verdict ? "sm:grid-cols-3" : "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <Shot label={`${b.before} · ${b.families[c.family]}`} data={before?.image ?? null} params={p} />
        {verdict ? <>
          <Shot label={b.after} data={after?.image ?? (Object.keys(changes).length && accepted ? null : before?.image ?? null)} params={accepted ? { ...p, ...changes } : p} />
          <Shot label={b.truth} data={truth?.reference ?? null} params={c.repaired} />
        </> : (
          <div className="bg-panel p-4">
            <h3 className="text-xs font-medium text-secondary">{b.record}</h3>
            <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
              {(["b0", "slice", ...CHANGEABLE] as const).map((k) => <div key={k} className="contents"><dt className="text-secondary">{b.settings[k]}</dt><dd className="num text-right text-xs leading-5">{show(k)}</dd></div>)}
              <dt className="text-secondary">{b.budget}</dt><dd className="num text-right text-xs leading-5">{num(c.budget)} s</dd>
            </dl>
          </div>
        )}
      </div>
      <div className="grid gap-px border-t bg-hairline lg:grid-cols-2">
        <div className="min-w-0 bg-panel p-4">
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-secondary"><th className="pb-1 text-left font-medium">{b.measured}</th><th className="pb-1 text-right font-medium">{b.case}</th><th className="pb-1 text-right font-medium">{b.typical}</th></tr></thead>
            <tbody>{(Object.keys(digits) as (keyof Descriptors)[]).map((k) => (
              <tr key={k} className="border-t border-hairline"><td className="py-1.5">{b.values[k]}</td>
                <td className="num py-1.5 text-right text-xs">{num(c.descriptors[k], digits[k])}{unit(k)}</td>
                <td className="num py-1.5 text-right text-xs text-secondary">{num(usual[k], digits[k])}{unit(k)}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="min-w-0 bg-panel p-4">
          {verdict ? (
            <div role="status" className="space-y-3">
              <p className="flex items-center gap-2 font-semibold">{verdict.correct ? <Check size={16} className="shrink-0 text-ok" aria-hidden="true" /> : <X size={16} className="shrink-0 text-amber" aria-hidden="true" />}
                {verdict.correct ? `${b.right}: ${b.faults[c.diagnosis]}` : c.diagnosis === "none" ? b.none : `${b.wrong}: ${b.faults[c.diagnosis]}`}</p>
              {verdict.rejected !== "none" ? <p className="text-sm text-secondary">{b.rejected[verdict.rejected]}</p>
                : verdict.harmed ? <p className="text-sm text-secondary">{b.harmed}</p>
                : c.diagnosis === "none" ? <p className="text-sm text-secondary">{Object.keys(changes).length ? b.none : b.keep}</p>
                : <div><div className="flex justify-between text-sm"><span className="text-secondary">{b.gain}</span><span className="num">{num(100 * Math.max(0, verdict.repair))} %</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-input"><div className="h-full rounded-full bg-teal" style={{ width: `${100 * Math.max(0, verdict.repair)}%` }} /></div></div>}
              {verdict.seconds > 0 && <p className="text-sm text-secondary">{b.time}: <span className="num text-primary">{num(verdict.seconds)} s</span> / {num(c.budget)} s</p>}
              <Button variant="primary" size="md" onClick={next}>{b.next}<ArrowRight size={14} aria-hidden="true" /></Button>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void check(); }}>
              <label className="block text-xs font-medium text-secondary">{b.fault}
                <select className={cx(field, "mt-1 w-full text-primary")} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value as Diagnosis)}>
                  <option value="" disabled>{b.choose}</option>
                  {DIAGNOSES.map((d) => <option key={d} value={d}>{b.faults[d]}</option>)}
                </select>
              </label>
              <fieldset className="space-y-2"><legend className="text-xs font-medium text-secondary">{b.changes}</legend>
                {edits.map((e, i) => {
                  const set = (patch: Partial<typeof e>) => setEdits(edits.map((x, k) => (k === i ? { ...x, ...patch } : x)));
                  const list = e.key ? options[e.key] : undefined;
                  return (
                    <div key={i} className="grid grid-cols-2 gap-2">
                      <select aria-label={`${b.changes} ${i + 1}`} className={field} value={e.key} onChange={(x) => set({ key: x.target.value as Changeable | "", value: "" })}>
                        <option value="">{b.noChange}</option>
                        {CHANGEABLE.filter((k) => k === e.key || edits.every((x) => x.key !== k)).map((k) => <option key={k} value={k}>{b.settings[k]}</option>)}
                      </select>
                      {list ? <select aria-label={b.value} className={field} value={e.value} onChange={(x) => set({ value: x.target.value })}><option value="" disabled>{b.choose}</option>{Object.entries(list).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                        : <input aria-label={b.value} placeholder={b.value} inputMode="decimal" disabled={!e.key} className={cx(field, "num disabled:opacity-50")} value={e.value} onChange={(x) => set({ value: x.target.value })} />}
                    </div>
                  );
                })}
              </fieldset>
              <Button type="submit" variant="primary" size="md" disabled={incomplete || state === "busy"}>{state === "busy" ? b.checking : b.check}</Button>
            </form>
          )}
        </div>
      </div>
    </Section>
  );
}

function Results({ rows, selected, onSelect }: { rows: { id: string; name: string; note: string; s: Summary }[]; selected: string; onSelect: (id: string) => void }) {
  const { t, num } = useI18n();
  const b = t.bench;
  const pct = (v: number) => `${num(100 * v)} %`;
  const current = rows.find((r) => r.id === selected) ?? rows[0];
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead><tr className="border-b text-xs text-secondary"><th className="px-4 py-2 text-left font-medium">{b.who}</th>{(["diagnosis", "repaired", "harmed", "falseAlarm", "brier"] as const).map((k) => <th key={k} title={b.colHints[k]} className="px-3 py-2 text-right font-medium">{b.cols[k]}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className={cx("border-b border-hairline transition-colors", r === current ? "bg-elevated" : "hover:bg-elevated/60")}>
              <th scope="row" className="p-0 text-left font-normal"><button type="button" aria-pressed={r === current} onClick={() => onSelect(r.id)} className="block w-full px-4 py-2.5 text-left"><span className="block font-medium">{r.name}</span>{r.note && <span className="block text-xs text-secondary">{r.note}</span>}</button></th>
              {[pct(r.s.diagnosis), pct(r.s.repaired), pct(r.s.harmed), pct(r.s.falseAlarm), r.id === "you" ? "–" : num(r.s.brier, 2)].map((v, i) => <td key={i} className="num px-3 py-2.5 text-right text-xs">{v}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <dl className="grid gap-x-6 gap-y-1 border-b px-4 py-3 text-xs text-secondary">
        {(["diagnosis", "repaired", "harmed", "falseAlarm", "brier"] as const).map((k) => <div key={k}><dt className="inline font-medium text-primary">{b.cols[k]}. </dt><dd className="inline">{b.colHints[k]}.</dd></div>)}
      </dl>
      <div className="p-4">
        <h3 className="text-sm font-semibold">{b.perFault}</h3>
        <p className="text-xs text-secondary">{b.perFaultFor}: {current.name}</p>
        <table className="mt-2 w-full text-sm">
          <thead><tr className="text-xs text-secondary"><th className="py-1 text-left font-medium">{b.fault}</th><th className="py-1 text-right font-medium">{b.found}</th><th className="py-1 text-right font-medium">{b.cols.repaired}</th></tr></thead>
          <tbody>{FAULTS.map((f) => {
            const x = current.s.perFault[f];
            return (
              <tr key={f} className="border-t border-hairline"><td className="py-1.5">{b.faults[f]}</td>
                <td className="num py-1.5 text-right text-xs">{x.n ? pct(x.diagnosis) : "–"}</td>
                <td className="py-1.5 pl-3"><span className="flex items-center justify-end gap-2"><span className="h-1 w-16 overflow-hidden rounded-full bg-input" aria-hidden="true"><span className="block h-full bg-teal" style={{ width: `${100 * x.repaired}%` }} /></span><span className="num w-11 text-right text-xs">{x.n ? pct(x.repaired) : "–"}</span></span></td></tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}

function ModelRun({ data, onRun, total }: { data: Data; onRun: (r: Run) => void; total: number }) {
  const { t } = useI18n();
  const b = t.bench;
  const { connection, connect, askOnce } = useChat();
  const [count, setCount] = useState(5);
  const [at, setAt] = useState<number | null>(null);
  const [unreadable, setUnreadable] = useState(0);
  const [failed, setFailed] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => { if (connection.mode === "checking") void connect(); return () => stop.current?.abort(); }, []);
  const ready = (connection.mode === "preview" || connection.mode === "server") && !connection.needsCode;

  const start = async () => {
    const abort = new AbortController();
    stop.current = abort;
    const run: Run = { cases: [], answers: [], verdicts: [] };
    setFailed(false);
    setUnreadable(0);
    onRun(EMPTY);
    for (let i = 0; i < count; i++) {
      setAt(i);
      const c = data.cases[i];
      try {
        const text = await askOnce(questionFor(c, data.fitted.typical[c.family]), abort.signal);
        const parsed = parseAnswer(text);
        if (!parsed) setUnreadable((n) => n + 1);
        const answer = parsed ?? UNREADABLE;
        const verdict = await judge(c, answer);
        if (abort.signal.aborted) break;
        run.cases.push(c);
        run.answers.push(answer);
        run.verdicts.push(verdict);
        onRun({ cases: [...run.cases], answers: [...run.answers], verdicts: [...run.verdicts] });
      } catch {
        if (!abort.signal.aborted) setFailed(true);
        break;
      }
    }
    setAt(null);
  };

  return (
    <Section title={b.run}>
      <div className="space-y-3 p-4">
        <p className="text-sm text-secondary">{b.runNote}</p>
        {ready ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-secondary">{b.runCount}
              <select className={cx(field, "num text-primary")} value={count} disabled={at !== null} onChange={(e) => setCount(Number(e.target.value))}>{[5, 10, 25, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            {at === null ? <Button size="md" variant="primary" onClick={() => void start()}><Play size={14} aria-hidden="true" />{b.runStart(count)}</Button>
              : <Button size="md" onClick={() => stop.current?.abort()}><Square size={12} aria-hidden="true" />{b.runStop}</Button>}
            {at !== null && <span role="status" className="num text-xs text-secondary">{at + 1} {b.progress} {count}</span>}
          </div>
        ) : <p className="text-sm">{b.runNeeds}</p>}
        {failed && <p role="alert" className="text-sm text-amber">{b.runFailed}</p>}
        {unreadable > 0 && <p className="text-xs text-secondary">{unreadable} {b.unreadable}</p>}
        {total > 0 && total < 50 && <p className="text-xs text-secondary">{b.partial}</p>}
      </div>
    </Section>
  );
}

export default function BenchView() {
  const { t } = useI18n();
  const b = t.bench;
  const [data, setData] = useState<Data | null>(null);
  const [mine, setMine] = useState<Run>(EMPTY);
  const [model, setModel] = useState<Run>(EMPTY);
  const [selected, setSelected] = useState("statistical");
  useEffect(() => { let live = true; void import("../../data/bench.json").then((m) => live && setData(m.default as unknown as Data)); return () => { live = false; }; }, []);
  if (!data) return <p role="status" className="grid h-64 place-items-center text-sm text-secondary">{b.loading}</p>;
  const session = (id: "you" | "model", r: Run) => (r.cases.length ? [{ id, name: b.rows[id], note: `n = ${r.cases.length}`, s: summarise(r.cases, r.answers, r.verdicts) }] : []);
  const rows = [...session("model", model), ...session("you", mine), ...[...BASELINES].reverse().map((id) => ({ id: id as string, name: b.rows[id], note: b.rowNote[id], s: data.results[id] }))];
  return (
    <div>
      <h2 className="max-w-[40ch] text-xl font-semibold tracking-[-0.01em]">{b.title}</h2>
      <p className="mt-1.5 max-w-[75ch] text-[0.9375rem] leading-relaxed text-secondary">{b.intro}</p>
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Playable data={data} onDone={(c, a, v) => setMine((r) => ({ cases: [...r.cases, c], answers: [...r.answers, a], verdicts: [...r.verdicts, v] }))} />
        <div className="grid min-w-0 gap-4">
          <Section title={b.results} aside={<span className="num text-xs text-secondary">v{data.version}</span>}>
            {!model.cases.length && <p className="border-b px-4 py-3 text-sm text-secondary">{b.noModel}</p>}
            <Results rows={rows} selected={selected} onSelect={setSelected} />
          </Section>
          <ModelRun data={data} onRun={setModel} total={model.cases.length} />
          <Section title={b.limits}><ul className="list-disc space-y-1.5 py-4 pr-4 pl-9 text-sm text-secondary marker:text-muted">{b.limitList.map((x) => <li key={x}>{x}</li>)}</ul></Section>
        </div>
      </div>
    </div>
  );
}
