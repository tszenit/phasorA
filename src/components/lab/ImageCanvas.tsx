import { useEffect, useRef } from "react";
import { N, type MriParams } from "../../engines/mri/types";
import { relaxation } from "../../engines/mri/tissue";
import { steadyState } from "../../engines/mri/signal";

export interface WindowLevel { w: number; l: number }
export const FULL_WINDOW: WindowLevel = { w: 100, l: 50 };

/** Display maximum shared by every panel of one protocol, so brightness is comparable. */
export function displayMax(reference: Float32Array, p: MriParams): number {
  if (p.anatomy === "cardiac") {
    const blood = steadyState(p, relaxation("blood", p.b0));
    const muscle = steadyState(p, relaxation("myocardium", p.b0));
    return Math.max(blood * 1.2, muscle * 1.6);
  }
  const sorted = Float32Array.from(reference).sort();
  return sorted[Math.floor(0.997 * (sorted.length - 1))] || 1;
}

const GRAY = Array.from({ length: 256 }, (_, i) => [i, i, i]);
/** Single-hue ramp for error magnitude: black through amber to near white. */
const ERROR = Array.from({ length: 256 }, (_, i) => {
  const t = i / 255;
  const stops = [[9, 11, 14], [122, 62, 6], [217, 119, 6], [255, 226, 178]];
  const k = Math.min(2, Math.floor(t * 3));
  const f = t * 3 - k;
  return stops[k].map((v, c) => Math.round(v + (stops[k + 1][c] - v) * f));
});

/** Paints a 256×256 field; values are divided by `max`, then windowed. */
export function paint(canvas: HTMLCanvasElement, data: Float32Array, max: number, wl: WindowLevel = FULL_WINDOW, minus?: Float32Array): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(N, N);
  const lut = minus ? ERROR : GRAY;
  const lo = (wl.l - wl.w / 2) / 100;
  const span = Math.max(0.01, wl.w / 100);
  for (let i = 0; i < data.length; i++) {
    const v = minus ? Math.abs(data[i] - minus[i]) / max : (data[i] / max - lo) / span;
    const c = lut[Math.max(0, Math.min(255, Math.round(v * 255)))];
    img.data[4 * i] = c[0];
    img.data[4 * i + 1] = c[1];
    img.data[4 * i + 2] = c[2];
    img.data[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export function ImageCanvas({ data, max, minus, wl, onWindow, alt, className }: {
  data: Float32Array; max: number; minus?: Float32Array; wl?: WindowLevel; onWindow?: (wl: WindowLevel) => void; alt: string; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; wl: WindowLevel } | null>(null);
  useEffect(() => {
    if (ref.current) paint(ref.current, data, max, wl, minus);
  }, [data, max, minus, wl]);
  return (
    <canvas
      ref={ref} width={N} height={N} role="img" aria-label={alt}
      className={`${className ?? ""} ${onWindow ? "cursor-crosshair" : ""}`}
      onPointerDown={(e) => {
        // Touch keeps scrolling the page; window/level is a pointer tool
        if (!onWindow || e.pointerType === "touch") return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, wl: wl ?? FULL_WINDOW };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !onWindow) return;
        onWindow({
          w: Math.round(Math.min(200, Math.max(5, d.wl.w + (e.clientX - d.x) * 0.4))),
          l: Math.round(Math.min(100, Math.max(0, d.wl.l - (e.clientY - d.y) * 0.3))),
        });
      }}
      onPointerUp={() => (drag.current = null)}
      onDoubleClick={() => onWindow?.(FULL_WINDOW)}
    />
  );
}
