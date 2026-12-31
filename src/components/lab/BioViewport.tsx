import { useMemo } from "react";
import type { BioResult } from "../../engines/biomech/biomechEngine";
import type { FemResult, PinnResult } from "../../engines/biomech/types";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { linePath, Plot } from "../charts/Plot";

/** Sequential single-hue ramp for stress, dark (low) to light (high). */
export function stressColor(t: number): string {
  const stops = [[29, 39, 47], [33, 92, 94], [56, 178, 172], [190, 240, 235]];
  const v = Math.min(0.9999, Math.max(0, t)) * 3;
  const k = Math.floor(v);
  return `rgb(${stops[k].map((a, c) => Math.round(a + (stops[k + 1][c] - a) * (v - k))).join(",")})`;
}

export const ringPoint = (f: FemResult, coords: Float64Array, t: number, r: number): [number, number] => {
  // Quads list (t, r) (t, r+1) (t+1, r+1) (t+1, r); reuse them instead of the solver's folded numbering
  const e = 4 * ((((t % f.nTheta) + f.nTheta) % f.nTheta) * f.nR + Math.min(r, f.nR - 1));
  const n = f.quads[e + (r === f.nR ? 1 : 0)];
  return [coords[2 * n], coords[2 * n + 1]];
};

export function MeshView({ fem, labels = true }: { fem: FemResult; labels?: boolean }) {
  const { t, num } = useI18n();
  const top = Math.max(1e-6, fem.peak.value);
  const { cells, ring, extent } = useMemo(() => {
    let ext = 0;
    for (const v of fem.x) ext = Math.max(ext, Math.abs(v));
    const polys: { d: string; v: number }[] = [];
    for (let e = 0; e < fem.quads.length / 4; e++) {
      let d = "";
      let v = 0;
      for (let i = 0; i < 4; i++) {
        const n = fem.quads[4 * e + i];
        d += `${i ? "L" : "M"}${fem.x[2 * n].toFixed(2)},${(-fem.x[2 * n + 1]).toFixed(2)}`;
        v += fem.hoop[n] / 4;
      }
      polys.push({ d: `${d}Z`, v });
    }
    const outline = (r: number) => Array.from({ length: fem.nTheta }, (_, k) => ringPoint(fem, fem.X, k, r)).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${(-y).toFixed(2)}`).join("") + "Z";
    return { cells: polys, ring: [outline(0), outline(fem.nR)], extent: ext };
  }, [fem]);
  const u = extent / 100; // drawing unit: 1 % of the outer radius
  const arrows = Array.from({ length: 16 }, (_, i) => ringPoint(fem, fem.x, i * 4, 0));
  const [ix, iy] = ringPoint(fem, fem.x, 0, 0);
  const [ox, oy] = ringPoint(fem, fem.x, 0, fem.nR);
  const [px, py] = [fem.x[2 * fem.peak.node], fem.x[2 * fem.peak.node + 1]];
  return (
    <svg viewBox={`${-118 * u} ${-112 * u} ${236 * u} ${224 * u}`} className="h-full w-full" role="img" aria-label={`${t.bio.hoop}: ${t.bio.peak} ${num(fem.peak.value, 1)} kPa`}>
      <defs><marker id="load" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0.8 7,4 0,7.2" fill="none" stroke="var(--text-secondary)" strokeWidth="1.4" /></marker></defs>
      {cells.map((c, i) => <path key={i} d={c.d} fill={stressColor(c.v / top)} stroke="rgba(9,11,14,0.55)" strokeWidth={0.25 * u} />)}
      {ring.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--text-primary)" strokeOpacity={0.5} strokeWidth={0.6 * u} strokeDasharray={`${2 * u} ${2 * u}`} />)}
      {arrows.map(([x, y], i) => (labels && i === 0 ? null : <path key={i} d={`M${x * 0.76},${-y * 0.76}L${x * 0.95},${-y * 0.95}`} stroke="var(--text-secondary)" strokeWidth={0.8 * u} markerEnd="url(#load)" />))}
      {labels && (
        <g className="num" fontSize={5.4 * u} fill="var(--text-primary)">
          <path d={`M${ix},${-iy}L${ox},${-oy}`} stroke="var(--text-primary)" strokeWidth={0.9 * u} />
          <text x={ix - 4 * u} y={1.8 * u} textAnchor="end" stroke="var(--bg-panel)" strokeWidth={2.5 * u} paintOrder="stroke">{num(Math.hypot(ox - ix, oy - iy), 1)} mm</text>
          <circle cx={px} cy={-py} r={2.2 * u} fill="none" stroke="var(--text-primary)" strokeWidth={0.9 * u} />
          <text x={px * 0.52} y={-py * 0.52 + 2 * u} textAnchor="middle">{num(fem.peak.value, 1)} kPa</text>
          <path d={`M${px * 0.64},${-py * 0.64}L${px * 0.96},${-py * 0.96}`} stroke="var(--text-primary)" strokeOpacity={0.6} strokeWidth={0.5 * u} />
        </g>
      )}
    </svg>
  );
}

/** `ghost` draws a starting point behind the current loop. */
export function PvPlot({ result, organ, ghost }: { result: Pick<BioResult, "pv" | "lung">; organ: "heart" | "lung"; ghost?: Pick<BioResult, "pv" | "lung"> }) {
  const { t, num } = useI18n();
  if (organ === "lung") {
    const l = result.lung;
    const vMax = Math.max(800, ...l.loop.map((q) => q.v), ...(ghost?.lung.loop ?? []).map((q) => q.v)) * 1.15;
    const pMax = Math.max(35, l.peak + 4, (ghost?.lung.peak ?? 0) + 4);
    return (
      <Plot
        className="h-full" mode="xy" alt={`${t.bio.pvLung}: ${t.bio.plateau} ${num(l.plateau, 1)} cmH₂O`} x={[0, pMax]} y={[0, vMax]} xLabel={t.bio.pressureCm} yLabel={t.bio.volume}
        series={[
          { label: t.bio.elastic, points: l.statics.map((q) => ({ x: q.p, y: q.v })), color: "#9CA3AF", width: 1.25, dash: "4 3" },
          ...(ghost ? [{ label: t.spaces.clinician.start, points: [...ghost.lung.loop, ghost.lung.loop[0]].map((q) => ({ x: q.p, y: q.v })), color: "var(--text-secondary)", width: 1.5, hover: false }] : []),
          { label: t.bio.pvLung, points: [...l.loop, l.loop[0]].map((q) => ({ x: q.p, y: q.v })), color: "var(--accent-teal)", digits: 0 },
        ]}
        legend={false} bands={[{ from: 30, to: Math.max(30, pMax) }]}
      >
        {(s) => <g><path d={`M${s.x(30)},${s.top}V${s.bottom}`} stroke="var(--alert-amber)" strokeDasharray="3 3" /><text x={s.x(30) - 4} y={s.top + 12} textAnchor="end">30 cmH₂O</text></g>}
      </Plot>
    );
  }
  const { pv } = result;
  const vMax = Math.max(170, pv.edv * 1.12, (ghost?.pv.edv ?? 0) * 1.12);
  const pMax = Math.max(140, ...pv.loop.map((q) => q.p), ...(ghost?.pv.loop ?? []).map((q) => q.p)) * 1.05;
  const slope = pv.esp / (pv.esv - pv.v0);
  const corner = Math.min(pMax, slope * (pv.esv - pv.v0) * 1.22);
  return (
    <Plot
      className="h-full" mode="xy" legend={false} alt={`${t.bio.pv}: ${t.bio.ef} ${num(pv.ef * 100)} %, ${t.bio.sv} ${num(pv.sv)} mL`} x={[0, vMax]} y={[0, pMax]} xLabel={t.bio.volume} yLabel={t.bio.pressureMmHg}
      series={[...(ghost ? [{ label: t.spaces.clinician.start, points: [...ghost.pv.loop, ghost.pv.loop[0]].map((q) => ({ x: q.v, y: q.p })), color: "var(--text-secondary)", width: 1.5, hover: false }] : []), { label: t.bio.organs.heart, points: [...pv.loop, pv.loop[0]].map((q) => ({ x: q.v, y: q.p })), color: "var(--accent-teal)", digits: 0 }]}
    >
      {(s) => {
        const end = { x: pv.v0 + corner / slope, y: corner };
        const ed = pv.edpvr.filter((q) => q.x <= vMax && q.y <= pMax);
        const tail = ed[ed.length - 1];
        return (
          <g fill="none" stroke="var(--text-secondary)" strokeDasharray="4 3">
            <path d={linePath([{ x: pv.v0, y: 0 }, end], s)} />
            <path d={linePath(ed, s)} />
            <text stroke="none" x={s.x(end.x) + 5} y={s.y(end.y) + 9}>{t.bio.espvr}</text>
            <text stroke="none" x={Math.min(s.right - 2, s.x(tail.x))} y={s.y(tail.y) - 6} textAnchor="end">{t.bio.edpvr}</text>
          </g>
        );
      }}
    </Plot>
  );
}

export function StressStrainPlot({ result, viscous = true }: { result: Pick<BioResult, "curve">; viscous?: boolean }) {
  const { t } = useI18n();
  const c = result.curve;
  const y = Math.max(...c.load.map((q) => q.y)) * 1.08;
  const floor = viscous ? Math.min(0, ...c.unload.map((q) => q.y)) * 1.15 : 0;
  return (
    <Plot
      className="h-full" alt={t.bio.curve} x={[0, c.load[c.load.length - 1].x]} y={[floor, y]} xDigits={3} xLabel={t.bio.strainAxis} yLabel={t.bio.stressAxis}
      series={[
        { label: t.bio.loading, points: c.load, color: "var(--accent-teal)" },
        ...(viscous ? [{ label: t.bio.unloading, points: c.unload, color: "#D5DAE1", width: 1.5 }, { label: t.bio.elastic, points: c.elastic, color: "#9CA3AF", width: 1, dash: "3 3" }] : []),
      ]}
    />
  );
}

export function PinnFit({ pinn }: { pinn: PinnResult }) {
  const { t } = useI18n();
  const all = [...pinn.truth, ...pinn.fit, ...pinn.data.map((d) => d.y)];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const m = (hi - lo) * 0.12;
  const pts = (v: number[]) => v.map((y, i) => ({ x: pinn.r[i], y }));
  return (
    <Plot
      className="h-full" alt={t.bio.pinnFit} x={[pinn.r[0], pinn.r[pinn.r.length - 1]]} y={[Math.max(0, lo - m), hi + m]} xLabel={t.bio.radius} yLabel={t.bio.displacement}
      series={[
        { label: t.bio.truth, points: pts(pinn.truth), color: "#9CA3AF", width: 1.5, dash: "4 3" },
        { label: t.bio.network, points: pts(pinn.fit), color: "var(--accent-teal)" },
        { label: t.bio.measured, points: pinn.data, color: "#D5DAE1", dots: true, hover: false },
      ]}
    />
  );
}

export function PinnLoss({ pinn }: { pinn: PinnResult }) {
  const { t } = useI18n();
  const v = pinn.history.flatMap((h) => [h.data, h.pde]).filter((q) => q > 0);
  return (
    <Plot
      className="h-full" logY alt={t.bio.pinnLoss} x={[0, pinn.history[pinn.history.length - 1].it]} y={[10 ** Math.floor(Math.log10(Math.min(...v))), 10 ** Math.ceil(Math.log10(Math.max(...v)))]} xDigits={0}
      xLabel={t.bio.iteration} yLabel="L"
      series={[
        { label: t.bio.dataLoss, points: pinn.history.map((h) => ({ x: h.it, y: h.data })), color: "var(--accent-teal)", digits: 5 },
        { label: t.bio.pdeLoss, points: pinn.history.map((h) => ({ x: h.it, y: h.pde })), color: "#D5DAE1", width: 1.5, digits: 5 },
      ]}
    />
  );
}

const Head = ({ children }: { children: string }) => <h3 className="truncate border-b px-3 py-2 text-xs font-semibold" title={children}>{children}</h3>;

export function BioViewport() {
  const { t, num } = useI18n();
  const result = useStore((s) => s.results.bio);
  const p = useStore((s) => s.params.bio);
  const mode = useStore((s) => s.viewMode);
  if (!result) return <div className="grid h-full min-h-80 place-items-center text-sm text-secondary">{t.copilot.waiting}</div>;
  const { fem, pinn } = result;
  const wait = <p className="grid h-full place-items-center p-6 text-center text-sm text-secondary">{t.bio.training}</p>;
  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-px bg-hairline max-lg:h-auto max-md:grid-cols-1">
      <div className="flex min-h-0 flex-col bg-panel">
        <Head>{p.organ === "heart" ? t.bio.mesh : t.bio.meshLung}</Head>
        <div className="relative min-h-0 flex-1 p-2 max-lg:aspect-square"><MeshView fem={fem} /></div>
        <div className="flex items-center gap-3 border-t px-3 py-2 text-2xs text-secondary">
          <span className="truncate">{t.bio.hoop}</span>
          <span className="num ml-auto">0</span>
          <span className="h-2 w-24 rounded-[2px]" style={{ background: `linear-gradient(to right, ${[0, 0.33, 0.67, 1].map(stressColor).join(",")})` }} />
          <span className="num text-primary">{num(fem.peak.value, 1)} kPa</span>
        </div>
      </div>
      <div className="grid min-h-0 grid-rows-2 gap-px max-lg:grid-rows-none">
        <div className="flex min-h-0 flex-col bg-panel max-lg:h-72">
          <Head>{mode === "secondary" ? t.bio.pinnFit : p.organ === "heart" ? t.bio.pv : t.bio.pvLung}</Head>
          <div className="min-h-0 flex-1 p-2">{mode === "secondary" ? (pinn ? <PinnFit pinn={pinn} /> : wait) : <PvPlot result={result} organ={p.organ} />}</div>
        </div>
        <div className="flex min-h-0 flex-col bg-panel max-lg:h-72">
          <Head>{mode === "secondary" ? t.bio.pinnLoss : t.bio.curve}</Head>
          <div className="min-h-0 flex-1 p-2">{mode === "secondary" ? (pinn ? <PinnLoss pinn={pinn} /> : wait) : <StressStrainPlot result={result} />}</div>
        </div>
      </div>
    </div>
  );
}
