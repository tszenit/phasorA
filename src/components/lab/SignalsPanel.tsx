import { Activity } from "lucide-react";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { Plot } from "../charts/Plot";
import { Panel, Readout } from "../ui";
import { PulseDiagram } from "./PulseDiagram";

function MriSignals() {
  const { t, num } = useI18n();
  const p = useStore((s) => s.params.mri);
  const result = useStore((s) => s.results.mri);
  const level = useStore((s) => s.level);
  const moving = p.motion !== "none" && (result?.trace.length ?? 0) > 0;
  const top = Math.max(1, ...(result?.trace.map((q) => Math.abs(q.mm)) ?? [1]));
  const low = Math.min(0, ...(result?.trace.map((q) => q.mm) ?? [0]));
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto p-3">
      <div className="min-h-44 flex-[2] max-lg:h-64 max-lg:flex-none"><PulseDiagram params={p} detailed={level > 1} /></div>
      {moving && result && (
        <div className="flex min-h-28 flex-1 flex-col border-t pt-2 max-lg:h-40 max-lg:flex-none">
          <h3 className="text-2xs text-secondary">{t.mri.motionTrace}</h3>
          <Plot className="min-h-0 flex-1" alt={t.mri.motionTrace} x={[0, result.info.scanTime]} y={[low * 1.1, top * 1.1]} xLabel={t.bio.airwayTime} yLabel="mm" yTicks={2} legend={false}
            series={[{ label: t.mri.motion, points: result.trace.map((q) => ({ x: q.t * result.info.scanTime, y: q.mm })), color: "#38B2AC", width: 1.5 }]} />
        </div>
      )}
      {result && (
        <dl className="shrink-0 border-t pt-1">
          <Readout label={t.mri.scanTime} value={result.info.scanTime >= 60 ? `${Math.floor(result.info.scanTime / 60)}:${String(Math.round(result.info.scanTime % 60)).padStart(2, "0")}` : num(result.info.scanTime, 1)} unit={result.info.scanTime >= 60 ? "min" : "s"} />
          <Readout label={t.mri.rEff} value={num(result.info.rEff, 1)} unit="×" />
          <Readout label={t.mri.thermal} value={num(result.info.thermalSnr, 1)} tone={result.info.thermalSnr < 5 ? "warn" : undefined} />
          {p.motion !== "none" && p.correction === "gated" && <Readout label={t.mri.gate} value={num(result.info.gateEfficiency * 100)} unit="%" tone={result.info.gateEfficiency < 0.65 ? "warn" : undefined} />}
        </dl>
      )}
    </div>
  );
}

function NeuroSignals() {
  const { t, num } = useI18n();
  const r = useStore((s) => s.results.neuro);
  if (!r) return null;
  const db = r.snr.map((q) => q.db);
  const y: [number, number] = [Math.min(0, Math.floor(Math.min(...db) / 5) * 5), Math.max(25, Math.ceil(Math.max(...db) / 5) * 5)];
  return (
    <div className="flex h-full min-h-0 flex-col p-3">
      <Plot className="min-h-0 flex-1 max-lg:h-44 max-lg:flex-none" legend={false} alt={t.panels.telemetry} x={[0, r.snr[r.snr.length - 1].t]} y={y} xLabel={t.neuro.time} yLabel={t.neuro.snrAxis}
        series={[{ label: t.neuro.snr, points: r.snr.map((q) => ({ x: q.t, y: q.db })), color: "#38B2AC" }]} />
      <dl className="mt-2 shrink-0 border-t pt-1">
        <Readout label={t.neuro.snr} value={num(r.snrMean, 1)} unit="dB" tone={r.snrMean < 8 ? "warn" : undefined} />
        <Readout label={t.neuro.mu} value={num(r.bands.mu, 1)} unit="µV²" />
        <Readout label={t.neuro.beta} value={num(r.bands.beta, 1)} unit="µV²" />
        <Readout label={t.neuro.accuracy} value={num(r.decoder.accuracy * 100)} unit="%" hint={t.neuro.accuracyHint(r.decoder.trials)} tone={r.decoder.accuracy < 0.5 ? "warn" : undefined} />
        <Readout label={t.neuro.excluded} value={r.excluded.length ? r.excluded.map((e) => `IC ${e.index} (${t.neuro[e.kind]})`).join(", ") : t.neuro.none} />
      </dl>
    </div>
  );
}

