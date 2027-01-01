import { Check, ClipboardList, Pencil } from "lucide-react";
import { SIGNS, symptomById, type SignId } from "../../data/symptoms";
import { useI18n } from "../../i18n";
import { levelOf, signsFor } from "../../services/chat/triage";
import type { Triage } from "../../services/chat/types";
import { Button, cx } from "../ui";
import { EmergencyNumbers } from "./SafetyBanner";
import { Visit } from "./Visit";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Asks about warning signs and says where to go. Fixed rules: the same answers always give the same advice. */
export function TriageCard({ triage: x, onChange }: { triage: Triage; onChange: (t: Triage) => void }) {
  const { t, pick } = useI18n();
  const w = t.chat.triage;
  const symptoms = x.symptoms.flatMap((id) => symptomById(id) ?? []);
  const groups = signsFor(x.symptoms);
  const toggle = (id: SignId) => onChange({ ...x, signs: x.signs.includes(id) ? x.signs.filter((s) => s !== id) : [...x.signs, id] });

  if (!x.done) return (
    <div className="p-4 sm:p-5">
      {x.child && <p className="mb-4 rounded-md border border-amber bg-amber-dim px-3.5 py-3 text-[0.9375rem] leading-relaxed">{w.child}</p>}
      <p className="text-base font-medium">{w.ask}</p>
      {(["now", "today"] as const).map((g) => groups[g].length > 0 && (
        <fieldset key={g} className="mt-4">
          <legend className="text-sm font-medium text-secondary">{w[g]}</legend>
          <div className="mt-1.5 space-y-1.5">
            {groups[g].map((id) => {
              const on = x.signs.includes(id);
              return (
                <label key={id} className={cx("flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 text-[0.9375rem] leading-snug transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2", on ? "border-primary bg-elevated" : "hover:border-strong")}>
                  <input type="checkbox" checked={on} onChange={() => toggle(id)} className="sr-only" />
                  <span aria-hidden="true" className={cx("mt-px flex size-5 shrink-0 items-center justify-center rounded border", on ? "border-transparent bg-primary text-canvas" : "border-strong")}>{on && <Check size={14} strokeWidth={3} />}</span>
                  {pick(SIGNS[id].label)}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="mt-5 flex flex-wrap gap-2">
        {x.signs.length
          ? <Button variant="primary" className="max-md:h-11" onClick={() => onChange({ ...x, done: true })}>{w.see}</Button>
          : <Button variant="primary" className="max-md:h-11" onClick={() => onChange({ ...x, done: true })}>{w.none}</Button>}
      </div>
    </div>
  );

  const level = levelOf(x);
  const [title, body] = w.levels[level];
  const part = "border-t px-4 py-3.5 sm:px-5 text-[0.9375rem] leading-relaxed";
  const head = "text-sm font-medium text-secondary";
  const care = [...new Map(symptoms.flatMap((s) => s.care).map((c) => [c.en, c])).values()];
  return (
    <div>
      <div role={level === "now" ? "alert" : "status"} className={cx("px-4 py-4 sm:px-5", level === "now" && "bg-amber-dim")}>
        <p className="text-lg leading-snug font-semibold">{title}</p>
        <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed">{x.child ? w.child : body}</p>
        {level === "now" && <EmergencyNumbers />}
      </div>
      {x.signs.length > 0 && <div className={part}><p className={head}>{w.marked}</p><ul className="mt-1.5 list-disc space-y-1 pl-4 marker:text-secondary">{x.signs.map((id) => <li key={id}>{pick(SIGNS[id].label)}</li>)}</ul></div>}
      {level !== "now" && !x.child && (
        <>
          <div className={part}><p className={head}>{w.causes}</p>{symptoms.map((s) => <p key={s.id} className="mt-1.5">{symptoms.length > 1 && <strong className="font-medium">{capital(pick(s.name))}. </strong>}{w.often(pick(s.causes))}</p>)}</div>
          <div className={part}><p className={head}>{w.care}</p><ul className="mt-1.5 list-disc space-y-1 pl-4 marker:text-secondary">{care.map((c) => <li key={c.en}>{pick(c)}</li>)}</ul></div>
          {level === "home" && <div className={part}><p className={head}>{w.when}</p><ul className="mt-1.5 list-disc space-y-1 pl-4 marker:text-secondary">{symptoms.map((s) => <li key={s.id}>{capital(pick(s.see))}</li>)}</ul></div>}
        </>
      )}
      <div className="flex flex-wrap gap-2 border-t px-4 py-3.5 sm:px-5">
        {!x.sheet && level !== "now" && (
          <Button variant="primary" className="max-md:h-11" onClick={() => onChange({ ...x, sheet: {
            reason: x.said, since: "", history: [], medicines: [], questions: [...t.chat.visit.defaultQuestions],
            details: [...symptoms.map((s) => pick(s.name) + (s.id === "fever" && x.temperature ? t.chat.local.degrees(x.temperature) : "")), ...(x.signs.length ? x.signs.map((id) => pick(SIGNS[id].label)) : [w.clean])],
          } })}><ClipboardList size={14} aria-hidden="true" />{w.sheet}</Button>
        )}
        <Button className="max-md:h-11" onClick={() => onChange({ ...x, done: false })}><Pencil size={14} aria-hidden="true" />{w.change}</Button>
      </div>
      {x.sheet && <div className="border-t"><Visit sheet={x.sheet} onChange={(sheet) => onChange({ ...x, sheet })} /></div>}
      <p className="border-t px-4 py-3 text-sm text-secondary sm:px-5">{w.foot} {w.source}: {symptoms.map((s, i) => <span key={s.id}>{i > 0 && ", "}<a href={s.source.url} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 hover:text-primary">{s.source.label}</a></span>)}.</p>
    </div>
  );
}
