import { FOV_MM, type MriParams } from "./types";

const GAMMA = 42.577e6; // Hz/T
const RAMP = 0.3; // ms

export type Channel = "rf" | "gz" | "gy" | "gx";
export interface PulseDiagram {
  /** ms shown on the time axis */
  window: number;
  te: number;
  waves: Record<Channel, { t: number; v: number }[]>;
  adc: [number, number];
  /** Peak readout gradient, mT/m */
  gRead: number;
  /** Peak slice-select gradient, mT/m */
  gSlice: number;
  /** Peak B1, uT */
  b1: number;
}

export const rfDuration = (p: MriParams) => (p.sequence === "bssfp" ? 0.8 : 2.56);
export const adcDuration = (p: MriParams) => (p.sequence === "bssfp" ? Math.min(1.6, p.tr - 2) : 5.12);

type Wave = { t: number; v: number }[];
const trapezoid = (ramp: number) => (w: Wave, t0: number, dur: number, v: number) => w.push({ t: t0, v: 0 }, { t: t0 + ramp, v }, { t: t0 + dur - ramp, v }, { t: t0 + dur, v: 0 });

function sinc(w: Wave, t0: number, dur: number, amp: number) {
  for (let i = 0; i <= 40; i++) {
    const u = (i / 40 - 0.5) * 4;
    const s = u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
    w.push({ t: t0 + (dur * i) / 40, v: amp * s * (0.5 + 0.5 * Math.cos((Math.PI * u) / 2)) });
  }
}

/** One repetition, drawn to scale from the current protocol. */
export function pulseDiagram(p: MriParams): PulseDiagram {
  const tRf = rfDuration(p);
  const tAdc = adcDuration(p);
  const fov = FOV_MM[p.anatomy] / 1000;
  const gRead = (p.matrix / (GAMMA * fov * (tAdc / 1000))) * 1000;
  const gSlice = (4 / (tRf / 1000) / (GAMMA * (p.slice / 1000))) * 1000;
  const b1 = ((p.flip / 360 / (tRf / 1000) / GAMMA) * 1e6) / 0.25;
  const waves: PulseDiagram["waves"] = { rf: [], gz: [], gy: [], gx: [] };
  const te = p.sequence === "bssfp" ? p.tr / 2 : p.te;
  const start = 0.2;
  const centre = start + tRf / 2;
  const echo = centre + te;
  const fast = p.sequence === "bssfp";
  const pre = fast ? 0.45 : 1.6;
  const ramp = fast ? 0.1 : RAMP;
  const afterRf = start + tRf + (fast ? 0.05 : 0.1);
  const trap = trapezoid(ramp);

  sinc(waves.rf, start, tRf, p.sequence === "se" ? 0.5 : 1);
  trap(waves.gz, start - ramp, tRf + 2 * ramp, 1);
  trap(waves.gz, start + tRf + ramp, pre, -(tRf + ramp) / (2 * (pre - ramp)));
  if (fast) trap(waves.gz, echo + tAdc / 2 + ramp + 0.05, pre, -(tRf + ramp) / (2 * (pre - ramp)));
  if (p.sequence === "se") {
    const t180 = centre + te / 2 - tRf / 2;
    sinc(waves.rf, t180, tRf, 1);
    trap(waves.gz, t180 - ramp, tRf + 2 * ramp, 1);
  }
  const adcStart = echo - tAdc / 2;
  if (p.trajectory === "spiral") {
    const s0 = p.sequence === "se" ? echo : adcStart;
    const dur = tAdc * (p.sequence === "se" ? 1 : 1.0);
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const a = Math.min(1, u * 5) * (1 - 0.25 * u);
      const ph = 2 * Math.PI * 7 * u ** 1.2;
      waves.gx.push({ t: s0 + dur * u, v: a * Math.cos(ph) * Math.min(1, (1 - u) * 20) });
      waves.gy.push({ t: s0 + dur * u, v: a * Math.sin(ph) * Math.min(1, (1 - u) * 20) });
    }
    const end = s0 + dur;
    return { window: Math.min(p.tr, end + 2.5), te, waves, adc: [s0, end], gRead, gSlice, b1 };
  }
  const angle = p.trajectory === "radial" ? 0.62 : 0;
  const cx = Math.cos(angle);
  const cy = Math.sin(angle);
  const areaPre = (tAdc + ramp) / (2 * (pre - ramp));
  const sign = p.sequence === "se" ? 1 : -1;
  const readout = (w: Wave, k: number) => {
    trap(w, afterRf, pre, sign * areaPre * k);
    trap(w, adcStart - ramp, tAdc + 2 * ramp, k);
    if (p.sequence === "bssfp") trap(w, echo + tAdc / 2 + ramp + 0.05, pre, -areaPre * k);
  };
  readout(waves.gx, cx);
  if (p.trajectory === "radial") readout(waves.gy, cy);
  else {
    trap(waves.gy, afterRf, pre, 0.75);
    if (p.sequence !== "se") trap(waves.gy, echo + tAdc / 2 + ramp + 0.05, pre, -0.75);
  }
  const end = echo + tAdc / 2 + ramp + pre + 0.4;
  return { window: p.sequence === "bssfp" ? p.tr : Math.min(p.tr, end + 1), te, waves, adc: [adcStart, adcStart + tAdc], gRead, gSlice, b1 };
}
