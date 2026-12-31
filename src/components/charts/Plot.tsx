import { useId, useState, type ReactNode } from "react";
import { useI18n } from "../../i18n";
import { cx, useSize } from "../ui";

export interface Pt { x: number; y: number }
export interface Series { label: string; points: Pt[]; color: string; width?: number; dash?: string; dots?: boolean; fill?: string; hover?: boolean; digits?: number }
export interface Band { from: number; to: number; label?: string; strong?: boolean }
export interface Scales { x: (v: number) => number; y: (v: number) => number; left: number; right: number; top: number; bottom: number }

/** Round tick positions covering a range. */
export function ticks(min: number, max: number, count: number): number[] {
  const raw = (max - min) / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

export const linePath = (pts: Pt[], s: Pick<Scales, "x" | "y">) => pts.map((p, i) => `${i ? "L" : "M"}${s.x(p.x).toFixed(1)},${s.y(p.y).toFixed(1)}`).join("");

export function Plot({ x, y, series, bands = [], xLabel, yLabel, logY = false, legend = true, className, children, alt, mode = "x", xDigits = 1, yTicks, xFormat }: {
  x: [number, number]; y: [number, number]; series: Series[]; bands?: Band[]; xLabel: string; yLabel: string; logY?: boolean; legend?: boolean;
  className?: string; children?: (s: Scales) => ReactNode; alt: string;
  /** "x" snaps the crosshair by abscissa, "xy" to the closest point (loops) */
  mode?: "x" | "xy"; xDigits?: number; yTicks?: number;
  /** For dates and other labels that are not plain numbers */
  xFormat?: (v: number) => string;
}) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<{ px: number; py: number } | null>(null);
  const clip = useId();
  const { num } = useI18n();
  const pad = { left: 44, right: 12, top: 10, bottom: 34 };
  const ready = width > 60 && height > 60;
  const ty = (v: number) => (logY ? Math.log10(Math.max(v, 1e-12)) : v);
  const [y0, y1] = [ty(y[0]), ty(y[1])];
  const s: Scales = {
    x: (v) => pad.left + ((v - x[0]) / (x[1] - x[0])) * (width - pad.left - pad.right),
    y: (v) => height - pad.bottom - ((ty(v) - y0) / (y1 - y0)) * (height - pad.top - pad.bottom),
    left: pad.left, right: width - pad.right, top: pad.top, bottom: height - pad.bottom,
  };
  const xt = ready ? ticks(x[0], x[1], Math.max(2, Math.floor((width - 60) / 64))) : [];
  const yt = ready ? (logY ? Array.from({ length: Math.floor(y1) - Math.ceil(y0) + 1 }, (_, i) => 10 ** (Math.ceil(y0) + i)) : ticks(y[0], y[1], yTicks ?? Math.max(2, Math.floor((height - 44) / 36)))) : [];
  const plain = (v: number) => num(v, Math.min(4, Math.max(0, (String(v).split(".")[1] ?? "").length)));
  const label = (v: number) => (logY ? (v >= 1 ? String(v) : `10${String(Math.round(Math.log10(v))).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])}`) : plain(v));

  const picks = hover && ready
    ? series.filter((q) => q.hover !== false && q.points.length).map((q) => {
      let best = q.points[0];
      let d = Infinity;
      for (const p of q.points) {
        const dx = s.x(p.x) - hover.px;
        const dy = mode === "xy" ? s.y(p.y) - hover.py : 0;
        const e = dx * dx + dy * dy;
        if (e < d) { d = e; best = p; }
      }
      return { q, p: best, d };
    })
    : [];
  const shown = mode === "xy" ? picks.sort((a, b) => a.d - b.d).slice(0, 1) : picks;

  return (
    <div className={cx("flex min-h-0 min-w-0 flex-col", className)}>
      {legend && series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-0.5 pb-1 pl-11 text-2xs text-secondary">
          {series.map((q) => (
            <li key={q.label} className="flex items-center gap-1.5">
              <svg width="14" height="6" aria-hidden="true">{q.dots ? <circle cx="7" cy="3" r="2.5" fill={q.color} /> : <path d="M0 3H14" stroke={q.color} strokeWidth="2" strokeDasharray={q.dash} />}</svg>
              {q.label}
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
        {ready && (
          <svg
            width={width} height={height} role="img" aria-label={alt} className="axis absolute inset-0 touch-pan-y"
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover({ px: e.clientX - r.left, py: e.clientY - r.top }); }}
            onPointerLeave={() => setHover(null)}
          >
            <defs><clipPath id={clip}><rect x={s.left} y={s.top} width={s.right - s.left} height={s.bottom - s.top} /></clipPath></defs>
            {bands.map((b) => (
              <g key={`${b.from}`}>
                <rect x={s.x(b.from)} y={s.top} width={s.x(b.to) - s.x(b.from)} height={s.bottom - s.top} fill={b.strong ? "var(--accent-teal-dim)" : "rgba(255,255,255,0.025)"} />
                {b.label && <text x={(s.x(b.from) + s.x(b.to)) / 2} y={s.top + 13} textAnchor="middle" style={{ fontSize: 12, fill: b.strong ? "var(--text-primary)" : undefined }}>{b.label}</text>}
              </g>
            ))}
            {xt.map((v) => <g key={v}><path d={`M${s.x(v)},${s.top}V${s.bottom}`} stroke="var(--border-hairline)" /><text x={s.x(v)} y={s.bottom + 13} textAnchor="middle">{xFormat ? xFormat(v) : plain(v)}</text></g>)}
            {yt.map((v) => <g key={v}><path d={`M${s.left},${s.y(v)}H${s.right}`} stroke="var(--border-hairline)" /><text x={s.left - 6} y={s.y(v) + 3} textAnchor="end">{label(v)}</text></g>)}
            <path d={`M${s.left},${s.top}V${s.bottom}H${s.right}`} fill="none" stroke="var(--border-strong)" />
            <text className="axis-title" x={(s.left + s.right) / 2} y={height - 4} textAnchor="middle">{xLabel}</text>
            <text className="axis-title" transform={`translate(10 ${(s.top + s.bottom) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
            <g clipPath={`url(#${clip})`}>
              {series.map((q) => (
                <g key={q.label}>
                  {q.fill && <path d={`${linePath(q.points, s)}Z`} fill={q.fill} />}
                  {q.dots
                    ? q.points.map((p, i) => <circle key={i} cx={s.x(p.x)} cy={s.y(p.y)} r={3.5} fill={q.color} stroke="var(--bg-panel)" strokeWidth={1.5} />)
                    : <path d={linePath(q.points, s)} fill="none" stroke={q.color} strokeWidth={q.width ?? 2} strokeDasharray={q.dash} strokeLinejoin="round" />}
                </g>
              ))}
              {children?.(s)}
              {shown.length > 0 && mode === "x" && <path d={`M${s.x(shown[0].p.x)},${s.top}V${s.bottom}`} stroke="var(--border-strong)" />}
              {shown.map(({ q, p }) => <circle key={q.label} cx={s.x(p.x)} cy={s.y(p.y)} r={4} fill={q.color} stroke="var(--bg-panel)" strokeWidth={2} />)}
            </g>
          </svg>
        )}
        {shown.length > 0 && (
          <div
            className="pointer-events-none absolute z-10 rounded-md border border-strong bg-elevated px-2 py-1.5 text-2xs shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
            style={{ left: Math.min(Math.max(0, s.x(shown[0].p.x) + 10), width - 130), top: s.top + 4 }}
          >
            <div className="num text-secondary">{xFormat ? xFormat(shown[0].p.x) : `${xLabel.replace(/\s*\(.*/, "")} ${num(shown[0].p.x, xDigits)}`}</div>
            {shown.map(({ q, p }) => (
              <div key={q.label} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full" style={{ background: q.color }} />
                <span className="text-secondary">{q.label}</span>
                <span className="num ml-auto pl-2">{num(p.y, q.digits ?? (Math.abs(p.y) >= 10 ? 1 : 2))}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
