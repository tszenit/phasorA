import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DISPLAY_TRIALS, POSITIONS } from "../../engines/neuro/neuroEngine";
import { CHANNELS, CUE_S, FS, TRIAL_S, type Intent, type NeuroResult } from "../../engines/neuro/types";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { Plot } from "../charts/Plot";
import { cx, useReducedMotion, useSize } from "../ui";

const TOTAL = DISPLAY_TRIALS * TRIAL_S;

/** Scrolling 4 s window over the recording, drawn at display rate. */
function Traces({ result, playing, clock, showRaw }: { result: NeuroResult; playing: boolean; clock: React.RefObject<number>; showRaw: boolean }) {
  const { t } = useI18n();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const epoch = useStore((s) => s.epoch);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !width || !height) return;
    const dpr = Math.min(3, devicePixelRatio || 1);
    c.width = width * dpr;
    c.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const left = 40;
    const bottom = 20;
    const w = width - left - 8;
    const row = (height - bottom - 8) / CHANNELS.length;
    const gain = row / 50; // 50 uV per division
    let frame = 0;
    let last = performance.now();

    const draw = () => {
      const start = Math.min(TOTAL - TRIAL_S, Math.max(0, clock.current));
      const from = Math.floor(start * FS);
      ctx.clearRect(0, 0, width, height);
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.lineWidth = 1;
      for (let s = Math.ceil(start); s <= start + TRIAL_S; s++) {
        const x = left + ((s - start) / TRIAL_S) * w;
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.moveTo(x, 4);
        ctx.lineTo(x, height - bottom);
        ctx.stroke();
        ctx.fillStyle = "#9CA3AF";
        ctx.textAlign = "center";
        ctx.fillText(`${s} s`, x, height - 6);
      }
      for (let k = 0; k < DISPLAY_TRIALS; k++) {
        const cue = k * TRIAL_S + CUE_S;
        if (cue < start || cue > start + TRIAL_S) continue;
        const x = left + ((cue - start) / TRIAL_S) * w;
        ctx.strokeStyle = "rgba(243,244,246,0.6)";
        ctx.beginPath();
        ctx.moveTo(x, 4);
        ctx.lineTo(x, height - bottom);
        ctx.stroke();
        ctx.fillStyle = "#F3F4F6";
        const tail = x > left + w - 70;
        ctx.textAlign = tail ? "right" : "left";
        ctx.fillText(t.neuro.cue, x + (tail ? -4 : 4), height - bottom - 4);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, 0, w, height - bottom);
      ctx.clip();
      const n = TRIAL_S * FS;
      const trace = (x: Float32Array, mid: number, color: string, lw: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const px = left + (i / n) * w;
          const py = mid - x[from + i] * gain;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
      };
      CHANNELS.forEach((name, c2) => {
        const mid = 8 + row * (c2 + 0.5);
        if (showRaw) trace(result.raw[c2], mid, "rgba(217,119,6,0.42)", 1);
        const motor = name === "C3" || name === "C4";
        trace(result.clean[c2], mid, motor ? "#4FC9C2" : "#AEB6C2", motor ? 1.4 : 1);
      });
      ctx.restore();
      ctx.fillStyle = "#9CA3AF";
      ctx.textAlign = "right";
      CHANNELS.forEach((name, c2) => ctx.fillText(name, left - 6, 8 + row * (c2 + 0.5) + 3));
    };
    const loop = (now: number) => {
      clock.current += Math.min(0.1, (now - last) / 1000);
      last = now;
      if (clock.current > TOTAL - TRIAL_S) clock.current = 0;
      draw();
      frame = requestAnimationFrame(loop);
    };
    draw();
    if (playing) frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [result, playing, width, height, showRaw, t, clock, epoch]);

  return (
    <div ref={ref} className="relative h-full min-h-0 w-full">
      <canvas ref={canvas} role="img" aria-label={`${t.neuro.traces}, ${CHANNELS.length}`} className="absolute inset-0" style={{ width, height }} />
    </div>
  );
}

const TARGETS: Record<Intent, [number, number]> = { left: [-0.62, 0.68], right: [0.62, 0.68], rest: [0, -0.7] };

