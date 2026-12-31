import { ChevronRight, ClipboardList, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GUIDES } from "../../data/guides";
import { DEFAULT_MRI, normalizeMri } from "../../data/parameters";
import { useI18n } from "../../i18n";
import { useKept } from "../../services/kept";
import { useSandbox } from "../../services/sandbox";
import { startScanner } from "../../services/scanner";
import { useAccount } from "../../store/account";
import { useStore } from "../../store";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { CallButton } from "../patient/CallButton";
import { Button, cx, Slider, useReducedMotion } from "../ui";
import { AskBar } from "./AskBar";

const HOLD = 15;
const IN = 4;
const OUT = 6;
/** Millimetres per CSS pixel, by definition of the unit */
const MM = 25.4 / 96;
const RANGE = { min: 0, max: 12, step: 0.5, digits: 1, unit: "mm" };

/** The head on the table, still or displaced halfway through the scan. */
export const headJob = (mm: number) => ({ kind: "mri" as const, fast: true, methods: ["cs" as const], params: normalizeMri({ ...DEFAULT_MRI, r: 1, trajectory: "cartesian", motion: mm > 0 ? "rigid" : "none", motionAmp: mm }) });

function Rehearsal() {
  const { t, num } = useI18n();
  const x = t.spaces.patient;
  const calm = useReducedMotion();
  const [mm, setMm] = useKept("rehearsal.mm", 0);
  const [held, setHeld] = useState<number | null>(null);
  const [done, setDone] = useKept("rehearsal.done", false);
  const start = useRef<{ x: number; y: number; far: number } | null>(null);
  const { parts } = useSandbox(headJob(mm));
  const max = useMemo(() => (parts?.acquisition ? displayMax(parts.acquisition.reference, headJob(0).params) : 1), [parts]);
  const holding = held !== null;

  const finish = () => {
    const s = start.current;
    if (!s) return;
    start.current = null;
    setHeld(null);
    setMm(Math.min(RANGE.max, Math.round(s.far * MM * 2) / 2));
    setDone(true);
  };
  const begin = (px: number, py: number) => { start.current = { x: px, y: py, far: 0 }; setDone(false); setHeld(0); };
  useEffect(() => {
    if (!holding) return;
    const t0 = performance.now();
    const id = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      if (s >= HOLD) finish();
      else setHeld(s);
    }, 100);
    return () => clearInterval(id);
  }, [holding]);
  // Letting go early only stops the exercise; nothing is judged
  const cancel = () => { if (start.current) { if ((held ?? 0) > 5) finish(); else { start.current = null; setHeld(null); } } };

  const [sound, setSound] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const noise = () => {
    if (stop.current) { stop.current(); stop.current = null; setSound(false); return; }
    stop.current = startScanner();
    setSound(!!stop.current);
  };

  const phase = (held ?? 0) % (IN + OUT);
  const inhale = phase < IN;
  const breath = !holding || calm ? 1 : inhale ? 1 + 0.16 * (phase / IN) : 1.16 - 0.16 * ((phase - IN) / OUT);
  const ring = 2 * Math.PI * 54;
  const verdict = mm < 1 ? x.sharp : mm < 3.5 ? x.some : x.blurred;
  return (
    <section aria-labelledby="rehearse" className="grid overflow-hidden rounded-2xl bg-panel shadow-[0_1px_2px_rgba(16,38,34,0.08),0_12px_40px_-12px_rgba(16,38,34,0.16)] md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="flex flex-col p-5 sm:p-8">
        <h2 id="rehearse" className="title-lg">{x.rehearse}</h2>
        <p className="mt-2.5 max-w-[46ch] text-base leading-relaxed text-secondary">{x.rehearseBody}</p>
        <div className="my-6 flex flex-1 flex-wrap items-center gap-x-6 gap-y-3 md:my-7">
          <button
            type="button" aria-label={`${x.rehearse}: ${x.pad}`}
            onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); begin(e.clientX, e.clientY); }}
            onPointerMove={(e) => { const s = start.current; if (s) s.far = Math.max(s.far, Math.hypot(e.clientX - s.x, e.clientY - s.y)); }}
            onPointerUp={cancel} onPointerCancel={cancel} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) begin(0, 0); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") cancel(); }}
            className="relative grid size-36 shrink-0 touch-none place-items-center rounded-full select-none"
          >
            <span aria-hidden="true" className="absolute inset-3 rounded-full bg-teal transition-transform duration-100 ease-linear" style={{ transform: `scale(${breath})` }} />
            <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--border-hairline)" strokeWidth="4" /><circle cx="60" cy="60" r="54" fill="none" stroke="var(--text-primary)" strokeWidth="4" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - (held ?? 0) / HOLD)} opacity={holding ? 1 : 0} /></svg>
            <span className="relative max-w-24 text-center text-[1.0625rem] leading-tight font-semibold text-canvas">{holding ? (inhale ? x.padIn : x.padOut) : x.pad}</span>
          </button>
          <p role="status" className="min-w-40 flex-1 text-[1.0625rem] leading-snug">
            {holding ? <><strong className="block text-2xl font-semibold tabular-nums">{x.left(Math.ceil(HOLD - (held ?? 0)))}</strong>{x.padHold}</>
              : done || mm > 0 ? <><strong className="block font-semibold">{done ? x.result(num(mm, 1)) : `${num(mm, 1)} mm`}</strong><span className="text-secondary">{verdict}</span></> : <><strong className="block text-2xl font-semibold tabular-nums">{x.left(HOLD)}</strong><span className="text-secondary">{x.padHold}</span></>}
          </p>
        </div>
        <Slider label={x.slider} range={RANGE} value={mm} exact={false} onChange={(v) => { setMm(v); setDone(false); }} />
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Button size="md" onClick={noise} aria-pressed={sound}>{sound ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}{sound ? x.soundOff : x.sound}</Button>
          {(done || mm > 0) && <Button size="md" variant="ghost" onClick={() => { setMm(0); setDone(false); }}><RotateCcw size={16} aria-hidden="true" />{x.padAgain}</Button>}
        </div>
        {sound && <p className="mt-2 text-sm text-secondary">{x.soundNote}</p>}
      </div>
      <figure className="relative aspect-square min-h-0 bg-black md:aspect-auto md:min-h-[440px]">
        {parts?.images[0] && <ImageCanvas data={parts.images[0].image} max={max} alt={`${x.image}, ${mm > 0 ? x.moved : x.still}`} className="absolute inset-0 size-full object-contain" />}
        <figcaption className="absolute inset-x-0 bottom-0 flex justify-between gap-3 bg-gradient-to-t from-black/85 to-transparent p-3.5 pt-10 text-sm text-white/80"><span className="font-medium text-white">{mm > 0 ? x.moved : x.still}</span><span>{x.image}</span></figcaption>
      </figure>
    </section>
  );
}

