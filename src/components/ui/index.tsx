import katex from "katex";
import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Range } from "../../data/parameters";
import { formatNumber, useI18n } from "../../i18n";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** The mark: a rotating phasor on the unit circle. */
export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" strokeOpacity={0.45} />
      <path d="M12 12 18.36 5.64" />
      <path d="M16.4 12a4.4 4.4 0 0 0-1.29-3.11" stroke="var(--accent-teal)" />
      <circle cx="18.36" cy="5.64" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "default" | "ghost"; size?: "sm" | "md" };
export function Button({ variant = "default", size = "sm", className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap transition-colors duration-150 active:translate-y-px disabled:opacity-50 disabled:active:translate-y-0",
        size === "sm" ? "h-8 px-2.5 text-sm max-md:h-10" : "h-10 px-4 text-sm",
        variant === "primary" && "border-transparent bg-primary text-canvas hover:bg-primary/88",
        variant === "default" && "border-hairline bg-elevated text-primary hover:border-strong",
        variant === "ghost" && "border-transparent bg-transparent text-secondary hover:bg-elevated hover:text-primary",
        className,
      )}
      {...rest}
    />
  );
}

export interface Option<T> { value: T; label: ReactNode; title?: string }

export function Segmented<T extends string | number>({ options, value, onChange, label, fill = false, dense = false, className }: {
  options: Option<T>[]; value: T; onChange: (v: T) => void; label: string; fill?: boolean; dense?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (step: number) => {
    const i = options.findIndex((o) => o.value === value);
    const next = (i + step + options.length) % options.length;
    onChange(options[next].value);
    (ref.current?.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <div
      ref={ref} role="radiogroup" aria-label={label}
      className={cx("inline-flex rounded-md border bg-input p-0.5", fill && "flex w-full", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(1); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              "rounded-[5px] font-medium whitespace-nowrap transition-colors duration-150",
              dense ? "h-6 px-2 text-xs max-lg:h-9 max-lg:px-3" : "h-7 px-3 text-sm max-lg:h-9",
              fill && "min-w-0 truncate px-1", fill && (options.length > 3 ? "flex-auto text-xs" : "flex-1"),
              on ? "bg-elevated text-primary shadow-[inset_0_0_0_1px_var(--border-strong)]" : "text-secondary hover:text-primary",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const toSlider = (v: number, r: Range) => (r.log ? Math.log10(v) : v);
const fromSlider = (v: number, r: Range) => (r.log ? Number((10 ** v).toPrecision(2)) : v);

export function Slider({ label, range, value, onChange, exact = true, ends, disabled, hint, display }: {
  label: string; range: Range; value: number; onChange: (v: number) => void;
  /** Shows an editable number next to the label */
  exact?: boolean; ends?: [string, string]; disabled?: boolean; hint?: string; display?: string;
}) {
  const id = useId();
  const { lang } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const lo = toSlider(range.min, range);
  const hi = toSlider(range.max, range);
  const fill = Math.min(100, Math.max(0, ((toSlider(value, range) - lo) / (hi - lo)) * 100));
  const text = display ?? formatNumber(value, range.digits, lang);
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft.replace(",", "."));
    if (draft.trim() !== "" && Number.isFinite(v)) onChange(Math.min(range.max, Math.max(range.min, v)));
    setDraft(null);
  };
  return (
    <div>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm text-secondary">{label}</label>
        <span className="num flex items-center gap-1 text-xs text-primary">
          {exact && !disabled && !display ? (
            <input
              value={draft ?? text} inputMode="decimal" aria-label={label}
              onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} onBlur={commit}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }}
              className="num h-6 w-14 rounded border border-transparent bg-transparent px-1 text-right hover:border-hairline hover:bg-input focus:border-strong focus:bg-input focus:outline-none max-lg:h-8 max-lg:text-sm"
            />
          ) : <span>{text}</span>}
          {range.unit && <span className="text-secondary">{range.unit}</span>}
        </span>
      </div>
      <input
        id={id} type="range" className="slider" disabled={disabled} aria-describedby={hint ? `${id}-h` : undefined}
        min={lo} max={hi} step={range.log ? 0.02 : range.step} value={toSlider(value, range)} aria-valuetext={`${text} ${range.unit}`}
        style={{ ["--fill" as string]: `${fill}%` }}
        onChange={(e) => onChange(fromSlider(Number(e.target.value), range))}
      />
      {ends && <div className="-mt-1 flex justify-between text-2xs text-secondary"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
      {hint && <p id={`${id}-h`} className="text-2xs text-secondary">{hint}</p>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm text-secondary">{label}</div>
      {children}
    </div>
  );
}

export function Stepper({ label, value, options, onChange, format }: { label: string; value: number; options: readonly number[]; onChange: (v: number) => void; format?: (v: number) => string }) {
  const i = options.indexOf(value);
  const step = (d: number) => onChange(options[Math.min(options.length - 1, Math.max(0, i + d))]);
  const cls = "grid size-6 place-items-center text-secondary transition-colors hover:text-primary disabled:opacity-35 max-lg:size-9";
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <span className="text-sm text-secondary">{label}</span>
      <span className="inline-flex items-center rounded-md border bg-input">
        <button type="button" className={cls} aria-label={`${label} −`} disabled={i <= 0} onClick={() => step(-1)}><Minus size={12} /></button>
        <output className="num min-w-12 text-center text-xs">{format ? format(value) : value}</output>
        <button type="button" className={cls} aria-label={`${label} +`} disabled={i >= options.length - 1} onClick={() => step(1)}><Plus size={12} /></button>
      </span>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group flex min-h-8 w-full items-center justify-between gap-3 text-left text-sm text-secondary max-lg:min-h-10">
      <span className="transition-colors group-hover:text-primary">{label}</span>
      <span className={cx("relative h-[18px] w-8 shrink-0 rounded-full border transition-colors duration-150", checked ? "border-transparent bg-teal" : "border-strong bg-input")}>
        <span className={cx("absolute top-[2px] size-3 rounded-full transition-transform duration-200 ease-[var(--ease-out)]", checked ? "translate-x-[16px] bg-canvas" : "translate-x-[2px] bg-secondary")} />
      </span>
    </button>
  );
}

export function Panel({ title, icon, actions, children, className, bodyClassName }: { title: string; icon?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cx("panel flex min-h-0 min-w-0 flex-col overflow-hidden", className)} aria-label={title}>
      <header className="flex min-h-10 shrink-0 items-center gap-2 border-b px-3">
        {icon && <span className="text-secondary" aria-hidden="true">{icon}</span>}
        <h2 className="panel-title min-w-0 flex-1 truncate">{title}</h2>
        {actions}
      </header>
      <div className={cx("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Equation({ tex, className, inline = false }: { tex: string; className?: string; inline?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: !inline, throwOnError: false, output: "htmlAndMathml" }), [tex, inline]);
  // Rendered from equations shipped with the app or through KaTeX, which escapes its input
  return inline ? <span className={className} dangerouslySetInnerHTML={{ __html: html }} /> : <div tabIndex={0} className={cx("overflow-x-auto overflow-y-hidden rounded-md bg-input px-3 py-2.5", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Readout({ label, value, unit, hint, tone }: { label: string; value: string; unit?: string; hint?: string; tone?: "warn" }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1" title={hint}>
      <dt className="text-sm text-secondary">{label}</dt>
      <dd className={cx("num text-right text-xs", tone === "warn" ? "text-warn" : "text-primary")}>{value}{unit && <span className="text-secondary"> {unit}</span>}</dd>
    </div>
  );
}

/** Element width and height, updated on resize. */
export function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, size];
}

export const useReducedMotion = (): boolean => useMedia("(prefers-reduced-motion: reduce)");

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const f = () => setOn(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [query]);
  return on;
}