export function CursorDecoder({ result, intent, animate }: { result: NeuroResult; intent: Intent; animate: boolean }) {
  const { t, num } = useI18n();
  const [progress, setProgress] = useState(1);
  const { path, probabilities } = result.decoder;
  useEffect(() => {
    if (!animate) return setProgress(1);
    let frame = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      // One decoded trial, then a short hold before it repeats
      setProgress(Math.min(1, ((now - t0) % 4600) / 2700));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [result, animate]);
  const S = 100;
  const px = (v: { x: number; y: number }) => `${(v.x * S).toFixed(1)},${(-v.y * S).toFixed(1)}`;
  const shown = path.slice(0, Math.max(1, Math.ceil(progress * path.length)));
  const tip = shown[shown.length - 1];
  return (
    <svg viewBox="-140 -104 280 208" className="axis h-full w-full" role="img" aria-label={`${t.neuro.decoder}: ${(["left", "right", "rest"] as const).map((k) => `${t.neuro.targets[k]} ${num(probabilities[k] * 100)} %`).join(", ")}`}>
      <path d="M-136,0H136M0,-100V100" stroke="var(--border-hairline)" />
      {(["left", "right", "rest"] as const).map((k) => {
        const [x, y] = TARGETS[k];
        const on = k === intent;
        return (
          <g key={k} transform={`translate(${x * S} ${-y * S})`}>
            <rect x={-10} y={-10} width={20} height={20} rx={3} fill={on ? "var(--accent-teal-dim)" : "var(--bg-input)"} stroke={on ? "var(--accent-teal)" : "var(--border-strong)"} />
            <text className="axis-title" x={k === "rest" ? 16 : 0} y={k === "rest" ? -1 : -27} textAnchor={k === "rest" ? "start" : "middle"} style={{ fill: "var(--text-primary)" }}>{t.neuro.targets[k]}</text>
            <text x={k === "rest" ? 16 : 0} y={k === "rest" ? 11 : -15} textAnchor={k === "rest" ? "start" : "middle"}>{num(probabilities[k] * 100)} %</text>
          </g>
        );
      })}
      <polyline points={shown.map(px).join(" ")} fill="none" stroke="var(--text-primary)" strokeWidth={1.5} strokeDasharray="3 3" />
      <circle r={5} cx={tip.x * S} cy={-tip.y * S} fill="var(--accent-teal)" stroke="var(--bg-panel)" strokeWidth={2} />
      <circle r={2.5} fill="var(--text-secondary)" />
    </svg>
  );
}

/** Interpolated scalp map of one mixing-matrix column. */
export function Topography({ weights, size = 96 }: { weights: number[]; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const n = 72;
    const img = ctx.createImageData(n, n);
    const top = Math.max(...weights.map(Math.abs), 1e-9);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n) * 2 - 1;
        const y = 1 - ((j + 0.5) / n) * 2;
        const o = 4 * (j * n + i);
        if (x * x + y * y > 1) continue;
        let a = 0;
        let b = 0;
        CHANNELS.forEach((c, k) => {
          const w = 1 / ((POSITIONS[c][0] - x) ** 2 + (POSITIONS[c][1] - y) ** 2 + 0.02) ** 1.5;
          a += w * weights[k];
          b += w;
        });
        const v = a / b / top;
        // Diverging: teal for positive, amber for negative, neutral grey at zero
        const to = v > 0 ? [56, 178, 172] : [217, 119, 6];
        const m = Math.min(1, Math.abs(v)) ** 0.8;
        [38, 44, 53].forEach((base, c) => (img.data[o + c] = base + (to[c] - base) * m));
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  }, [weights]);
  return (
    <span className="relative inline-block" style={{ width: size, height: size * 1.08 }}>
      <canvas ref={ref} width={72} height={72} className="absolute bottom-0 left-0" style={{ width: size, height: size }} aria-hidden="true" />
      <svg viewBox="-54 -62 108 116" className="absolute inset-0 size-full" aria-hidden="true">
        <path d="M-9,-50 0,-60 9,-50" fill="none" stroke="var(--text-secondary)" strokeWidth={1.5} />
        <circle r={50} fill="none" stroke="var(--text-secondary)" strokeWidth={1.5} />
        {CHANNELS.map((c) => <circle key={c} cx={POSITIONS[c][0] * 50} cy={-POSITIONS[c][1] * 50} r={1.6} fill="var(--text-primary)" />)}
      </svg>
    </span>
  );
}

