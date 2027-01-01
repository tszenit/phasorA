import { ExternalLink } from "lucide-react";
import { useId } from "react";
import { calculate, CALCULATORS, calcStart, type CalcInput, type Calculator } from "../../data/calculators";
import { useI18n } from "../../i18n";
import { useKept } from "../../services/kept";
import { cx, Segmented } from "../ui";

function NumberField({ label, unit, value, min, max, digits, optional, onChange }: { label: string; unit: string; value: string; min: number; max: number; digits: number; optional?: boolean; onChange: (v: string) => void }) {
  const { t, num } = useI18n();
  const id = useId();
  const v = Number(value.replace(",", "."));
  const wrong = value.trim() === "" ? !optional : !Number.isFinite(v) || v < min || v > max;
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-secondary">{label}</label>
      <span className="mt-1 flex items-center gap-2">
        <input id={id} value={value} inputMode="decimal" autoComplete="off" onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} aria-invalid={wrong} className={cx("num h-10 w-24 rounded-md border bg-input px-3 text-base max-md:h-11", wrong ? "border-amber" : "border-strong")} />
        <span className="text-sm text-secondary">{unit}</span>
      </span>
      {wrong && <p className="mt-1 text-sm">{t.clinic.cards.calc.out(`${num(min, digits)}–${num(max, digits)}`)}</p>}
    </div>
  );
}

/** One formula: its fields on the left, what it gives on the right, and where it comes from. */
export function CalcForm({ calc, values, onChange }: { calc: Calculator; values: CalcInput; onChange: (v: CalcInput) => void }) {
  const { t, num, pick } = useI18n();
  const given = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === "string" ? v.replace(",", ".") : v]));
  const out = calculate(calc, given);
  const set = (key: string, v: number | string | boolean) => onChange({ ...values, [key]: v });
  return (
    <div className="grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-x-5 gap-y-4 p-4 min-[420px]:grid-cols-2 sm:p-5">
        {calc.fields.map((f) => f.kind === "number"
          ? <NumberField key={f.key} label={pick(f.label)} unit={f.unit} min={f.min} max={f.max} digits={f.digits ?? 0} optional={f.optional} value={typeof values[f.key] === "number" ? num(values[f.key] as number, f.digits ?? 0).replace(/[\s.](?=\d{3}\b)/g, "") : String(values[f.key] ?? "")} onChange={(v) => set(f.key, v)} />
          : f.kind === "choice" ? (
            <div key={f.key} className={cx(f.options.length > 2 && "min-[420px]:col-span-2")}><p className="mb-1 text-sm text-secondary">{pick(f.label)}</p>
              <Segmented fill label={pick(f.label)} value={String(values[f.key])} onChange={(v) => set(f.key, v)} options={f.options.map((o) => ({ value: o.value, label: pick(o.label) }))} /></div>
          ) : (
            <label key={f.key} className="flex min-h-10 cursor-pointer items-center gap-3 text-base leading-snug min-[420px]:col-span-2">
              <input type="checkbox" checked={values[f.key] === true} onChange={(e) => set(f.key, e.target.checked)} className="size-5 shrink-0 accent-[var(--accent-teal)]" />{pick(f.label)}
            </label>
          ))}
      </div>
      <div className="space-y-4 border-t p-4 sm:p-5 md:border-t-0 md:border-l">
        <dl aria-live="polite" className="space-y-3">
          {"result" in out ? out.result.lines.map((l) => (
            <div key={pick(l.label)}><dt className="text-sm text-secondary">{pick(l.label)}</dt><dd className={cx("num", l.main ? "text-[1.75rem] leading-tight font-medium" : "text-base")}>{num(l.value, l.digits)}{l.unit && <span className="ml-1.5 text-sm font-normal text-secondary">{l.unit}</span>}</dd></div>
          )) : <div className="text-[1.75rem] leading-tight text-secondary">…</div>}
        </dl>
        {"result" in out && out.result.reading && <p className="text-base leading-relaxed">{pick(out.result.reading)}</p>}
        <p className="text-sm leading-relaxed text-secondary">{pick(calc.note)}</p>
        <a href={calc.source.url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-9 items-center gap-1.5 text-sm underline underline-offset-4">{t.clinic.assistant.source}: {calc.source.label}<ExternalLink size={12} aria-hidden="true" /></a>
      </div>
    </div>
  );
}

export function Calculators() {
  const { t, pick } = useI18n();
  const x = t.clinic.assistant;
  const [id, setId] = useKept("calc.id", CALCULATORS[0].id);
  const [values, setValues] = useKept<Record<string, CalcInput>>("calc.values", {});
  const calc = CALCULATORS.find((c) => c.id === id) ?? CALCULATORS[0];
  return (
    <section aria-labelledby="calc-title">
      <h2 id="calc-title" className="title-md">{x.calculators}</h2>
      <div className="panel mt-3 grid overflow-hidden lg:grid-cols-[330px_minmax(0,1fr)]">
        <ul className="border-r max-lg:hidden">
          {CALCULATORS.map((c) => <li key={c.id}><button type="button" aria-pressed={c.id === calc.id} onClick={() => setId(c.id)} className={cx("min-h-10 w-full px-4 py-2 text-left text-[0.9375rem] leading-snug hover:bg-elevated", c.id === calc.id && "bg-elevated font-medium")}>{pick(c.name)}</button></li>)}
        </ul>
        <div className="border-b p-4 lg:hidden">
          <select value={calc.id} onChange={(e) => setId(e.target.value)} aria-label={x.calculator} className="h-12 w-full rounded-lg border border-strong bg-input px-3 text-base">{CALCULATORS.map((c) => <option key={c.id} value={c.id}>{pick(c.name)}</option>)}</select>
        </div>
        <CalcForm key={calc.id} calc={calc} values={values[calc.id] ?? calcStart(calc)} onChange={(v) => setValues((old) => ({ ...old, [calc.id]: v }))} />
      </div>
    </section>
  );
}
