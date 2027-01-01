import { MemoriesCard, MemoryCard } from "./Memory";
import { ArrowRight, Check, Copy, Download, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CALCULATORS } from "../../data/calculators";
import { DEMOS, GUIDES } from "../../data/guides";
import { CHANNELS } from "../../engines/neuro/types";
import { useI18n } from "../../i18n";
import { entry } from "../../services/chat/library";
import { jobFor, METRIC_UNIT, metricsFor, readAll } from "../../services/chat/tools";
import type { Card, Finding, MetricId, Setting } from "../../services/chat/types";
import { copyText, download } from "../../services/download";
import { runJob } from "../../services/jobs";
import type { Parts } from "../../services/sandbox";
import { scriptsFor } from "../../services/scripts";
import { useStore } from "../../store";
import type { Params, View } from "../../store/types";
import { GuideBody } from "../patient/GuideBody";
import { Plot, type Series } from "../charts/Plot";
import { MeshView, PvPlot } from "../lab/BioViewport";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { PsdPlot } from "../lab/NeuroViewport";
import { Button, cx, Equation } from "../ui";
import { Highlighted } from "../ui/highlight";
import { CalcCard, DifferentialCard, ExamCard, NoteCard } from "./ClinicCards";
import { describe, fieldOf, paramName } from "./describe";
import { TriageCard } from "./Triage";
import { Visit } from "./Visit";

type CardOf<K extends Card["kind"]> = Extract<Card, { kind: K }>;

/** Cards store settings, not results: the same deterministic jobs draw them again at any time. */
function useJobs(settings: Setting[]): { parts: Parts[] | null; failed: boolean } {
  const key = JSON.stringify(settings);
  const [state, setState] = useState<{ parts: Parts[] | null; failed: boolean }>({ parts: null, failed: false });
  useEffect(() => {
    let live = true;
    setState({ parts: null, failed: false });
    Promise.all((JSON.parse(key) as Setting[]).map((s) => runJob(jobFor(s)))).then((parts) => live && setState({ parts, failed: false }), () => live && setState({ parts: null, failed: true }));
    return () => { live = false; };
  }, [key]);
  return state;
}

