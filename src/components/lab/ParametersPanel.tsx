import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { BIO_RANGE, DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, FIELD_OPTIONS, MATRIX_OPTIONS, mriRange, NEURO_RANGE, PROTOCOLS, type Protocol, type Range } from "../../data/parameters";
import type { MriParams } from "../../engines/mri/types";
import type { NeuroParams } from "../../engines/neuro/types";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { Field, Panel, Segmented, Slider, Stepper, Toggle } from "../ui";

function protocolOf(p: MriParams): Protocol | null {
  return (Object.keys(PROTOCOLS) as Protocol[]).find((k) => PROTOCOLS[k].anatomy.includes(p.anatomy) && Object.entries(PROTOCOLS[k].patch).every(([f, v]) => p[f as keyof MriParams] === v)) ?? null;
}

function MriControls() {
  const { t, lang } = useI18n();
  const p = useStore((s) => s.params.mri);
  const level = useStore((s) => s.level);
  const patch = useStore((s) => s.patch);
  const set = (q: Partial<MriParams>) => patch("mri", q);
  const protocols = (Object.keys(PROTOCOLS) as Protocol[]).filter((k) => PROTOCOLS[k].anatomy.includes(p.anatomy));
  const moving = p.motion !== "none";
  const kind = p.anatomy === "brain" ? "rigid" : "respiratory";
  const r = (k: Parameters<typeof mriRange>[0]) => mriRange(k, p.sequence);
  return (
    <>
      <Field label={t.mri.anatomy}>
        <Segmented fill label={t.mri.anatomy} value={p.anatomy} onChange={(anatomy) => set({ anatomy, ...PROTOCOLS[anatomy === "brain" ? "t2" : "cine"].patch, ...(anatomy === "cardiac" ? { slice: 8, trajectory: "radial" } : { slice: 5, trajectory: "poisson" }) })}
          options={(["brain", "cardiac"] as const).map((v) => ({ value: v, label: t.mri.anatomies[v] }))} />
      </Field>
      <Field label={t.mri.protocol}>
        <Segmented fill label={t.mri.protocol} value={protocolOf(p) ?? ("" as Protocol)} onChange={(k) => set(PROTOCOLS[k].patch)} options={protocols.map((v) => ({ value: v, label: t.mri.protocolsShort[v], title: t.mri.protocols[v] }))} />
      </Field>
      <Field label={t.mri.b0}>
        <Segmented fill label={t.mri.b0} value={p.b0} onChange={(b0) => set({ b0 })} options={FIELD_OPTIONS.map((v) => ({ value: v as number, label: <span className="num text-xs">{v.toLocaleString(lang)} T</span> }))} />
      </Field>
      <Slider label={level === 1 ? t.mri.rSimple : t.mri.r} range={r("r")} value={p.r} onChange={(v) => set({ r: v })} exact={level > 1} />
      {level > 1 && (
        <>
          <Field label={t.mri.sequence}>
            <Segmented fill label={t.mri.sequence} value={p.sequence} onChange={(sequence) => set(sequence === "se" ? { sequence, tr: 4000, te: 90 } : sequence === "gre" ? { sequence, tr: 400, te: 6, flip: 20 } : { sequence, tr: 4, flip: 60 })}
              options={(["se", "gre", "bssfp"] as const).map((v) => ({ value: v, label: t.mri.sequencesShort[v], title: t.mri.sequences[v] }))} />
          </Field>
          <Slider label={t.mri.tr} range={r("tr")} value={p.tr} onChange={(tr) => set({ tr })} />
          <Slider label={t.mri.te} range={r("te")} value={p.te} onChange={(te) => set({ te })} disabled={p.sequence === "bssfp"} hint={p.sequence === "bssfp" ? t.mri.bssfpTe : undefined} />
          {p.sequence !== "se" && <Slider label={t.mri.flip} range={r("flip")} value={p.flip} onChange={(flip) => set({ flip })} />}
          <Slider label={t.mri.slice} range={r("slice")} value={p.slice} onChange={(slice) => set({ slice })} />
          <Slider label={t.mri.averages} range={r("averages")} value={p.averages} onChange={(averages) => set({ averages })} />
          <Stepper label={t.mri.matrix} value={p.matrix} options={MATRIX_OPTIONS} onChange={(matrix) => set({ matrix })} format={(v) => `${v}²`} />
        </>
      )}
      <Field label={t.mri.trajectory}>
        <Segmented fill label={t.mri.trajectory} value={p.trajectory} onChange={(trajectory) => set({ trajectory })} options={(["cartesian", "poisson", "radial", "spiral"] as const).map((v) => ({ value: v, label: t.mri.trajectoriesShort[v], title: t.mri.trajectories[v] }))} />
      </Field>
      <Field label={t.mri.motion}>
        <Segmented fill label={t.mri.motion} value={p.motion} onChange={(motion) => set({ motion, ...(motion !== "none" && p.motionAmp < 1 ? { motionAmp: motion === "rigid" ? 6 : 12 } : {}) })} options={(["none", kind] as const).map((v) => ({ value: v, label: t.mri.motions[v] }))} />
      </Field>
      {moving && (
        <>
          <Slider label={t.mri.motionAmp} range={r("motionAmp")} value={p.motionAmp} onChange={(motionAmp) => set({ motionAmp })} exact={level > 1} />
          <Field label={t.mri.correction}>
            <Segmented fill label={t.mri.correction} value={p.correction} onChange={(correction) => set({ correction })} options={(["off", "gated", "nonrigid"] as const).map((v) => ({ value: v, label: t.mri.corrections[v], title: t.mri.corrections[v] }))} />
          </Field>
        </>
      )}
      {level > 1 && <Slider label={t.mri.lambda} range={r("lambda")} value={p.lambda} onChange={(lambda) => set({ lambda })} />}
    </>
  );
}

