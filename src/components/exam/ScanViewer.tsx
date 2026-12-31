import { useEffect, useRef, useState, type PointerEvent as Pointer } from "react";
import { useI18n } from "../../i18n";
import { drawSlice, type Cover, type ViewState } from "../../services/exam/attach";
import { autoWindow, type Pixels, type Scan } from "../../services/exam/dicom";
import { Button, Segmented, Slider } from "../ui";

type Tool = "window" | "measure" | "region" | "cover";
interface Mark { tool: "measure" | "region"; at: number; a: [number, number]; b: [number, number] }
export interface ScanState { at: number; view: ViewState | null; marks: Mark[]; tool: Tool }
export const scanStart = (scan: Scan): ScanState => ({ at: Math.floor(scan.count / 2), view: null, marks: [], tool: scan.colour ? "cover" : "window" });

const PRESETS = { brain: [80, 40], lung: [1500, -600], bone: [1800, 400], soft: [400, 40] } as const;
const box = (a: [number, number], b: [number, number]): Cover => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });

/** Mean and spread inside the ellipse drawn on the picture. */
function insideStats(p: Pixels, r: Cover): { mean: number; sd: number; n: number } {
  let n = 0, s = 0, q = 0;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  for (let y = Math.max(0, Math.floor(r.y)); y < Math.min(p.h, r.y + r.h); y++) {
    for (let x = Math.max(0, Math.floor(r.x)); x < Math.min(p.w, r.x + r.w); x++) {
      if (((x + 0.5 - cx) / (r.w / 2)) ** 2 + ((y + 0.5 - cy) / (r.h / 2)) ** 2 > 1) continue;
      const v = p.data[y * p.w + x];
      n++; s += v; q += v * v;
    }
  }
  return { mean: s / n, sd: Math.sqrt(Math.max(0, q / n - (s / n) ** 2)), n };
}

export function useMeasures(scan: Scan) {
  const { t, num } = useI18n();
  const x = t.clinic.exams;
  const unit = scan.modality === "CT" ? " HU" : "";
  return (m: Mark, p: Pixels | null): string => {
    const [row, col] = scan.spacing ?? [1, 1];
    if (m.tool === "measure") return `${num(Math.hypot((m.b[0] - m.a[0]) * col, (m.b[1] - m.a[1]) * row), 1)} ${scan.spacing ? "mm" : "px"}`;
    const r = box(m.a, m.b);
    if (!p || r.w < 1 || r.h < 1) return "";
    const s = insideStats(p, r);
    if (!s.n) return "";
    const digits = Math.abs(s.mean) >= 10 ? 0 : 2;
    return x.region(`${num(s.mean, digits)}${unit}`, num(s.sd, digits), scan.spacing ? `${num(s.n * row * col, 0)} mm²` : `${s.n} px`);
  };
}