function Frame({ title, chips, children, footer }: { title: string; chips?: string[]; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="panel min-w-0 overflow-hidden" aria-label={title}>
      <header className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {!!chips?.length && <p className="num min-w-0 text-xs text-secondary">{chips.join(" · ")}</p>}
      </header>
      {children}
      {footer && <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2">{footer}</footer>}
    </section>
  );
}

function OpenLab({ setting }: { setting: Setting }) {
  const { t } = useI18n();
  const load = useStore((s) => s.loadScenario);
  return <Button onClick={() => load({ id: "chat", discipline: setting.discipline, patch: setting.params, method: setting.method, viewMode: "primary" })}>{t.chat.cards.openLab}<ArrowRight size={14} aria-hidden="true" /></Button>;
}

const Waiting = ({ failed, className }: { failed: boolean; className?: string }) => {
  const { t } = useI18n();
  return <div className={cx("grid place-items-center text-sm text-secondary", className ?? "h-56")} role="status">{failed ? t.chat.toolFailed : t.chat.computing}</div>;
};

function Shot({ label, tone, children }: { label: string; tone?: "teal"; children: ReactNode }) {
  return (
    <figure className="m-0 min-w-0 bg-panel">
      <figcaption className="flex items-center gap-2 truncate border-b px-4 py-2 text-xs font-medium"><span className={cx("size-1.5 shrink-0 rounded-full", tone === "teal" ? "bg-teal" : "bg-secondary")} aria-hidden="true" />{label}</figcaption>
      {children}
    </figure>
  );
}

function MriShot({ parts, max, reference, alt }: { parts: Parts; max: number; reference?: boolean; alt: string }) {
  const data = reference ? parts.acquisition?.reference : parts.images[0]?.image;
  return <div className="aspect-square bg-black">{data && <ImageCanvas data={data} max={max} alt={alt} className="size-full" />}</div>;
}
const maxOf = (parts: Parts, s: Setting) => (s.discipline === "mri" && parts.acquisition ? displayMax(parts.acquisition.reference, s.params) : 1);

/** Two seconds of a frontal and a central electrode, on one scale so both sides are comparable. */
function Trace({ parts, span, alt }: { parts: Parts; span: number; alt: string }) {
  const rows = ["Fp1", "C3"] as const;
  const clean = parts.neuro?.result.clean;
  return (
    <svg viewBox="0 0 400 190" className="axis block w-full" role="img" aria-label={alt}>
      {clean && rows.map((ch, r) => {
        const y = 52 + r * 92;
        const v = clean[CHANNELS.indexOf(ch)].subarray(250, 850);
        return (
          <g key={ch}>
            <path d={`M34,${y}H394`} stroke="var(--border-hairline)" />
            <text x="6" y={y + 3}>{ch}</text>
            <path d={Array.from(v, (q, i) => `${i ? "L" : "M"}${(34 + (i / v.length) * 360).toFixed(1)},${(y - Math.max(-46, Math.min(46, (q / span) * 44))).toFixed(1)}`).join("")} fill="none" stroke={r ? "var(--text-primary)" : "var(--accent-teal)"} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        );
      })}
    </svg>
  );
}
const peakOf = (parts: Parts) => Math.max(20, ...(["Fp1", "C3"] as const).flatMap((ch) => Array.from(parts.neuro?.result.clean[CHANNELS.indexOf(ch)].subarray(250, 850) ?? [], Math.abs)));

function Metrics({ setting, parts, only }: { setting: Setting; parts: Parts; only?: MetricId[] }) {
  const { t, num } = useI18n();
  const all = readAll(parts, setting);
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-t px-4 py-3 sm:grid-cols-4">
      {(only ?? metricsFor(setting)).slice(0, 4).map((m) => (
        <div key={m} className="min-w-0"><dt className="truncate text-xs text-secondary" title={t.chat.metrics[m]}>{t.chat.metrics[m]}</dt><dd className="num text-[0.9375rem]">{num(all[m], METRIC_UNIT[m].digits)}{METRIC_UNIT[m].unit && <span className="text-xs text-secondary"> {METRIC_UNIT[m].unit}</span>}</dd></div>
      ))}
    </dl>
  );
}

function Run({ card }: { card: CardOf<"run"> }) {
  const { t, lang } = useI18n();
  const { setting } = card;
  const { parts, failed } = useJobs([setting]);
  const p = parts?.[0];
  const chips = describe(setting, t, lang);
  return (
    <Frame title={`${t.chat.tools.simulate[1]}: ${t.chat.fields[fieldOf(setting)]}`} chips={chips.length ? chips : [t.chat.cards.defaults]}
      footer={<><p className="text-xs text-secondary">{t.chat.cards.simulated}</p><OpenLab setting={setting} /></>}>
      {!p ? <Waiting failed={failed} /> : setting.discipline === "mri" ? (
        <div className="grid grid-cols-2 gap-px bg-hairline">
          <Shot label={t.chat.cards.reference}><MriShot parts={p} max={maxOf(p, setting)} reference alt={t.mri.reference} /></Shot>
          <Shot label={t.mri.methodsShort[setting.method]} tone="teal"><MriShot parts={p} max={maxOf(p, setting)} alt={t.mri.imageAlt(t.mri.methods[setting.method])} /></Shot>
        </div>
      ) : setting.discipline === "neuro" && p.neuro ? <div className="h-72 p-3"><PsdPlot result={p.neuro.result} /></div> : p.bio && setting.discipline === "bio" ? (
        <div className={cx("grid", setting.params.organ === "heart" && "sm:grid-cols-2")}>
          {setting.params.organ === "heart" && <div className="aspect-square p-3 max-sm:hidden"><MeshView fem={p.bio.result.fem} labels={false} /></div>}
          <div className="h-72 p-3"><PvPlot result={p.bio.result} organ={setting.params.organ} /></div>
        </div>
      ) : null}
      {p && <Metrics setting={setting} parts={p} />}
    </Frame>
  );
}

