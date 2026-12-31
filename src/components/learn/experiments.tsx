import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { BIO_RANGE, mriRange, NEURO_RANGE } from "../../data/parameters";
import type { ExperimentId } from "../../data/lessons";
import { actionPotential, pvLoop } from "../../engines/biomech/cardio";
import { stressStrain } from "../../engines/biomech/material";
import type { BioParams, FemResult } from "../../engines/biomech/types";
import { magnitude } from "../../engines/mri/recon";
import { renderPhantom } from "../../engines/mri/phantom";
import { tissueSignal } from "../../engines/mri/signal";
import { relaxation } from "../../engines/mri/tissue";
import { N, type MriParams } from "../../engines/mri/types";
import type { NeuroParams } from "../../engines/neuro/types";
import { complexImage, plan } from "../../engines/shared/fft";
import { useI18n } from "../../i18n";
import { wilson } from "../../services/copilot";
import { useSandbox, useSweep } from "../../services/sandbox";
import type { Params } from "../../store/types";
import { Plot } from "../charts/Plot";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { MeshView, PinnFit, PvPlot, ringPoint, StressStrainPlot } from "../lab/BioViewport";
import { PsdPlot, Topography } from "../lab/NeuroViewport";
import { cx, Field, Readout, Segmented, Slider, Toggle } from "../ui";

interface Props<P> { p: P; set: (patch: Partial<P>) => void }

const Controls = ({ children }: { children: ReactNode }) => <div className="grid gap-x-6 gap-y-3 border-t p-4 sm:grid-cols-2">{children}</div>;
const Facts = ({ children }: { children: ReactNode }) => <dl className="grid gap-x-6 border-t px-4 py-2 sm:grid-cols-2">{children}</dl>;
const Chart = ({ children, busy }: { children: ReactNode; busy?: boolean }) => <div className={cx("h-72 p-3 transition-opacity duration-200", busy && "opacity-60")}>{children}</div>;

function Pair({ left, right, busy }: { left: [string, ReactNode]; right: [string, ReactNode]; busy?: boolean }) {
  return (
    <div className={cx("grid grid-cols-2 gap-px bg-hairline transition-opacity duration-200", busy && "opacity-70")}>
      {[left, right].map(([title, node]) => (
        <figure key={title} className="m-0 bg-panel">
          <figcaption className="truncate border-b px-3 py-2 text-xs font-medium" title={title}>{title}</figcaption>
          <div className="aspect-square bg-black">{node}</div>
        </figure>
      ))}
    </div>
  );
}

function KSpace({ p, set }: Props<MriParams>) {
  const { t, num } = useI18n();
  const [percent, setPercent] = useState(12);
  const [edges, setEdges] = useState(false);
  const base = useMemo(() => {
    const image = renderPhantom(p);
    return { reference: magnitude(image), k: plan(N).forward2(image) };
  }, [p.anatomy, p.sequence, p.b0, p.tr, p.te, p.flip]);
  const shown = useDeferredValue(percent);
  const out = useMemo(() => {
    const radius = (shown / 100) * (N / 2) * (shown >= 100 ? 1.5 : 1);
    const kept = complexImage(N * N);
    const view = new Float32Array(N * N);
    let top = 0;
    for (let i = 0; i < N * N; i++) top = Math.max(top, Math.hypot(base.k.re[i], base.k.im[i]));
    for (let i = 0; i < N * N; i++) {
      const inside = Math.hypot((i % N) - N / 2, Math.floor(i / N) - N / 2) <= radius;
      const v = Math.max(0, 1 + Math.log10(Math.hypot(base.k.re[i], base.k.im[i]) / top + 1e-9) / 4.5);
      if (inside !== edges) {
        kept.re[i] = base.k.re[i];
        kept.im[i] = base.k.im[i];
        view[i] = v;
      } else view[i] = v * 0.16;
    }
    return { view, image: magnitude(plan(N).inverse2(kept)) };
  }, [base, shown, edges]);
  return (
    <>
      <Pair
        left={[t.mri.kspace, <ImageCanvas data={out.view} max={1} alt={t.mri.kspace} className="size-full" />]}
        right={[t.mri.recon, <ImageCanvas data={out.image} max={displayMax(edges ? out.image : base.reference, p)} alt={t.mri.recon} className="size-full" />]}
      />
      <Controls>
        <Slider label={t.experiments.kept} range={{ min: 2, max: 100, step: 1, digits: 0, unit: "%" }} value={percent} exact={false} display={num(percent)}
          onChange={(v) => { setPercent(v); set({ matrix: Math.round((v / 100) * N) }); }} />
        <Field label={t.experiments.keep}>
          <Segmented fill label={t.experiments.keep} value={edges ? "edges" : "centre"} onChange={(v) => setEdges(v === "edges")} options={(["centre", "edges"] as const).map((v) => ({ value: v, label: t.experiments[v] }))} />
        </Field>
      </Controls>
    </>
  );
}