export default function PatientHome() {
  const { t, pick } = useI18n();
  const x = t.spaces.patient;
  const name = useAccount((s) => s.account?.name ?? "");
  const setView = useStore((s) => s.setView);
  const openItem = useStore((s) => s.openItem);
  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 py-6 sm:px-8 sm:py-9">
      <div><h1 className="title-xl">{x.hello(name)}</h1><p className="mt-2 text-lg text-secondary">{x.intro}</p></div>
      <Rehearsal />
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="visit">
          <h2 id="visit" className="title-md">{x.visit}</h2>
          <p className="mt-1.5 max-w-[46ch] text-base leading-relaxed text-secondary">{x.visitBody}</p>
          <Button size="md" variant="primary" className="mt-3.5" onClick={() => setView("visit")}><ClipboardList size={17} aria-hidden="true" />{x.visitOpen}</Button>
          <div className="mt-8 rounded-xl bg-amber-dim p-5">
            <h2 className="title-md">{x.urgent}</h2>
            <p className="mt-1 mb-3.5 text-base">{x.urgentBody}</p>
            <CallButton className="max-sm:w-full" />
          </div>
        </section>
        <section aria-labelledby="guides">
          <h2 id="guides" className="title-md">{x.guides}</h2>
          <ul className="mt-1.5">
            {GUIDES.slice(0, 5).map((g) => <li key={g.id} className="border-b"><button type="button" onClick={() => openItem("guides", g.id)} className="flex min-h-14 w-full items-center justify-between gap-3 py-2.5 text-left text-base hover:text-teal">{pick(g.title)}<ChevronRight size={18} className="shrink-0 text-secondary" aria-hidden="true" /></button></li>)}
          </ul>
          <button type="button" onClick={() => setView("guides")} className={cx("mt-1 min-h-11 text-base font-medium text-teal underline underline-offset-4")}>{x.allGuides}</button>
        </section>
      </div>
      <AskBar placeholder={x.ask} />
    </div>
  );
}