function Loops({ a, b, organ }: { a: Parts; b: Parts; organ: "heart" | "lung" }) {
  const { t } = useI18n();
  const loop = (p: Parts) => {
    if (!p.bio) return [];
    const l = organ === "heart" ? p.bio.result.pv.loop.map((q) => ({ x: q.v, y: q.p })) : p.bio.result.lung.loop.map((q) => ({ x: q.p, y: q.v }));
    return [...l, l[0]];
  };
  const series: Series[] = [
    { label: t.chat.cards.before, points: loop(a), color: "#9CA3AF", dash: "5 3", digits: 0 },
    { label: t.chat.cards.after, points: loop(b), color: "#38B2AC", digits: 0 },
  ];
  const all = series.flatMap((s) => s.points);
  const top = (f: (p: { x: number; y: number }) => number) => Math.max(...all.map(f)) * 1.12;
  return (
    <div className="h-72 p-3">
      <Plot className="h-full" mode="xy" alt={organ === "heart" ? t.bio.pv : t.bio.pvLung} x={[0, top((p) => p.x)]} y={[0, top((p) => p.y)]} series={series}
        xLabel={organ === "heart" ? t.bio.volume : t.bio.pressureCm} yLabel={organ === "heart" ? t.bio.pressureMmHg : t.bio.volume} />
    </div>
  );
}

function FindingBody({ f, card }: { f: Finding; card: CardOf<"compare"> }) {
  const { t, num } = useI18n();
  const c = t.chat.cards;
  const row = (title: string, body: ReactNode) => <div className="grid gap-1 px-4 py-3 sm:grid-cols-[150px_1fr] sm:gap-4"><dt className="text-sm text-secondary">{title}</dt><dd className="min-w-0 text-[0.9375rem] leading-relaxed">{body}</dd></div>;
  return (
    <>
      <p className="px-4 pt-4 pb-1 text-base leading-snug font-medium text-balance">{f.claim}</p>
      <dl className="divide-y">
        {row(c.mechanism, <>{f.mechanism}{f.operator && <Equation tex={f.operator} className="mt-2" />}</>)}
        {row(c.ablation, <Verdict card={card} />)}
        {row(c.falsifier, f.falsifier)}
        {f.unverified.length > 0 && row(c.unverified, <ul className="list-disc space-y-1 pl-4">{f.unverified.map((u) => <li key={u}>{u}</li>)}</ul>)}
        {row(c.confidence, <span className="num">{num(f.confidence * 100)} %</span>)}
      </dl>
    </>
  );
}

function Verdict({ card }: { card: CardOf<"compare"> }) {
  const { t, num } = useI18n();
  const { unit, digits } = METRIC_UNIT[card.metric];
  const [a, b] = card.values;
  return (
    <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
      <span className="text-sm text-secondary">{t.chat.metrics[card.metric]}</span>
      <span className="num text-lg">{num(a, digits)} <span className="text-secondary">→</span> {num(b, digits)}{unit && <span className="text-xs text-secondary"> {unit}</span>}</span>
      {card.expect && (
        <span className="flex items-center gap-1.5 text-sm">
          {card.held ? <Check size={15} className="text-ok" aria-hidden="true" /> : <X size={15} className="text-warn" aria-hidden="true" />}
          {t.chat.cards.predicted[card.expect]}. {card.held ? t.chat.cards.held : t.chat.cards.failed}
        </span>
      )}
    </div>
  );
}