function Speed({ p, set }: Props<MriParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "mri", params: p, methods: ["zf"], fast: true });
  const a = parts?.acquisition;
  const image = parts?.images[0];
  return (
    <>
      <Pair busy={busy}
        left={[t.mri.kspace, a && <ImageCanvas data={a.kspace} max={1} alt={t.mri.kspace} className="size-full" />]}
        right={[t.mri.recon, a && image && <ImageCanvas data={image.image} max={displayMax(a.reference, p)} alt={t.mri.recon} className="size-full" />]}
      />
      <Controls>
        <Slider label={t.mri.rSimple} range={mriRange("r", p.sequence)} value={p.r} exact={false} onChange={(r) => set({ r })} />
        <Field label={t.mri.trajectory}>
          <Segmented fill label={t.mri.trajectory} value={p.trajectory} onChange={(trajectory) => set({ trajectory })} options={([["cartesian", "regular"], ["poisson", "random"], ["radial", "radial"]] as const).map(([v, k]) => ({ value: v as MriParams["trajectory"], label: t.experiments[k], title: t.experiments[k] }))} />
        </Field>
      </Controls>
      <Facts>
        <Readout label={t.experiments.duration} value={a ? num(100 / a.info.rEff) : "–"} unit="%" />
        <Readout label={t.mri.ssim} value={image ? num(image.metrics.ssim, 3) : "–"} />
      </Facts>
    </>
  );
}

function Contrast({ p, set }: Props<MriParams>) {
  const { t, num, lang } = useI18n();
  const signal = (tissue: "gm" | "wm" | "csf", te: number) => tissueSignal({ ...p, te }, tissue);
  const tes = Array.from({ length: 90 }, (_, i) => 12 + (188 * i) / 89).filter((te) => te <= p.tr - 12);
  const line = (tissue: "gm" | "wm" | "csf") => tes.map((x) => ({ x, y: signal(tissue, x) }));
  const image = useMemo(() => magnitude(renderPhantom(p)), [p]);
  const top = Math.max(...(["gm", "wm", "csf"] as const).map((k) => signal(k, 12)));
  return (
    <>
      <div className="grid gap-px bg-hairline sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="h-72 bg-panel p-3">
          <Plot className="h-full" alt={t.experiments.signal} x={[0, 200]} y={[0, top * 1.05]} xDigits={0} xLabel={`${t.mri.te} (ms)`} yLabel={t.experiments.signal}
            series={[
              { label: t.experiments.grey, points: line("gm"), color: "#38B2AC", digits: 3 },
              { label: t.experiments.white, points: line("wm"), color: "#F3F4F6", digits: 3 },
              { label: t.experiments.csf, points: line("csf"), color: "#9CA3AF", width: 1.5, dash: "4 3", digits: 3 },
            ]}>
            {(s) => <path d={`M${s.x(p.te)},${s.top}V${s.bottom}`} stroke="var(--text-secondary)" strokeDasharray="2 3" />}
          </Plot>
        </div>
        <div className="aspect-square bg-black sm:aspect-auto sm:h-72"><ImageCanvas data={image} max={displayMax(image, p)} alt={t.mri.recon} className="size-full object-contain" /></div>
      </div>
      <Controls>
        <Slider label={t.mri.tr} range={mriRange("tr", "se")} value={p.tr} onChange={(tr) => set({ tr })} />
        <Slider label={t.mri.te} range={mriRange("te", "se")} value={p.te} onChange={(te) => set({ te })} />
        <Field label={t.mri.b0}>
          <Segmented fill label={t.mri.b0} value={p.b0} onChange={(b0) => set({ b0 })} options={[0.55, 1.5, 3].map((v) => ({ value: v, label: <span className="num text-xs">{v.toLocaleString(lang)} T</span> }))} />
        </Field>
      </Controls>
      <Facts>
        <Readout label={t.experiments.difference} value={num(signal("gm", p.te) - signal("wm", p.te), 3)} unit="M₀" />
        <Readout label="T1" value={`${num(relaxation("gm", p.b0).t1)} / ${num(relaxation("wm", p.b0).t1)}`} unit="ms" hint={`${t.experiments.grey} / ${t.experiments.white}`} />
      </Facts>
    </>
  );
}

