import { useMemo } from "react";
import bench from "../../data/bench.json";
import { DEFAULT_BIO, DEFAULT_MRI, normalizeBio, normalizeMri, ORGAN_PATCH } from "../../data/parameters";
import type { Profile } from "../../data/profiles";
import type { Job } from "../../engines/execute";
import type { BenchCase } from "../../engines/mri/bench";
import { useI18n } from "../../i18n";
import { useSweep, type Parts } from "../../services/sandbox";
import { Plot } from "../charts/Plot";
import { headJob } from "../home/PatientHome";
import { PvPlot } from "../lab/BioViewport";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";

const faulty = (bench.cases as unknown as BenchCase[]).find((c) => c.diagnosis === "aliasing" && c.family === "brain_t1") ?? (bench.cases[0] as unknown as BenchCase);
const RS = [1, 2, 3, 4, 5.5, 7];
const lung = normalizeBio({ ...DEFAULT_BIO, ...ORGAN_PATCH.lung, organ: "lung", aeration: 0.45, vt: 8, peep: 5 });
const JOBS: Record<Profile, Job[]> = {
  patient: [headJob(0), headJob(6)],
  student: [{ kind: "mri", params: faulty.params, methods: ["cs"], fast: true }],
  clinician: [{ kind: "bio", params: lung, inverse: false, fast: true }],
  researcher: RS.map((r) => ({ kind: "mri", params: normalizeMri({ ...DEFAULT_MRI, r }), methods: ["cs"], fast: true })),
};

/** What the space does, computed on the spot rather than pictured. */
export function Preview({ space }: { space: Profile }) {
  const { t } = useI18n();
  const jobs = useMemo(() => JOBS[space], [space]);
  const { parts } = useSweep(jobs);
  const label = t.spaces.space.items[space].picture;
  const image = (p: Parts | undefined, params = DEFAULT_MRI) => (p?.images[0] && p.acquisition ? <ImageCanvas data={p.images[0].image} max={displayMax(p.acquisition.reference, params)} alt={label} className="size-full object-cover" /> : <div className="size-full" />);
  if (space === "patient") return <div className="grid h-full grid-cols-2 gap-px bg-black">{[0, 1].map((i) => <div key={i} className="min-w-0 overflow-hidden">{image(parts[i])}</div>)}</div>;
  if (space === "student") return <div className="grid h-full place-items-center overflow-hidden bg-black"><div className="aspect-square h-full">{image(parts[0], faulty.params)}</div></div>;
  if (space === "clinician") return <div className="h-full p-3">{parts[0]?.bio && <PvPlot result={parts[0].bio.result} organ="lung" />}</div>;
  const points = parts.flatMap((p, i) => (p?.images[0] ? [{ x: RS[i], y: p.images[0].metrics.psnr }] : []));
  return <div className="h-full p-3">{points.length > 1 && <Plot className="h-full" legend={false} alt={label} x={[0.8, 7.2]} y={[Math.min(...points.map((p) => p.y)) - 1, Math.max(...points.map((p) => p.y)) + 1]} xLabel="R" yLabel="PSNR, dB" series={[{ label: "PSNR", points, color: "var(--accent-teal)", width: 2, digits: 1 }, { label: "PSNR", points, color: "var(--accent-teal)", dots: true, hover: false }]} />}</div>;
}