function Compare({ card }: { card: CardOf<"compare"> }) {
  const { t, lang, pick } = useI18n();
  const { before, after, finding } = card;
  const demo = card.demo ? DEMOS[card.demo] : null;
  const { parts, failed } = useJobs([before, after]);
  const labels = demo ? [pick(demo.before), pick(demo.after)] : [t.chat.cards.before, t.chat.cards.after];
  const changed = describe(after, t, lang, before);
  const max = parts ? Math.max(maxOf(parts[0], before), 1e-9) : 1;
  const span = useMemo(() => (parts && before.discipline === "neuro" ? Math.max(peakOf(parts[0]), peakOf(parts[1])) : 1), [parts, before.discipline]);
  return (
    <Frame
      title={demo ? pick(demo.title) : finding ? t.chat.tools.report_finding[1] : `${t.chat.tools.compare[1]}: ${t.chat.fields[fieldOf(before)]}`} chips={demo ? undefined : changed}
      footer={<><p className="text-xs text-secondary">{t.chat.cards.simulated}</p>{!demo && <OpenLab setting={after} />}</>}
    >
      {finding && <FindingBody f={finding} card={card} />}
      <div className={cx(finding && "border-t")}>
        {!parts ? <Waiting failed={failed} /> : before.discipline === "bio" ? <Loops a={parts[0]} b={parts[1]} organ={before.params.organ} /> : (
          <div className={cx("grid gap-px bg-hairline", before.discipline === "mri" ? "grid-cols-2" : "sm:grid-cols-2")}>
            {[before, after].map((s, i) => (
              <Shot key={i} label={labels[i]} tone={i ? "teal" : undefined}>
                {s.discipline === "mri"
                  // A change of contrast or field changes the signal level, so each side keeps its own window
                  ? <MriShot parts={parts[i]} max={JSON.stringify([s.params.b0, s.params.sequence, s.params.tr, s.params.te, s.params.flip]) === JSON.stringify(before.discipline === "mri" ? [before.params.b0, before.params.sequence, before.params.tr, before.params.te, before.params.flip] : 0) ? max : maxOf(parts[i], s)} alt={`${t.chat.fields.mri}: ${labels[i]}`} />
                  : <div className="p-2"><Trace parts={parts[i]} span={span} alt={`EEG: ${labels[i]}`} /></div>}
              </Shot>
            ))}
          </div>
        )}
      </div>
      {demo ? <p className="border-t px-4 py-3 text-[0.9375rem] leading-relaxed">{pick(demo.text)}</p> : !finding && <div className="border-t px-4 py-3"><Verdict card={card} /></div>}
    </Frame>
  );
}