const LAMBDAS = [0.0003, 0.001, 0.003, 0.008, 0.02, 0.05, 0.1];
function Sparsity({ p, set }: Props<MriParams>) {
  const { t, num, lang } = useI18n();
  const { parts, busy } = useSweep(LAMBDAS.map((lambda) => ({ kind: "mri" as const, params: { ...p, lambda }, methods: ["cs" as const], fast: true })));
  const points = parts.flatMap((q, i) => (q?.images[0] ? [{ x: Math.log10(LAMBDAS[i]), y: q.images[0].metrics.nrmse * 100, i }] : []));
  const best = points.length ? points.reduce((a, b) => (b.y < a.y ? b : a)) : null;
  const near = LAMBDAS.reduce((a, b, i) => (Math.abs(Math.log(b / p.lambda)) < Math.abs(Math.log(LAMBDAS[a] / p.lambda)) ? i : a), 0);
  const shown = parts[near];
  const top = Math.max(10, ...points.map((q) => q.y)) * 1.1;
  return (
    <>
      <div className="grid gap-px bg-hairline sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className={cx("h-72 bg-panel p-3 transition-opacity duration-200", busy && "opacity-70")}>
          <Plot className="h-full" legend={false} alt={t.experiments.sweep} x={[-3.6, -0.9]} y={[0, top]} xLabel="log₁₀ λ" yLabel="NRMSE (%)" xDigits={1}
            series={[{ label: "NRMSE", points, color: "#38B2AC", digits: 1 }]}>
            {(s) => (
              <g>
                <path d={`M${s.x(Math.log10(p.lambda))},${s.top}V${s.bottom}`} stroke="var(--text-secondary)" strokeDasharray="2 3" />
                {points.map((q) => <circle key={q.i} cx={s.x(q.x)} cy={s.y(q.y)} r={q === best ? 5 : 3} fill={q === best ? "var(--text-primary)" : "var(--accent-teal)"} stroke="var(--bg-panel)" strokeWidth={2} />)}
              </g>
            )}
          </Plot>
        </div>
        <div className="aspect-square bg-black sm:aspect-auto sm:h-72">{shown?.acquisition && shown.images[0] && <ImageCanvas data={shown.images[0].image} max={displayMax(shown.acquisition.reference, p)} alt={t.mri.methods.cs} className="size-full object-contain" />}</div>
      </div>
      <Controls>
        <Slider label={t.mri.lambda} range={mriRange("lambda", p.sequence)} value={p.lambda} onChange={(lambda) => set({ lambda })} />
        <Slider label={t.mri.r} range={mriRange("r", p.sequence)} value={p.r} onChange={(r) => set({ r })} />
        <Field label={t.experiments.field}>
          <Segmented fill label={t.experiments.field} value={p.b0} onChange={(b0) => set({ b0 })} options={[0.55, 1.5, 3].map((v) => ({ value: v, label: <span className="num text-xs">{v.toLocaleString(lang)} T</span> }))} />
        </Field>
      </Controls>
      <Facts>
        <Readout label={t.experiments.best} value={busy || !best ? t.experiments.measuring : num(LAMBDAS[best.i], 4)} />
        <Readout label={t.mri.ssim} value={shown?.images[0] ? num(shown.images[0].metrics.ssim, 3) : "–"} />
      </Facts>
    </>
  );
}

