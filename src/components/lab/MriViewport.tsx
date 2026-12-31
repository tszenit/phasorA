import { useMemo, useState, type ReactNode } from "react";
import { FOV_MM, N, type ReconMethod } from "../../engines/mri/types";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { cx, Segmented, useSize } from "../ui";
import { Plot } from "../charts/Plot";
import { displayMax, FULL_WINDOW, ImageCanvas, type WindowLevel } from "./ImageCanvas";

/** Square stage centred in whatever space the panel leaves. */
function Stage({ title, corner, children, overlay }: { title: string; corner?: ReactNode; children: ReactNode; overlay?: ReactNode }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const side = Math.max(0, Math.min(width, height || width));
  return (
    <figure className="m-0 flex min-h-0 min-w-0 flex-col bg-black">
      <figcaption className="flex h-9 shrink-0 items-center justify-between gap-2 border-b bg-panel px-3 max-lg:h-11">
        <span className="truncate text-xs font-semibold">{title}</span>
        {corner}
      </figcaption>
      <div ref={ref} className="relative min-h-0 flex-1 max-lg:aspect-square">
        <div className="absolute" style={{ width: side, height: side, left: (width - side) / 2, top: Math.max(0, ((height || side) - side) / 2) }}>
          {children}
          {overlay}
        </div>
      </div>
    </figure>
  );
}

function ScaleBar({ fov }: { fov: number }) {
  const mm = 50;
  return (
    <div className="pointer-events-none absolute right-[4%] bottom-[4%] flex flex-col items-end gap-1" style={{ width: `${(mm / fov) * 100}%` }}>
      <span className="num text-2xs text-primary">{mm} mm</span>
      <span className="h-1.5 w-full border-x border-b border-primary/80" />
    </div>
  );
}

/** Central row of the reference and the reconstruction: blur and noise read directly in millimetres. */
function Profile({ reference, image, fov, max, method }: { reference: Float32Array; image: Float32Array; fov: number; max: number; method: string }) {
  const { t } = useI18n();
  const row = (d: Float32Array) => Array.from({ length: N }, (_, i) => ({ x: (i * fov) / N, y: d[(N / 2) * N + i] / max }));
  return (
    <Plot className="h-full" alt={t.mri.profile} x={[0, fov]} y={[0, 1.15]} yTicks={2} xDigits={0} xLabel={t.mri.position} yLabel={t.mri.intensity}
      series={[{ label: t.mri.reference, points: row(reference), color: "#9CA3AF", width: 1.25 }, { label: method, points: row(image), color: "#38B2AC", width: 1.5 }]} />
  );
}

const Wait = ({ text }: { text: string }) => <div className="absolute inset-0 grid place-items-center p-6 text-center text-xs text-secondary">{text}</div>;

export function MriViewport() {
  const { t, num } = useI18n();
  const result = useStore((s) => s.results.mri);
  const method = useStore((s) => s.method);
  const setMethod = useStore((s) => s.setMethod);
  const level = useStore((s) => s.level);
  const mode = useStore((s) => s.viewMode);
  const errorMap = useStore((s) => s.errorMap) && level > 1;
  const [wl, setWl] = useState<WindowLevel>(FULL_WINDOW);
  const max = useMemo(() => (result ? displayMax(result.reference, result.params) : 1), [result?.reference, result?.params]);

  if (!result) return <div className="grid h-full min-h-80 place-items-center text-sm text-secondary">{t.mri.waiting}</div>;
  const p = result.params;
  const fov = FOV_MM[p.anatomy];
  const active = result.images[method];

  const numbers = (m: ReconMethod) => {
    const q = result.images[m]?.metrics;
    if (!q) return null;
    return (
      <dl className="num pointer-events-none absolute top-1.5 left-1.5 grid rounded-[3px] bg-black/55 px-1.5 py-1 grid-cols-[auto_auto] gap-x-2 text-2xs leading-[1.35] text-primary">
        <dt className="text-secondary">{t.mri.psnr}</dt><dd>{num(q.psnr, 1)} dB</dd>
        <dt className="text-secondary">{t.mri.ssim}</dt><dd>{num(q.ssim, 3)}</dd>
        {level > 1 && <><dt className="text-secondary">{t.mri.nrmse}</dt><dd>{num(q.nrmse, 3)}</dd><dt className="text-secondary">{t.mri.snr}</dt><dd>{num(q.snr, 1)}</dd></>}
      </dl>
    );
  };
  const view = (m: ReconMethod) => {
    const img = result.images[m];
    return img
      ? <ImageCanvas data={img.image} max={errorMap ? max / 5 : max} minus={errorMap ? result.reference : undefined} wl={wl} onWindow={errorMap ? undefined : setWl} alt={t.mri.imageAlt(t.mri.methods[m])} className="size-full" />
      : <Wait text={t.mri.waiting} />;
  };

  if (mode === "secondary") {
    return (
      <div className="grid h-full min-h-0 grid-cols-2 grid-rows-2 gap-px bg-hairline max-lg:h-auto max-lg:auto-rows-auto max-lg:grid-rows-none">
        <Stage title={t.mri.reference} overlay={<ScaleBar fov={fov} />}>
          <ImageCanvas data={result.reference} max={max} wl={wl} onWindow={setWl} alt={t.mri.imageAlt(t.mri.reference)} className="size-full" />
        </Stage>
        {(["zf", "cs", "ai"] as const).map((m) => (
          <Stage key={m} title={t.mri.methods[m]} corner={result.images[m] && <span className="num hidden text-2xs text-secondary sm:inline">{num(result.images[m].ms)} ms</span>} overlay={numbers(m)}>{view(m)}</Stage>
        ))}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-px bg-hairline max-md:grid-cols-1">
      <Stage
        title={level === 1 ? t.mri.recon : t.mri.methods[method]}
        corner={
          <Segmented dense label={t.mri.method} value={method} onChange={setMethod} className="-mr-1.5"
            options={(["zf", "cs", "ai"] as const).map((m) => ({ value: m, label: t.mri.methodsShort[m], title: t.mri.methods[m] }))} />
        }
        overlay={<>{active && numbers(method)}<ScaleBar fov={fov} /></>}
      >
        {view(method)}
      </Stage>
      <Stage
        title={t.mri.kspace}
        overlay={
          <dl className="num pointer-events-none absolute top-1.5 left-1.5 grid rounded-[3px] bg-black/55 px-1.5 py-1 grid-cols-[auto_auto] gap-x-2 text-2xs leading-[1.35] text-primary">
            <dt className="text-secondary">{t.mri.matrix}</dt><dd>{p.matrix}×{p.matrix}</dd>
            <dt className="text-secondary">R</dt><dd>{num(result.info.rEff, 1)}×</dd>
            <dt className={cx("text-secondary", level === 1 && "hidden")}>Δk</dt><dd className={cx(level === 1 && "hidden")}>{num(1000 / fov, 2)} m⁻¹</dd>
          </dl>
        }
      >
        <ImageCanvas data={result.kspace} max={1} alt={t.mri.kspaceAlt} className="size-full" />
      </Stage>
    </div>
    {level > 1 && active && (
      <div className="hidden h-52 shrink-0 flex-col border-t p-3 pb-2 lg:[@media(min-height:820px)]:flex">
        <h3 className="mb-1.5 text-xs font-semibold">{t.mri.profile}</h3>
        <div className="min-h-0 flex-1"><Profile reference={result.reference} image={active.image} fov={fov} max={max} method={t.mri.methods[method]} /></div>
      </div>
    )}
    </div>
  );
}
