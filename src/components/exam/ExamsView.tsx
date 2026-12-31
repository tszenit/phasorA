import { ExternalLink, FileText, FolderOpen, ScanLine, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import { attachScan, attachText } from "../../services/exam/attach";
import type { LabRow } from "../../services/exam/labs";
import type { Exam } from "../../services/exam/read";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import { useChat } from "../../store/chat";
import { useExams } from "../../store/exams";
import { useAsk } from "../home/AskBar";
import { Button, cx, Segmented } from "../ui";
import { ACCEPT, namesOf, problemText } from "./attach";
import { FlagTag } from "./FlagTag";
import { scanStart, ScanViewer, useMeasures, type ScanState } from "./ScanViewer";
import { WatchPanel } from "./WatchPanel";

const STUDY = "https://arxiv.org/abs/2509.25559";
const SLICES = 6;

function LabTable({ rows }: { rows: LabRow[] }) {
  const { t } = useI18n();
  const x = t.clinic.exams;
  const out = rows.filter((r) => r.flag === "low" || r.flag === "high").length;
  return (
    <div>
      <p className="px-4 pt-4 text-lg font-medium sm:px-5">{x.outside(out, rows.length)}</p>
      <table className="mt-2 w-full text-left text-base">
        <thead><tr className="text-sm text-secondary">{x.cols.map((c, i) => <th key={c} scope="col" className={cx("px-2 py-2 font-normal first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5", (i === 1 || i === 2) && "text-right", i === 2 && "max-sm:hidden")}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t">
              <th scope="row" className="py-2.5 pr-2 pl-4 font-normal sm:pl-5">{r.name}</th>
              <td className="num px-2 py-2.5 text-right whitespace-nowrap"><span className="font-medium">{r.value}</span> <span className="text-sm text-secondary">{r.unit}</span><span className="block text-xs text-secondary sm:hidden">{r.range}</span></td>
              <td className="num px-2 py-2.5 text-right text-sm whitespace-nowrap text-secondary max-sm:hidden">{r.range}</td>
              <td className="py-2.5 pr-4 pl-2 text-sm sm:pr-5"><FlagTag flag={r.flag} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t px-4 py-3 text-sm text-secondary sm:px-5">{x.rangeNote}</p>
    </div>
  );
}

function TextExam({ exam }: { exam: Extract<Exam, { kind: "text" }> }) {
  const { t } = useI18n();
  const x = t.clinic.exams;
  const edit = useExams((s) => s.edit);
  return (
    <>
      <div className="panel overflow-hidden">{exam.labs.length ? <LabTable rows={exam.labs} /> : <p className="p-5 text-base">{x.noValues}</p>}</div>
      <details open={!exam.labs.length} className="mt-4">
        <summary className="min-h-11 cursor-pointer py-2 text-base font-medium">{x.text}</summary>
        <p className="text-sm text-secondary">{exam.removed > 0 ? `${x.scrubbed(exam.removed)} ` : ""}{x.textHint}</p>
        <textarea value={exam.text} onChange={(e) => edit(exam.id, e.target.value)} aria-label={x.text} spellCheck={false} rows={12} className="num mt-2 block w-full resize-y rounded-lg border border-strong bg-input p-3 text-sm leading-relaxed" />
      </details>
    </>
  );
}

function Review({ exam }: { exam: Exam }) {
  const { t } = useI18n();
  const x = t.clinic.exams;
  const { profile, connection, connect } = useChat();
  const [question, setQuestion] = useKept(`exam.question/${exam.id}`, "");
  const [state] = useKept<ScanState | null>(`scan/${exam.id}`, null);
  const ask = useAsk();
  const [busy, setBusy] = useState(false);
  const scan = exam.kind === "scan" ? exam.scan : null;
  const measure = useMeasures(scan ?? EMPTY);
  useEffect(() => { void connect(); }, [connect]);
  const local = connection.mode === "local";
  const blind = !!scan && !local && connection.mode !== "checking" && !connection.pictures;
  const most = Math.min(SLICES, connection.pictures || SLICES);
  const send = async () => {
    setBusy(true);
    const s = scan ? state ?? scanStart(scan) : null;
    const marks = [];
    for (const m of s?.marks ?? []) marks.push(`${m.tool} on slice ${m.at + 1}: ${measure(m, await scan!.frame(m.at))}`);
    const files = scan ? await attachScan(scan, exam.name, { at: s!.at, most, view: s!.view ?? undefined, notes: marks.length ? `Marked by the person: ${marks.join("; ")}` : "" }) : [attachText(exam.name, exam.kind === "text" ? exam.text : "")];
    setBusy(false);
    ask(question.trim() || (profile === "patient" ? x.ask.patient : x.ask.other), () => setQuestion(""), files);
  };
  return (
    <section className="mt-5 rounded-xl border border-strong bg-panel p-4 sm:p-5">
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2 max-sm:flex-col">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={x.question} aria-label={x.question} maxLength={2000} className="h-12 min-w-0 flex-1 rounded-lg border border-strong bg-input px-3.5 text-base placeholder:text-secondary max-sm:flex-none" />
        <Button type="submit" size="md" variant="primary" className="h-12 px-5 text-base" disabled={busy || blind || (local && !!scan)}>{x.review}</Button>
      </form>
      <p className="mt-2.5 text-sm text-secondary">{local ? x.noModel : blind ? x.noPictures : scan ? x.sendsPictures(Math.min(most, scan.count)) : x.sendsText}</p>
      {scan && <p className="mt-2 max-w-[75ch] text-sm leading-relaxed">{x.limit} <a href={STUDY} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 underline underline-offset-4">{x.limitSource}<ExternalLink size={12} aria-hidden="true" /></a> {x.second}</p>}
    </section>
  );
}
const EMPTY = { modality: "", spacing: null } as unknown as Extract<Exam, { kind: "scan" }>["scan"];

function ScanExam({ exam }: { exam: Extract<Exam, { kind: "scan" }> }) {
  const [state, setState] = useKept<ScanState | null>(`scan/${exam.id}`, null);
  return <div className="panel overflow-hidden"><ScanViewer scan={exam.scan} state={state ?? scanStart(exam.scan)} onChange={(f) => setState((old) => f(old ?? scanStart(exam.scan)))} /></div>;
}

function Files() {
  const { t, lang } = useI18n();
  const x = t.clinic.exams;
  const { exams, active, busy, problems, add, sample, select, remove } = useExams();
  const notify = useStore((s) => s.notify);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const exam = exams.find((e) => e.id === active) ?? exams[0];
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files], namesOf(t)); }}>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void add([...(e.target.files ?? [])], namesOf(t)); e.target.value = ""; }} />
      <div className={cx("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-dashed p-4 transition-colors sm:p-5", over ? "border-teal bg-teal-dim" : "border-strong")}>
        <Button size="md" variant={exam ? "default" : "primary"} disabled={busy} onClick={() => input.current?.click()}><FolderOpen size={17} aria-hidden="true" />{busy ? x.opening : x.open}</Button>
        <p className="min-w-0 text-base text-secondary">{over ? x.drop : x.accepts}</p>
      </div>
      {!exam && <p className="mt-3 flex flex-wrap items-center gap-x-2 text-base text-secondary">{x.try}: {(["blood", "scan"] as const).map((k) => <button key={k} type="button" disabled={busy} onClick={() => void sample(k, lang, x.samples[k])} className="min-h-11 font-medium text-teal underline underline-offset-4">{x.samples[k]}</button>)}</p>}
      {problems.length > 0 && <ul role="alert" className="mt-3 space-y-1 rounded-lg border border-strong px-4 py-3 text-base">{problems.slice(0, 5).map((p) => <li key={p.name + p.code}>{problemText(t, p)}</li>)}</ul>}
      {exam && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {exams.map((e) => <button key={e.id} type="button" aria-pressed={e.id === exam.id} onClick={() => select(e.id)} className={cx("flex min-h-11 items-center gap-2 rounded-full border px-4 text-base", e.id === exam.id ? "border-transparent bg-primary font-medium text-canvas" : "border-strong bg-panel hover:border-primary")}>{e.kind === "text" ? <FileText size={16} aria-hidden="true" /> : <ScanLine size={16} aria-hidden="true" />}{e.name || x.samples.blood}</button>)}
            <Button size="md" variant="ghost" aria-label={x.remove} title={x.remove} onClick={() => { const undo = remove(exam.id); notify(x.removed, undefined, { label: t.spaces.undo, run: undo }); }}><X size={16} aria-hidden="true" /></Button>
          </div>
          {exam.sample && <p className="mb-3 text-sm font-medium">{x.sample}</p>}
          <div key={exam.id}>{exam.kind === "text" ? <TextExam exam={exam} /> : <ScanExam exam={exam} />}<Review exam={exam} /></div>
        </div>
      )}
      <p className="mt-4 text-sm text-secondary">{x.memory}</p>
    </div>
  );
}

export function ExamsView() {
  const { t } = useI18n();
  const x = t.clinic.exams;
  const [tab, setTab] = useKept<"files" | "watch">("exams.tab", "files");
  return (
    <div className="mx-auto max-w-[1080px] px-4 py-6 sm:px-8 sm:py-9">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div><h1 className="title-lg">{x.title}</h1>{tab === "files" && <p className="mt-1.5 max-w-[62ch] text-base text-secondary">{x.body}</p>}</div>
        <Segmented label={x.title} value={tab} onChange={setTab} options={(["files", "watch"] as const).map((k) => ({ value: k, label: x.tabs[k] }))} className="max-sm:flex max-sm:w-full max-sm:[&>*]:flex-1" />
      </div>
      <div className="mt-5">{tab === "files" ? <Files /> : <WatchPanel />}</div>
    </div>
  );
}