function Rhythm({ p, set }: Props<NeuroParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "neuro", params: p });
  const r = parts?.neuro?.result;
  return (
    <>
      <Chart busy={busy}>{r && <PsdPlot result={r} showRaw={false} />}</Chart>
      <Controls>
        <Slider label={t.neuro.erd} range={NEURO_RANGE.erd} value={p.erd} exact={false} onChange={(erd) => set({ erd })} />
        <Field label={t.neuro.intent}>
          <Segmented fill label={t.neuro.intent} value={p.intent} onChange={(intent) => set({ intent })} options={(["left", "right", "rest"] as const).map((v) => ({ value: v, label: t.neuro.targets[v], title: t.neuro.targets[v] }))} />
        </Field>
      </Controls>
      <Facts><Readout label={t.neuro.accuracy} value={r ? num(r.decoder.accuracy * 100) : "–"} unit="%" /></Facts>
    </>
  );
}

function FilterLab({ p, set }: Props<NeuroParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "neuro", params: p });
  const r = parts?.neuro?.result;
  return (
    <>
      <Chart busy={busy}>{r && <PsdPlot result={r} />}</Chart>
      <Controls>
        <Slider label={t.neuro.lowCut} range={{ ...NEURO_RANGE.lowCut, max: 20 }} value={p.lowCut} exact={false} onChange={(lowCut) => set({ lowCut })} />
        <Slider label={t.neuro.highCut} range={NEURO_RANGE.highCut} value={p.highCut} exact={false} onChange={(highCut) => set({ highCut })} />
        <Field label={t.neuro.notch}>
          <Segmented fill label={t.neuro.notch} value={p.notch} onChange={(notch) => set({ notch })} options={([0, 50, 60] as const).map((v) => ({ value: v as NeuroParams["notch"], label: v ? <span className="num text-xs">{v} Hz</span> : t.neuro.notchOff }))} />
        </Field>
      </Controls>
      <Facts>
        <Readout label={t.neuro.mu} value={r ? num(r.bands.mu, 1) : "–"} unit="µV²" />
        <Readout label={t.neuro.snr} value={r ? num(r.snrMean, 1) : "–"} unit="dB" />
      </Facts>
    </>
  );
}