function Sweep({ card }: { card: CardOf<"sweep"> }) {
  const { t, lang, num } = useI18n();
  const { setting, parameter, metric, points } = card;
  const log = points[0].x > 0 && points[points.length - 1].x / points[0].x > 30;
  const list = points.map((p) => ({ x: log ? Math.log10(p.x) : p.x, y: p.y }));
  const [x0, x1] = [list[0].x, list[list.length - 1].x];
  const ys = list.map((p) => p.y);
  const pad = (Math.max(...ys) - Math.min(...ys)) * 0.15 || Math.abs(ys[0]) * 0.1 || 1;
  const name = paramName(setting, parameter, t);
  const { unit, digits } = METRIC_UNIT[metric];
  const series: Series[] = [{ label: t.chat.metrics[metric], points: list, color: "#38B2AC", digits }, { label: "·", points: list, color: "#38B2AC", dots: true, hover: false }];
  return (
    <Frame title={`${t.chat.tools.sweep[1]}: ${name}`} chips={describe(setting, t, lang)} footer={<><p className="text-xs text-secondary">{t.chat.cards.simulated}</p><OpenLab setting={setting} /></>}>
      <div className="h-64 p-3">
        <Plot className="h-full" legend={false} alt={`${t.chat.metrics[metric]}, ${name}`} x={[x0 - (x1 - x0) * 0.04, x1 + (x1 - x0) * 0.04]} y={[Math.min(...ys) - pad, Math.max(...ys) + pad]} xLabel={log ? `log₁₀ ${name}` : name} yLabel={`${t.chat.metrics[metric]}${unit ? ` (${unit})` : ""}`} series={series} xDigits={log ? 2 : 1} />
      </div>
      <div className="overflow-x-auto border-t" tabIndex={0}>
        <table className="num w-full text-xs">
          <tbody>
            <tr className="border-b"><th scope="row" className="px-4 py-1.5 text-left font-normal text-secondary">{name}</th>{points.map((p) => <td key={p.x} className="px-2 py-1.5 text-right">{num(p.x, Math.min(4, (String(p.x).split(".")[1] ?? "").length))}</td>)}</tr>
            <tr><th scope="row" className="px-4 py-1.5 text-left font-normal whitespace-nowrap text-secondary">{t.chat.metrics[metric]}</th>{points.map((p) => <td key={p.x} className="px-2 py-1.5 text-right">{num(p.y, digits)}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </Frame>
  );
}

function ScriptCard({ card }: { card: CardOf<"script"> }) {
  const { t, lang } = useI18n();
  const notify = useStore((s) => s.notify);
  const [all, setAll] = useState(false);
  const { setting, index } = card;
  const script = useMemo(() => scriptsFor(setting.discipline, { [setting.discipline]: setting.params } as unknown as Params)[index], [setting, index]);
  if (!script) return null;
  const rows = script.text.split("\n");
  return (
    <Frame title={script.file} chips={[script.label, t.chat.cards.lines(rows.length), ...describe(setting, t, lang).slice(0, -1)]}
      footer={<>
        <Button variant="ghost" onClick={() => setAll(!all)} aria-expanded={all}>{all ? t.chat.cards.showLess : t.chat.cards.showAll}</Button>
        <span className="flex gap-2">
          <Button onClick={async () => (await copyText(script.text)) && notify(t.toast.codeCopied)}><Copy size={14} aria-hidden="true" />{t.actions.copy}</Button>
          <Button onClick={async () => { const ok = await download(script.file, script.text, "text/plain"); notify(ok ? t.toast.exported(ok) : t.toast.exportBlocked); }}><Download size={14} aria-hidden="true" />{t.actions.download}</Button>
        </span>
      </>}>
      <pre tabIndex={0} className={cx("num m-0 overflow-auto bg-input p-4 text-xs leading-relaxed text-primary", all ? "max-h-[560px]" : "max-h-56")}><Highlighted text={script.text} language={script.language} /></pre>
    </Frame>
  );
}

function Library({ card }: { card: CardOf<"library"> }) {
  const { t, lang, pick } = useI18n();
  const go = useStore((s) => s.openItem);
  const c = t.chat.cards;
  const guide = GUIDES.find((g) => card.hits[0]?.kind === "guide" && g.id === card.hits[0].id);
  if (guide) {
    return (
      <Frame title={pick(guide.title)}><div className="px-4 py-4 sm:px-5"><GuideBody guide={guide} /></div></Frame>
    );
  }
  const VIEW: Record<string, View> = { lesson: "learn", model: "models", application: "applications" };
  return (
    <Frame title={t.chat.tools.search_library[1]}>
      <ul className="divide-y">
        {card.hits.map((h) => {
          const e = entry(h.kind, h.id, lang);
          return e && VIEW[h.kind] ? (
            <li key={`${h.kind}/${h.id}`}>
              <button type="button" onClick={() => go(VIEW[h.kind], h.id)} className="group flex min-h-14 w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-elevated">
                <span className="min-w-0 flex-1"><span className="block text-xs text-secondary">{c.kinds[h.kind]}</span><span className="block text-[0.9375rem]">{e.title}</span></span>
                <ArrowRight size={15} className="shrink-0 text-secondary group-hover:text-primary" aria-hidden="true" />
              </button>
            </li>
          ) : null;
        })}
      </ul>
    </Frame>
  );
}

function Papers({ card }: { card: CardOf<"papers"> }) {
  const { t } = useI18n();
  return (
    <Frame title={t.chat.tools.search_literature[1]} chips={["Europe PMC", card.query]}>
      {!card.items.length ? <p className="px-4 py-4 text-sm text-secondary">{t.chat.cards.noPapers}</p> : (
        <ol className="divide-y">
          {card.items.map((p) => (
            <li key={p.url} className="px-4 py-3">
              <a href={p.url.startsWith("https://") ? p.url : undefined} target="_blank" rel="noreferrer noopener" className="text-[0.9375rem] leading-snug underline decoration-strong underline-offset-4 hover:decoration-primary">{p.title}</a>
              <p className="mt-1 text-xs text-secondary">{[p.authors, p.journal, p.year].filter(Boolean).join(" · ")}{p.preprint && <span className="ml-2 rounded-sm border border-amber px-1.5 py-px text-primary">{t.chat.cards.preprint}</span>}</p>
            </li>
          ))}
        </ol>
      )}
    </Frame>
  );
}

function Quiz({ card }: { card: CardOf<"quiz"> }) {
  const { t } = useI18n();
  const c = t.chat.cards;
  const [picks, setPicks] = useState<Record<number, number>>({});
  const n = card.questions.length;
  const right = card.questions.filter((q, i) => picks[i] === q.answer).length;
  return (
    <Frame title={t.chat.tools.make_quiz[1]} chips={Object.keys(picks).length === n ? [c.score(right, n)] : undefined}>
      <ol className="divide-y">
        {card.questions.map((q, i) => {
          const pick = picks[i];
          const done = pick !== undefined;
          return (
            <li key={i} className="px-4 py-4">
              <p className="text-xs text-secondary">{c.quizCheck(i + 1, n)}</p>
              <p className="mt-1 text-[0.9375rem] font-medium">{q.prompt}</p>
              <div className="mt-3 grid gap-2">
                {q.options.map((o, k) => (
                  <button key={k} type="button" disabled={done} onClick={() => setPicks((p) => ({ ...p, [i]: k }))}
                    className={cx("flex min-h-10 items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-[0.9375rem]", !done && "hover:border-strong hover:bg-elevated", done && k === q.answer && "border-ok", done && k === pick && k !== q.answer && "border-amber", done && k !== q.answer && k !== pick && "text-secondary")}>
                    {o}{done && k === q.answer && <Check size={15} className="shrink-0 text-ok" aria-hidden="true" />}{done && k === pick && k !== q.answer && <X size={15} className="shrink-0 text-warn" aria-hidden="true" />}
                  </button>
                ))}
              </div>
              {done && <p role="status" className="mt-3 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{pick === q.answer ? c.right : c.wrong}.</strong> {q.why}</p>}
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

export function CardView({ card, onChange }: { card: Card; onChange?: (c: Card) => void }) {
  const { t, pick } = useI18n();
  switch (card.kind) {
    case "run": return <Run card={card} />;
    case "compare": return <Compare card={card} />;
    case "sweep": return <Sweep card={card} />;
    case "script": return <ScriptCard card={card} />;
    case "library": return <Library card={card} />;
    case "papers": return <Papers card={card} />;
    case "quiz": return <Quiz card={card} />;
    case "exam": return <Frame title={t.chat.tools.review_exam[1]}><ExamCard review={card.review} /></Frame>;
    case "differential": return <Frame title={t.chat.tools.build_differential[1]}><DifferentialCard differential={card.differential} /></Frame>;
    case "note": return <Frame title={t.clinic.cards.note.types[card.note.type]}><NoteCard note={card.note} onChange={(note) => onChange?.({ kind: "note", note })} /></Frame>;
    case "calc": { const calc = CALCULATORS.find((c) => c.id === card.id); return calc ? <Frame title={pick(calc.name)}><CalcCard id={card.id} values={card.values} onChange={(values) => onChange?.({ ...card, values })} /></Frame> : null; }
    case "triage": return <Frame title={t.chat.triage.title}><TriageCard triage={card.triage} onChange={(triage) => onChange?.({ kind: "triage", triage })} /></Frame>;
    case "memory": return <MemoryCard card={card} onChange={onChange} />;
    case "memories": return <MemoriesCard />;
    case "visit": return <Frame title={t.chat.visit.title}><Visit sheet={card.sheet} onChange={(sheet) => onChange?.({ kind: "visit", sheet })} /></Frame>;
  }
}
