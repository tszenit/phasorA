import { useMemo } from "react";
import { pulseDiagram, type Channel } from "../../engines/mri/sequence";
import type { MriParams } from "../../engines/mri/types";
import { useI18n } from "../../i18n";
import { ticks } from "../charts/Plot";
import { useSize } from "../ui";

const ROWS: (Channel | "adc")[] = ["rf", "gz", "gy", "gx", "adc"];

/** RF, gradient and readout events of one repetition, on a shared time axis. */
export function PulseDiagram({ params, detailed }: { params: MriParams; detailed: boolean }) {
  const { t, num } = useI18n();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const d = useMemo(() => pulseDiagram(params), [params]);
  const left = 72;
  const axis = 20;
  const row = (height - axis) / ROWS.length;
  const x = (v: number) => left + (v / d.window) * (width - left - 8);
  const centre = 0.2 + (params.sequence === "bssfp" ? 0.4 : 1.28);
  const amp: Record<Channel, string> = { rf: `${num(d.b1, 1)} µT`, gz: `${num(d.gSlice, 1)} mT/m`, gy: "", gx: `${num(d.gRead, 1)} mT/m` };
  return (
    <div ref={ref} className="axis relative h-full min-h-44 w-full">
      {width > 0 && height > 0 && (
        <svg width={width} height={height} className="absolute inset-0" role="img" aria-label={`${t.panels.pulse}: ${t.mri.sequences[params.sequence]}, TE ${num(d.te, 1)} ms, TR ${num(params.tr, 1)} ms`}>
          {[centre, centre + d.te].map((v) => <path key={v} d={`M${x(v)},4V${height - axis}`} stroke="var(--border-strong)" strokeDasharray="3 3" />)}
          <path d={`M${x(centre)},${height - axis - 5}H${x(centre + d.te)}`} stroke="var(--accent-teal)" />
          <text x={(x(centre) + x(centre + d.te)) / 2} y={height - axis - 9} textAnchor="middle" style={{ fill: "var(--text-primary)" }}>TE {num(d.te, params.sequence === "bssfp" ? 2 : 0)}</text>
          {ROWS.map((r, i) => {
            const mid = row * (i + 0.5);
            const k = (row * 0.4) / (r === "adc" ? 1 : Math.max(1, ...d.waves[r].map((q) => Math.abs(q.v))));
            return (
              <g key={r}>
                <text className="axis-title" x={0} y={mid + (detailed && r !== "adc" && amp[r] ? -1 : 4)} style={{ fill: "var(--text-primary)" }}>{t.mri.waves[r]}</text>
                {detailed && r !== "adc" && amp[r] && <text x={0} y={mid + 11}>{amp[r]}</text>}
                <path d={`M${left},${mid}H${width - 8}`} stroke="var(--border-hairline)" />
                {r === "adc" ? (
                  <g stroke="var(--accent-teal)" fill="var(--accent-teal-dim)">
                    <rect x={x(d.adc[0])} y={mid - k * 0.7} width={Math.max(1, x(d.adc[1]) - x(d.adc[0]))} height={k * 1.4} />
                    {Array.from({ length: 11 }, (_, j) => <path key={j} strokeOpacity={0.5} d={`M${x(d.adc[0] + ((d.adc[1] - d.adc[0]) * (j + 1)) / 12)},${mid - k * 0.7}v${k * 1.4}`} />)}
                  </g>
                ) : (
                  <path fill="none" stroke="var(--text-primary)" strokeWidth={1.5} strokeLinejoin="round" d={`M${left},${mid}${d.waves[r].map((q) => `L${x(Math.max(0, Math.min(q.t, d.window))).toFixed(1)},${(mid - q.v * k).toFixed(1)}`).join("")}`} />
                )}
              </g>
            );
          })}
          <path d={`M${left},${height - axis}H${width - 8}`} stroke="var(--border-strong)" />
          {ticks(0, d.window, 4).map((v) => <text key={v} x={x(v)} y={height - 6} textAnchor="middle">{num(v, d.window < 5 ? 1 : 0)}{v === 0 ? " ms" : ""}</text>)}
        </svg>
      )}
    </div>
  );
}