function Unmix({ p, set }: Props<NeuroParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "neuro", params: p });
  const r = parts?.neuro?.result;
  return (
    <>
      <div className={cx("min-h-72 p-4 transition-opacity duration-200", busy && "opacity-60")}>
        {r && r.topographies.length > 0 ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] justify-items-center gap-3">
            {r.topographies.map((w, k) => {
              const out = r.excluded.find((e) => e.index === k);
              return (
                <li key={k} className="flex flex-col items-center text-center">
                  <Topography weights={w} size={76} />
                  <span className={cx("mt-1 text-2xs", out ? "text-[#F0A23B]" : "text-secondary")}><span className="num">IC {k}</span> · {out ? t.neuro[out.kind] : t.neuro.kept}</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="grid min-h-64 place-items-center text-sm text-secondary">{r ? t.neuro.componentsOff : t.experiments.measuring}</p>}
      </div>
      <Controls>
        <Slider label={t.neuro.eog} range={NEURO_RANGE.eog} value={p.eog} onChange={(eog) => set({ eog })} />
        <Slider label={t.neuro.emg} range={NEURO_RANGE.emg} value={p.emg} onChange={(emg) => set({ emg })} />
        <Toggle label={t.neuro.ica} checked={p.ica} onChange={(ica) => set({ ica })} />
      </Controls>
      <Facts>
        <Readout label={t.neuro.snr} value={r ? num(r.snrMean, 1) : "–"} unit="dB" />
        <Readout label={t.neuro.excluded} value={r?.excluded.length ? r.excluded.map((e) => `IC ${e.index}`).join(", ") : t.neuro.none} />
      </Facts>
    </>
  );
}

const ERDS = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
function Trust({ p, set }: Props<NeuroParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSweep(ERDS.map((erd) => ({ kind: "neuro" as const, params: { ...p, erd } })));
  const points = parts.flatMap((q, i) => {
    const d = q?.neuro?.result.decoder;
    if (!d) return [];
    const [lo, hi] = wilson(d.accuracy, d.trials);
    return [{ x: ERDS[i], y: d.accuracy * 100, lo: lo * 100, hi: hi * 100, i }];
  });
  const near = ERDS.reduce((a, b, i) => (Math.abs(b - p.erd) < Math.abs(ERDS[a] - p.erd) ? i : a), 0);
  const mine = points.find((q) => q.i === near);
  return (
    <>
      <Chart busy={busy && points.length < ERDS.length}>
        <Plot className="h-full" legend={false} alt={t.experiments.sweepAccuracy} x={[-0.05, 0.95]} y={[0, 100]} xLabel={t.neuro.erd} yLabel={t.experiments.accuracyAxis} xDigits={2} series={[{ label: t.neuro.accuracy, points, color: "#38B2AC", digits: 0 }]}>
          {(s) => (
            <g>
              <path d={`M${s.left},${s.y(100 / 3)}H${s.right}`} stroke="var(--text-secondary)" strokeDasharray="4 3" />
              <text x={s.right - 4} y={s.y(100 / 3) + 13} textAnchor="end">{t.experiments.chance}</text>
              {points.map((q) => (
                <g key={q.i} stroke={q.i === near ? "var(--text-primary)" : "var(--accent-teal)"}>
                  <path d={`M${s.x(q.x)},${s.y(q.lo)}V${s.y(q.hi)}M${s.x(q.x) - 4},${s.y(q.lo)}h8M${s.x(q.x) - 4},${s.y(q.hi)}h8`} />
                  <circle cx={s.x(q.x)} cy={s.y(q.y)} r={4} fill={q.i === near ? "var(--text-primary)" : "var(--accent-teal)"} stroke="var(--bg-panel)" strokeWidth={2} />
                </g>
              ))}
            </g>
          )}
        </Plot>
      </Chart>
      <Controls>
        <Slider label={t.neuro.erd} range={{ ...NEURO_RANGE.erd, step: 0.15 }} value={p.erd} onChange={(erd) => set({ erd })} exact={false} />
        <Toggle label={t.neuro.ica} checked={p.ica} onChange={(ica) => set({ ica })} />
      </Controls>
      <Facts>
        <Readout label={t.neuro.accuracy} value={mine ? num(mine.y) : "–"} unit="%" />
        <Readout label={t.experiments.interval} value={mine ? `${num(mine.lo)}–${num(mine.hi)}` : "–"} unit="%" />
      </Facts>
    </>
  );
}

function Pump({ p, set }: Props<BioParams>) {
  const { t, num } = useI18n();
  const pv = useMemo(() => pvLoop(p), [p]);
  return (
    <>
      <Chart><PvPlot result={{ pv } as Parameters<typeof PvPlot>[0]["result"]} organ="heart" /></Chart>
      <Controls>
        <Slider label={t.bio.contractility} range={BIO_RANGE.contractility} value={p.contractility} exact={false} onChange={(contractility) => set({ contractility })} />
        <Slider label={t.bio.preload} range={BIO_RANGE.preload} value={p.preload} exact={false} onChange={(preload) => set({ preload })} />
      </Controls>
      <Facts>
        <Readout label={t.bio.ef} value={num(pv.ef * 100)} unit="%" tone={pv.ef < 0.45 ? "warn" : undefined} />
        <Readout label={t.bio.sv} value={num(pv.sv)} unit="mL" />
      </Facts>
    </>
  );
}

function TissueLab({ p, set }: Props<BioParams>) {
  const { t, num } = useI18n();
  const curve = useMemo(() => stressStrain(p), [p]);
  const ap = useMemo(() => actionPotential(p), [p]);
  return (
    <>
      <Chart><StressStrainPlot result={{ curve }} /></Chart>
      <Controls>
        <Slider label={t.bio.fiber} range={BIO_RANGE.fiber} value={p.fiber} exact={false} onChange={(fiber) => set({ fiber })} />
        <Slider label={t.bio.modulus} range={BIO_RANGE.modulus} value={p.modulus} exact={false} onChange={(modulus) => set({ modulus })} />
        <Slider label={t.bio.viscosity} range={BIO_RANGE.viscosity} value={p.viscosity} exact={false} onChange={(viscosity) => set({ viscosity })} />
      </Controls>
      <Facts>
        <Readout label={t.bio.peak} value={num(Math.max(...curve.load.map((q) => q.y)), 1)} unit="kPa" />
        <Readout label={t.bio.cv} value={num(ap.cv, 2)} unit="m/s" />
      </Facts>
    </>
  );
}

const innerRadius = (f: FemResult) => {
  let sum = 0;
  for (let k = 0; k < f.nTheta; k++) sum += Math.hypot(...ringPoint(f, f.x, k, 0));
  return sum / f.nTheta;
};
function Wall({ p, set }: Props<BioParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "bio", params: p, inverse: false, fast: false });
  const fem = parts?.bio?.result.fem;
  const mean = fem ? (fem.reached * innerRadius(fem)) / fem.wall[1] : 0;
  return (
    <>
      <div className={cx("h-80 p-3 transition-opacity duration-200", busy && "opacity-60")}>{fem && <MeshView fem={fem} />}</div>
      <Controls>
        <Slider label={t.bio.load} range={BIO_RANGE.load} value={p.load} onChange={(load) => set({ load })} />
        <Slider label={t.bio.modulus} range={BIO_RANGE.modulus} value={p.modulus} onChange={(modulus) => set({ modulus })} />
      </Controls>
      <Facts>
        <Readout label={t.experiments.laplace} value={fem ? num(mean, 1) : "–"} unit="kPa" />
        <Readout label={t.bio.peak} value={fem ? num(fem.peak.value, 1) : "–"} unit="kPa" />
        <Readout label={t.experiments.ratio} value={fem ? num(fem.peak.value / mean, 2) : "–"} unit="×" />
      </Facts>
    </>
  );
}

