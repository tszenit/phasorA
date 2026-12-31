import { Copy, Download } from "lucide-react";
import type { ReactNode } from "react";
import { CALCULATORS } from "../../data/calculators";
import { useI18n } from "../../i18n";
import type { Certainty, Differential, ExamReview, Note } from "../../services/chat/types";
import { copyText, download } from "../../services/download";
import { useStore } from "../../store";
import { CalcForm } from "../clinic/Calculator";
import { FlagTag } from "../exam/FlagTag";
import { Button, cx } from "../ui";

const Part = ({ title, children }: { title: string; children: ReactNode }) => <div className="border-t px-4 py-3.5"><h4 className="text-sm font-medium text-secondary">{title}</h4><div className="mt-1.5 text-[0.9375rem] leading-relaxed">{children}</div></div>;
const Points = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-4 marker:text-secondary">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const Foot = ({ children }: { children: ReactNode }) => <p className="border-t px-4 py-3 text-sm text-secondary">{children}</p>;

export function ExamCard({ review: r }: { review: ExamReview }) {
  const { t } = useI18n();
  const c = t.clinic.cards.exam;
  const x = t.clinic.exams;
  const tone: Record<Certainty, string> = { clear: "border-strong text-primary", possible: "border-strong text-secondary", uncertain: "border-dashed border-strong text-secondary" };
  return (
    <>
      <p className="px-4 py-3.5 text-base leading-snug font-medium">{r.what}</p>
      {r.urgent && <p className="border-t bg-amber-dim px-4 py-3.5 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{c.urgent}.</strong> {r.urgent}</p>}
      {r.quality && <Part title={c.quality}>{r.quality}</Part>}
      {r.findings.length > 0 && (
        <Part title={c.findings}>
          <ul className="space-y-3">{r.findings.map((f, i) => <li key={i}><p>{f.text}{f.where && <span className="text-secondary"> ({f.where})</span>}<span className={cx("ml-2 inline-block rounded border px-1.5 align-middle text-xs", tone[f.certainty])}>{c.certainty[f.certainty]}</span></p>{f.why && <p className="text-sm text-secondary">{f.why}</p>}</li>)}</ul>
        </Part>
      )}
      {r.values.length > 0 && (
        <div className="border-t">
          <table className="w-full text-left text-[0.9375rem]">
            <thead><tr className="text-sm text-secondary">{[x.cols[0], x.cols[1], x.cols[3]].map((h, i) => <th key={h} scope="col" className={cx("px-2 py-2 font-normal first:pl-4 last:pr-4", i === 1 && "text-right")}>{h}</th>)}</tr></thead>
            <tbody>{r.values.map((v, i) => (
              <tr key={i} className="border-t align-top">
                <th scope="row" className="py-2.5 pr-2 pl-4 font-normal">{v.name}{v.meaning && <span className="mt-0.5 block text-sm leading-snug text-secondary">{v.meaning}</span>}</th>
                <td className="num px-2 py-2.5 text-right whitespace-nowrap"><span className="font-medium">{v.value}</span> <span className="text-sm text-secondary">{v.unit}</span>{v.range && <span className="block text-xs text-secondary">{v.range}</span>}</td>
                <td className="py-2.5 pr-4 pl-2 text-sm">{v.found ? <FlagTag flag={v.flag} /> : <span className="inline-block rounded border border-amber px-1.5 py-0.5">{c.ghost}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {r.limits.length > 0 && <Part title={c.limits}><Points items={r.limits} /></Part>}
      {r.next.length > 0 && <Part title={c.next}><Points items={r.next} /></Part>}
      <Foot>{r.local ? c.local : r.fromImage ? c.picture : c.document}</Foot>
    </>
  );
}

export function DifferentialCard({ differential: d }: { differential: Differential }) {
  const { t } = useI18n();
  const c = t.clinic.cards.differential;
  return (
    <>
      {d.summary && <p className="px-4 py-3.5 text-base leading-relaxed">{d.summary}</p>}
      {d.redFlags.length > 0 && <div className="border-t bg-amber-dim px-4 py-3.5 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{c.redFlags}:</strong><Points items={d.redFlags} /></div>}
      <ol>
        {d.items.map((q, i) => (
          <li key={i} className="border-t px-4 py-3.5">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5"><strong className="text-base font-semibold">{q.name}</strong><span className="text-sm text-secondary">{c.likelihood[q.likelihood]}</span>{q.mustNotMiss && <span className="rounded border border-amber px-1.5 text-sm">{c.miss}</span>}</p>
            <dl className="mt-1.5 grid gap-x-3 gap-y-1 text-[0.9375rem] leading-relaxed sm:grid-cols-[130px_1fr]">
              {([[c.favour, q.favour.join("; ")], [c.against, q.against.join("; ")], [c.test, q.test]] as const).filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-sm leading-[1.6rem] text-secondary">{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </li>
        ))}
      </ol>
      {d.missing.length > 0 && <Part title={c.missing}><Points items={d.missing} /></Part>}
      <Foot>{c.note}</Foot>
    </>
  );
}

export function NoteCard({ note, onChange }: { note: Note; onChange: (n: Note) => void }) {
  const { t } = useI18n();
  const c = t.clinic.cards.note;
  const notify = useStore((s) => s.notify);
  const text = [note.title, ...note.sections.map((s) => `${s.heading}\n${s.text}`), ...(note.missing.length ? [`${c.missing}\n${note.missing.map((m) => `- ${m}`).join("\n")}`] : [])].join("\n\n");
  const file = `${c.types[note.type].toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}.txt`;
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5"><p className="text-base font-medium">{note.title}</p><span className="text-sm text-secondary">{c.draft}</span></div>
      <div className="space-y-3 px-4 py-3.5">
        {note.sections.map((s, i) => (
          <label key={i} className="block"><span className="text-sm font-medium text-secondary">{s.heading}</span>
            <textarea value={s.text} onChange={(e) => onChange({ ...note, sections: note.sections.map((q, k) => (k === i ? { ...q, text: e.target.value } : q)) })} rows={2} className="mt-1 block w-full resize-y rounded-md border bg-input px-3 py-2 text-[0.9375rem] leading-relaxed [field-sizing:content]" />
          </label>
        ))}
      </div>
      {note.missing.length > 0 && <div className="border-t bg-amber-dim px-4 py-3.5 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{c.missing}:</strong><Points items={note.missing} /></div>}
      <div className="flex flex-wrap gap-2 border-t px-4 py-2.5">
        <Button onClick={async () => (await copyText(text)) && notify(t.actions.copied)}><Copy size={14} aria-hidden="true" />{c.copy}</Button>
        <Button onClick={async () => { const ok = await download(file, text, "text/plain"); notify(ok ? t.toast.exported(ok) : t.toast.exportBlocked); }}><Download size={14} aria-hidden="true" />{c.download}</Button>
      </div>
    </>
  );
}

export function CalcCard({ id, values, onChange }: { id: string; values: Record<string, string | number | boolean>; onChange: (v: Record<string, string | number | boolean>) => void }) {
  const calc = CALCULATORS.find((q) => q.id === id);
  return calc ? <CalcForm calc={calc} values={values} onChange={onChange} /> : null;
}