function NeuroControls() {
  const { t } = useI18n();
  const p = useStore((s) => s.params.neuro);
  const level = useStore((s) => s.level);
  const patch = useStore((s) => s.patch);
  const set = (q: Partial<NeuroParams>) => patch("neuro", q);
  const exact = level > 1;
  return (
    <>
      <Field label={t.neuro.intent}>
        <Segmented fill label={t.neuro.intent} value={p.intent} onChange={(intent) => set({ intent })} options={(["left", "right", "rest"] as const).map((v) => ({ value: v, label: t.neuro.targetsShort[v], title: t.neuro.targets[v] }))} />
      </Field>
      <Slider label={t.neuro.erd} range={NEURO_RANGE.erd} value={p.erd} onChange={(erd) => set({ erd })} exact={exact} />
      <Slider label={t.neuro.lowCut} range={NEURO_RANGE.lowCut} value={p.lowCut} onChange={(lowCut) => set({ lowCut })} exact={exact} />
      <Slider label={t.neuro.highCut} range={NEURO_RANGE.highCut} value={p.highCut} onChange={(highCut) => set({ highCut })} exact={exact} />
      <Field label={t.neuro.notch}>
        <Segmented fill label={t.neuro.notch} value={p.notch} onChange={(notch) => set({ notch })} options={([0, 50, 60] as const).map((v) => ({ value: v as NeuroParams["notch"], label: v ? <span className="num text-xs">{v} Hz</span> : t.neuro.notchOff }))} />
      </Field>
      <Slider label={t.neuro.eog} range={NEURO_RANGE.eog} value={p.eog} onChange={(eog) => set({ eog })} exact={exact} />
      <Slider label={t.neuro.emg} range={NEURO_RANGE.emg} value={p.emg} onChange={(emg) => set({ emg })} exact={exact} />
      <Toggle label={t.neuro.ica} checked={p.ica} onChange={(ica) => set({ ica })} />
    </>
  );
}

function BioControls() {
  const { t, num } = useI18n();
  const p = useStore((s) => s.params.bio);
  const level = useStore((s) => s.level);
  const patch = useStore((s) => s.patch);
  const control = (key: keyof typeof BIO_RANGE, label: string, extra: { display?: string } = {}) => (
    <Slider key={key} label={label} range={BIO_RANGE[key] as Range} value={p[key]} onChange={(v) => patch("bio", { [key]: v })} exact={level > 1} {...extra} />
  );
  return (
    <>
      <Field label={t.bio.organ}>
        <Segmented fill label={t.bio.organ} value={p.organ} onChange={(organ) => patch("bio", { organ })} options={(["heart", "lung"] as const).map((v) => ({ value: v, label: t.bio.organs[v] }))} />
      </Field>
      {p.organ === "heart" ? (
        <>
          {control("load", t.bio.load)}
          {control("contractility", t.bio.contractility)}
          {control("preload", t.bio.preload)}
        </>
      ) : (
        <>
          {control("vt", t.bio.vt)}
          {control("peep", t.bio.peep)}
          {control("rr", t.bio.rr)}
          {control("aeration", t.bio.aeration, { display: `${num(p.aeration * 100)} %` })}
        </>
      )}
      {control("modulus", t.bio.modulus)}
      {control("fiber", t.bio.fiber)}
      {level > 1 && (
        <>
          {control("viscosity", t.bio.viscosity)}
          {control("nu", t.bio.nu)}
          {control("logLambda", t.bio.lambda, { display: `10^${num(p.logLambda, 1)}` })}
        </>
      )}
    </>
  );
}

export function ParametersPanel({ className }: { className?: string }) {
  const { t } = useI18n();
  const d = useStore((s) => s.discipline);
  const patch = useStore((s) => s.patch);
  const title = d === "mri" ? t.panels.acquisition : d === "neuro" ? t.panels.filtering : t.panels.material;
  return (
    <Panel title={title} icon={<SlidersHorizontal size={14} />} className={className} bodyClassName="space-y-3 overflow-y-auto p-3"
      actions={<button type="button" title={t.actions.resetParams} aria-label={t.actions.resetParams} onClick={() => patch(d, d === "mri" ? DEFAULT_MRI : d === "neuro" ? DEFAULT_NEURO : DEFAULT_BIO, true)} className="grid size-7 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-lg:size-9"><RotateCcw size={13} /></button>}>
      {d === "mri" ? <MriControls /> : d === "neuro" ? <NeuroControls /> : <BioControls />}
    </Panel>
  );
}