function PinnLab({ p, set }: Props<BioParams>) {
  const { t, num } = useI18n();
  const { parts, busy } = useSandbox({ kind: "bio", params: p, inverse: true, fast: false });
  const r = parts?.pinn?.result;
  return (
    <>
      <Chart busy={busy}>{r && <PinnFit pinn={r} />}</Chart>
      <Controls>
        <Slider label={t.bio.lambda} range={BIO_RANGE.logLambda} value={p.logLambda} onChange={(logLambda) => set({ logLambda })} display={`10^${num(p.logLambda, 1)}`} />
        <Slider label={t.bio.modulus} range={BIO_RANGE.modulus} value={p.modulus} onChange={(modulus) => set({ modulus })} />
      </Controls>
      <Facts>
        <Readout label={t.experiments.stiffness} value={r ? `${num(r.eHat, 1)} / ${num(p.modulus)}` : "–"} unit="kPa" tone={r && Math.abs(r.eHat / p.modulus - 1) > 0.15 ? "warn" : undefined} />
        <Readout label={t.experiments.physicsLoss} value={r ? r.history[r.history.length - 1].pde.toExponential(1) : "–"} />
      </Facts>
    </>
  );
}

const VIEWS = { kspace: KSpace, speed: Speed, contrast: Contrast, sparsity: Sparsity, rhythm: Rhythm, filter: FilterLab, ica: Unmix, decoder: Trust, pump: Pump, tissue: TissueLab, wall: Wall, pinn: PinnLab } as unknown as Record<ExperimentId, (props: Props<Params[keyof Params]>) => ReactNode>;

export function Experiment({ id, p, set }: { id: ExperimentId } & Props<Params[keyof Params]>) {
  const View = VIEWS[id];
  return <View p={p} set={set} />;
}