export function PsdPlot({ result, showRaw = true, channels = ["C3", "C4"] }: { result: NeuroResult; showRaw?: boolean; channels?: ("C3" | "C4")[] }) {
  const { t } = useI18n();
  const cut = (v: number[], f: number[]) => v.map((y, i) => ({ x: f[i], y })).filter((q) => q.x >= 1 && q.x <= 60);
  const a = result.psd.C3;
  const b = result.psd.C4;
  const raw = a.raw.map((v, i) => (v + b.raw[i]) / 2);
  const lines = [
    ...(showRaw ? [{ label: t.neuro.raw, points: cut(raw, a.f), color: "#D97706", width: 1.25, dash: "3 3" }] : []),
    ...(channels.includes("C3") ? [{ label: "C3", points: cut(a.clean, a.f), color: "#38B2AC" }] : []),
    ...(channels.includes("C4") ? [{ label: "C4", points: cut(b.clean, b.f), color: "#D5DAE1", width: 1.5 }] : []),
  ];
  const g = t.neuro.bands;
  return (
    <Plot
      className="h-full" alt={t.neuro.psd} x={[0, 60]} y={[0.01, 500]} logY xLabel={t.neuro.frequency} yLabel="µV²/Hz" series={lines}
      bands={[{ from: 1, to: 4, label: g.delta }, { from: 4, to: 8, label: g.theta }, { from: 8, to: 13, label: g.mu, strong: true }, { from: 13, to: 30, label: g.beta, strong: true }, { from: 30, to: 45, label: g.gamma }]}
    />
  );
}

export function NeuroViewport() {
  const { t } = useI18n();
  const result = useStore((s) => s.results.neuro);
  const intent = useStore((s) => s.params.neuro.intent);
  const ica = useStore((s) => s.params.neuro.ica);
  const mode = useStore((s) => s.viewMode);
  const epoch = useStore((s) => s.epoch);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  const [showRaw, setShowRaw] = useState(true);
  const clock = useRef(0);
  useEffect(() => { clock.current = 0; }, [epoch]);
  const run = playing && !reduced;
  if (!result) return <div className="grid h-full min-h-80 place-items-center text-sm text-secondary">{t.copilot.waiting}</div>;

  return (
    <div className="grid h-full min-h-0 grid-rows-[minmax(0,1.35fr)_minmax(0,1fr)] gap-px bg-hairline max-lg:h-auto max-lg:grid-rows-none">
      <div className="flex min-h-0 flex-col bg-panel max-lg:h-[380px]">
        <div className="flex min-h-9 shrink-0 items-center gap-3 border-b px-3 py-1">
          <h3 className="min-w-0 flex-1 truncate text-xs font-semibold">{mode === "secondary" ? t.neuro.components : t.neuro.traces}</h3>
          {mode === "primary" && (
            <>
              <button type="button" aria-pressed={showRaw} onClick={() => setShowRaw(!showRaw)} className="flex items-center gap-1.5 text-2xs text-secondary hover:text-primary max-lg:min-h-9">
                <span className={cx("h-0.5 w-3.5", showRaw ? "bg-amber" : "bg-strong")} />{t.neuro.raw}
              </button>
              <span className="num hidden text-2xs text-secondary sm:inline">50 {t.neuro.scale}</span>
              <button type="button" onClick={() => setPlaying(!playing)} aria-label={run ? t.actions.pause : t.actions.play} className="grid size-7 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-lg:size-9">
                {run ? <Pause size={14} /> : <Play size={14} />}
              </button>
            </>
          )}
        </div>
        {mode === "primary" ? (
          <Traces result={result} playing={run} clock={clock} showRaw={showRaw} />
        ) : ica && result.topographies.length ? (
          <ul className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(104px,1fr))] content-start justify-items-center gap-x-2 gap-y-3 overflow-y-auto p-4">
            {result.topographies.map((w, k) => {
              const out = result.excluded.find((e) => e.index === k);
              return (
                <li key={k} className="flex flex-col items-center gap-1 text-center">
                  <Topography weights={w} size={88} />
                  <span className="num text-2xs text-secondary">IC {k}</span>
                  <span className={cx("text-2xs", out ? "text-[#F0A23B]" : "text-secondary")}>{out ? t.neuro[out.kind] : t.neuro.kept}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-auto max-w-[36ch] p-6 text-center text-sm text-secondary">{t.neuro.componentsOff}</p>
        )}
      </div>
      <div className="grid min-h-0 grid-cols-2 gap-px max-md:grid-cols-1">
        <div className="flex min-h-0 flex-col bg-panel max-lg:h-72">
          <h3 className="border-b px-3 py-2 text-xs font-semibold">{t.neuro.psd}</h3>
          <div className="min-h-0 flex-1 p-2"><PsdPlot result={result} /></div>
        </div>
        <div className="flex min-h-0 flex-col bg-panel max-lg:h-72">
          <h3 className="border-b px-3 py-2 text-xs font-semibold">{t.neuro.decoder}</h3>
          <div className="min-h-0 flex-1 p-2"><CursorDecoder result={result} intent={intent} animate={run} /></div>
        </div>
      </div>
    </div>
  );
}