export function ScanViewer({ scan, state, onChange }: { scan: Scan; state: ScanState; onChange: (f: (old: ScanState) => ScanState) => void }) {
  const { t, num } = useI18n();
  const x = t.clinic.exams;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pixels, setPixels] = useState<Pixels | null>(null);
  const [failed, setFailed] = useState(false);
  const [drag, setDrag] = useState<{ from: [number, number]; to: [number, number]; start: ViewState } | null>(null);
  const text = useMeasures(scan);
  const { at, marks, tool } = state;
  const auto = pixels ? scan.window ?? autoWindow(pixels) : null;
  const view: ViewState | null = state.view ?? (auto ? { ...auto, covers: [] } : null);

  useEffect(() => {
    let live = true;
    scan.frame(at).then((p) => { if (live) { setPixels(p); setFailed(false); } }, () => live && setFailed(true));
    return () => { live = false; };
  }, [scan, at]);
  useEffect(() => { if (canvas.current && pixels && view) drawSlice(canvas.current, pixels, view, scan.inverted); }, [pixels, view?.w, view?.l, view?.covers, scan.inverted]); // eslint-disable-line react-hooks/exhaustive-deps

  // The wheel moves through the volume; React listens passively, so this one is added by hand
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = frame.current;
    if (!el || scan.count < 2) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); onChange((s) => ({ ...s, at: Math.min(scan.count - 1, Math.max(0, s.at + Math.sign(e.deltaY))) })); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [scan, onChange]);

  const [row, col] = scan.spacing ?? [1, 1];
  const ratio = pixels ? (pixels.w * col) / (pixels.h * row) : 1;
  const point = (e: Pointer): [number, number] => {
    const r = frame.current!.getBoundingClientRect();
    const clamp = (v: number, hi: number) => Math.min(hi, Math.max(0, v));
    return [clamp(((e.clientX - r.left) / r.width) * pixels!.w, pixels!.w), clamp(((e.clientY - r.top) / r.height) * pixels!.h, pixels!.h)];
  };
  const down = (e: Pointer<HTMLDivElement>) => {
    if (!pixels || !view || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: point(e), to: point(e), start: view });
  };
  const move = (e: Pointer) => {
    if (!drag || !pixels) return;
    const to = point(e);
    setDrag({ ...drag, to });
    if (tool === "window" && !scan.colour) {
      const span = auto?.w ?? 1;
      onChange((s) => ({ ...s, view: { ...drag.start, w: Math.max(span / 200, drag.start.w + ((to[0] - drag.from[0]) / pixels.w) * span * 2), l: drag.start.l + ((to[1] - drag.from[1]) / pixels.h) * span } }));
    }
  };
  const up = () => {
    if (!drag || !view) return;
    const { from: a, to: b } = drag;
    setDrag(null);
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3) return;
    if (tool === "cover") onChange((s) => ({ ...s, view: { ...view, covers: [...view.covers, box(a, b)] } }));
    else if (tool !== "window") onChange((s) => ({ ...s, marks: [...s.marks, { tool, at, a, b }] }));
  };
  const live: Mark[] = drag && (tool === "measure" || tool === "region") ? [{ tool, at, a: drag.from, b: drag.to }] : [];
  const here = [...marks.filter((m) => m.at === at), ...live];
  const size = pixels ? Math.max(pixels.w, pixels.h) : 1;
  const range = auto ? { w: { min: Math.max(auto.w / 50, 1e-3), max: Math.max(auto.w * 4, scan.modality === "CT" ? 3000 : 0), step: auto.w / 100, digits: auto.w > 20 ? 0 : 3, unit: "" }, l: { min: Math.min(auto.l - auto.w * 1.5, scan.modality === "CT" ? -1000 : Infinity), max: Math.max(auto.l + auto.w * 1.5, scan.modality === "CT" ? 1500 : -Infinity), step: auto.w / 100, digits: auto.w > 20 ? 0 : 3, unit: "" } } : null;
  const preset = !view || !auto ? "auto" : view.w === auto.w && view.l === auto.l ? "auto" : (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => PRESETS[k][0] === view.w && PRESETS[k][1] === view.l) ?? "";
  const tools = (scan.colour ? ["measure", "cover"] : ["window", "measure", "region", "cover"]) as Tool[];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="grid place-items-center bg-black p-2">
        <div ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} className="relative touch-none select-none" style={{ aspectRatio: ratio, width: `min(100%, calc(min(62dvh, 620px) * ${ratio}))`, cursor: tool === "window" ? "move" : "crosshair" }}>
          <canvas ref={canvas} role="img" aria-label={`${scan.name}${scan.count > 1 ? `, ${x.slice} ${at + 1}/${scan.count}` : ""}`} className="absolute inset-0 size-full" />
          {pixels && (
            <svg viewBox={`0 0 ${pixels.w} ${pixels.h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
              {here.map((m, i) => {
                const r = box(m.a, m.b);
                return m.tool === "measure" ? <line key={i} x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke="#5EEAD4" strokeWidth={2} vectorEffect="non-scaling-stroke" /> : <ellipse key={i} cx={r.x + r.w / 2} cy={r.y + r.h / 2} rx={r.w / 2} ry={r.h / 2} fill="none" stroke="#5EEAD4" strokeWidth={2} vectorEffect="non-scaling-stroke" />;
              })}
              {drag && tool === "cover" && <rect {...(() => { const r = box(drag.from, drag.to); return { x: r.x, y: r.y, width: r.w, height: r.h }; })()} fill="#000" stroke="#fff" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
            </svg>
          )}
          {pixels && here.map((m, i) => { const label = text(m, pixels); const r = box(m.a, m.b); return label && <span key={i} className="pointer-events-none absolute max-w-[60%] rounded bg-black/75 px-1.5 py-0.5 text-xs text-white" style={{ left: `${(Math.min(r.x + r.w, size * 0.7) / pixels.w) * 100}%`, top: `${(Math.min(r.y + r.h, pixels.h * 0.92) / pixels.h) * 100}%` }}>{label}</span>; })}
          {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white">{x.problems.unreadable}</p>}
        </div>
      </div>
      <div className="space-y-4 border-t p-4 sm:p-5 lg:border-t-0 lg:border-l">
        {scan.count > 1 && <Slider label={`${x.slice} ${at + 1}/${scan.count}`} range={{ min: 1, max: scan.count, step: 1, digits: 0, unit: "" }} value={at + 1} exact={false} display={`${at + 1}`} onChange={(v) => onChange((s) => ({ ...s, at: Math.round(v) - 1 }))} />}
        <div>
          <Segmented fill dense label={x.tool} value={tool} onChange={(v) => onChange((s) => ({ ...s, tool: v }))} options={tools.map((k) => ({ value: k, label: x.tools[k] }))} />
          <p className="mt-2 text-sm text-secondary">{x.hints[tool]}</p>
        </div>
        {!scan.colour && view && auto && range && (
          <>
            {scan.modality === "CT" && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={x.preset}>
                {(["auto", ...Object.keys(PRESETS)] as (keyof typeof x.presets)[]).map((k) => (
                  <Button key={k} aria-pressed={preset === k} variant={preset === k ? "primary" : "default"} onClick={() => onChange((s) => ({ ...s, view: { covers: view.covers, w: k === "auto" ? auto.w : PRESETS[k][0], l: k === "auto" ? auto.l : PRESETS[k][1] } }))}>{x.presets[k]}</Button>
                ))}
              </div>
            )}
            <Slider label={x.window} range={range.w} value={view.w} display={num(view.w, range.w.digits)} onChange={(w) => onChange((s) => ({ ...s, view: { ...view, w } }))} />
            <Slider label={x.level} range={range.l} value={view.l} display={num(view.l, range.l.digits)} onChange={(l) => onChange((s) => ({ ...s, view: { ...view, l } }))} />
          </>
        )}
        {(marks.length > 0 || !!view?.covers.length || preset !== "auto") && <Button onClick={() => onChange((s) => ({ ...s, marks: [], view: null }))}>{x.clear}</Button>}
        {!scan.spacing && tool === "measure" && <p className="text-sm text-secondary">{x.noScale}</p>}
        {scan.burned && !view?.covers.length && <p className="rounded-lg bg-amber-dim p-3 text-sm">{x.burned}</p>}
        {scan.facts.length > 0 && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t pt-3 text-sm">{scan.facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-secondary">{x.facts[k] ?? k}</dt><dd className="num text-right">{x.facts[v] ?? v}</dd></div>)}</dl>}
      </div>
    </div>
  );
}