function BioSignals() {
  const { t, num } = useI18n();
  const r = useStore((s) => s.results.bio);
  const p = useStore((s) => s.params.bio);
  if (!r) return null;
  if (p.organ === "lung") {
    const l = r.lung;
    return (
      <div className="flex h-full min-h-0 flex-col p-3">
        <Plot className="min-h-0 flex-1 max-lg:h-48 max-lg:flex-none" legend={false} alt={t.panels.airway} x={[0, l.wave[l.wave.length - 1].t]} y={[0, Math.max(35, l.peak * 1.1)]} xLabel={t.bio.airwayTime} yLabel="cmH₂O" xDigits={2}
          series={[{ label: t.panels.airway, points: l.wave.map((q) => ({ x: q.t, y: q.p })), color: "#38B2AC" }]}>
          {(s) => <g><path d={`M${s.left},${s.y(l.plateau)}H${s.right}`} stroke="var(--text-secondary)" strokeDasharray="3 3" /><text x={s.right - 4} y={s.y(l.plateau) - 4} textAnchor="end">{num(l.plateau, 1)}</text></g>}
        </Plot>
        <dl className="mt-2 shrink-0 border-t pt-1">
          <Readout label={t.bio.plateau} value={num(l.plateau, 1)} unit="cmH₂O" tone={l.plateau > 30 ? "warn" : undefined} />
          <Readout label={t.bio.driving} value={num(l.driving, 1)} unit="cmH₂O" tone={l.driving > 15 ? "warn" : undefined} />
          <Readout label={t.bio.compliance} value={num(l.compliance)} unit="mL/cmH₂O" />
          <Readout label={t.bio.lungStrain} value={num(l.strain, 2)} tone={l.strain > 1.5 ? "warn" : undefined} />
          <Readout label={t.bio.power} value={num(l.power, 1)} unit="J/min" tone={l.power > 17 ? "warn" : undefined} />
          {r.pinn && <Readout label={t.bio.estimate} value={`${num(r.pinn.eHat, 1)} / ${num(p.modulus)}`} unit="kPa" />}
        </dl>
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col p-3">
      <Plot className="min-h-0 flex-1 max-lg:h-52 max-lg:flex-none" alt={t.bio.ap} x={[0, 500]} y={[-95, 40]} xLabel={t.bio.timeMs} yLabel="mV" xDigits={0} yTicks={3}
        series={[
          { label: t.bio.proximal, points: r.ap.trace.map((q) => ({ x: q.t, y: q.mv })), color: "#38B2AC", digits: 0 },
          { label: t.bio.distal, points: r.ap.distal.map((q) => ({ x: q.t, y: q.mv })), color: "#D5DAE1", width: 1.25, dash: "4 3", digits: 0 },
        ]} />
      <dl className="mt-2 shrink-0 border-t pt-1">
        <Readout label={t.bio.cv} value={num(r.ap.cv, 2)} unit="m/s" />
        <Readout label={t.bio.apd} value={num(r.ap.apd90)} unit="ms" />
        <Readout label={t.bio.ef} value={num(r.pv.ef * 100)} unit="%" tone={r.pv.ef < 0.45 ? "warn" : undefined} />
        <Readout label={t.bio.sv} value={num(r.pv.sv)} unit="mL" />
        {r.pinn && <Readout label={t.bio.estimate} value={`${num(r.pinn.eHat, 1)} / ${num(p.modulus)}`} unit="kPa" tone={Math.abs(r.pinn.eHat / p.modulus - 1) > 0.15 ? "warn" : undefined} />}
      </dl>
    </div>
  );
}

export function SignalsPanel({ className }: { className?: string }) {
  const { t } = useI18n();
  const d = useStore((s) => s.discipline);
  const organ = useStore((s) => s.params.bio.organ);
  const title = d === "mri" ? t.panels.pulse : d === "neuro" ? t.panels.telemetry : organ === "heart" ? t.panels.membrane : t.panels.airway;
  return (
    <Panel title={title} icon={<Activity size={14} />} className={className}>
      {d === "mri" ? <MriSignals /> : d === "neuro" ? <NeuroSignals /> : <BioSignals />}
    </Panel>
  );
}
