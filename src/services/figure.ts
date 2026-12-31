import { BRAND } from "../data/brand";
import { ringPoint, stressColor } from "../components/lab/BioViewport";
import { displayMax, paint } from "../components/lab/ImageCanvas";
import { N, type ReconMethod } from "../engines/mri/types";
import { CHANNELS, FS } from "../engines/neuro/types";
import { dictionaries, formatNumber } from "../i18n";
import type { Store } from "../store";
import { headline } from "../store";

const INK = "#111827";
const GREY = "#4B5563";
const W = 1200;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const text = (x: number, y: number, s: string, extra = "") => `<text x="${x}" y="${y}" ${extra}>${esc(s)}</text>`;

interface Line { name: string; pts: { x: number; y: number }[]; color: string; dash?: string }
/** Minimal print chart: frame, ticks, labelled axes, lines and a key. */
function chart(x: number, y: number, w: number, h: number, o: { title: string; xl: string; yl: string; xr: [number, number]; yr: [number, number]; lines: Line[]; log?: boolean }): string {
  const l = x + 62, r = x + w - 8, t = y + 30, b = y + h - 44;
  const f = (v: number) => (o.log ? Math.log10(Math.max(v, 1e-12)) : v);
  const X = (v: number) => l + ((v - o.xr[0]) / (o.xr[1] - o.xr[0])) * (r - l);
  const Y = (v: number) => b - ((f(v) - f(o.yr[0])) / (f(o.yr[1]) - f(o.yr[0]))) * (b - t);
  const nice = (a: number, z: number) => {
    const raw = (z - a) / 5, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].map((q) => q * m).find((q) => q >= raw) ?? raw;
    const out: number[] = [];
    for (let v = Math.ceil(a / s) * s; v <= z + 1e-9; v += s) out.push(Number(v.toPrecision(8)));
    return out;
  };
  const yt = o.log ? Array.from({ length: Math.round(f(o.yr[1]) - f(o.yr[0])) + 1 }, (_, i) => 10 ** (f(o.yr[0]) + i)) : nice(...o.yr);
  const id = `c${Math.round(x)}-${Math.round(y)}`;
  let s = text(x, y + 14, o.title, `font-size="15" font-weight="600" fill="${INK}"`);
  s += `<clipPath id="${id}"><rect x="${l}" y="${t}" width="${r - l}" height="${b - t}"/></clipPath>`;
  for (const v of nice(...o.xr)) s += `<path d="M${X(v)},${b}v5" stroke="${GREY}"/>` + text(X(v), b + 18, String(v), `font-size="12" text-anchor="middle" fill="${GREY}"`);
  for (const v of yt) s += `<path d="M${l},${Y(v)}h-5" stroke="${GREY}"/><path d="M${l},${Y(v)}H${r}" stroke="#E5E7EB"/>` + text(l - 9, Y(v) + 4, o.log ? v.toExponential(0) : String(v), `font-size="12" text-anchor="end" fill="${GREY}"`);
  s += `<path d="M${l},${t}V${b}H${r}" fill="none" stroke="${INK}"/>`;
  s += text((l + r) / 2, b + 36, o.xl, `font-size="13" text-anchor="middle" fill="${INK}"`);
  s += `<text transform="translate(${x + 13} ${(t + b) / 2}) rotate(-90)" font-size="13" text-anchor="middle" fill="${INK}">${esc(o.yl)}</text>`;
  for (const q of o.lines) s += `<path clip-path="url(#${id})" d="${q.pts.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join("")}" fill="none" stroke="${q.color}" stroke-width="2"${q.dash ? ` stroke-dasharray="${q.dash}"` : ""}/>`;
  let kx = r;
  for (const q of o.lines.filter((l) => l.name).reverse()) {
    const wd = q.name.length * 7 + 34;
    kx -= wd;
    s += `<path d="M${kx},${y + 10}h20" stroke="${q.color}" stroke-width="2"${q.dash ? ` stroke-dasharray="${q.dash}"` : ""}/>` + text(kx + 25, y + 14, q.name, `font-size="12" fill="${INK}"`);
  }
  return s;
}

const TEAL = "#0F766E";

/** Publication figure of the current result: vector charts, embedded images, white background. */
export function figureSvg(s: Store): string | null {
  const t = dictionaries[s.lang];
  const num = (v: number, d = 1) => formatNumber(v, d, s.lang);
  let body = "";
  let height = 0;
  let title = "";
  if (s.discipline === "mri") {
    const r = s.results.mri;
    if (!r) return null;
    title = t.mri.title[r.params.anatomy];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const max = displayMax(r.reference, r.params);
    const tile = (x: number, y: number, size: number, label: string, sub: string, data: Float32Array, m: number, minus?: Float32Array) => {
      paint(canvas, data, m, undefined, minus);
      return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="${canvas.toDataURL("image/png")}"/>` + text(x, y + size + 22, label, `font-size="15" font-weight="600" fill="${INK}"`) + text(x, y + size + 41, sub, `font-size="13" fill="${GREY}"`);
    };
    const methods = (["zf", "cs", "ai"] as ReconMethod[]).filter((m) => r.images[m]);
    const size = 262;
    const step = (W - 80 - size) / 3;
    body += tile(40, 96, size, t.mri.reference, `${t.mri.fov} ${r.params.anatomy === "brain" ? 230 : 320} mm`, r.reference, max);
    body += tile(40, 430, size, t.mri.kspace, `${t.mri.rEff} ${num(r.info.rEff)}×`, r.kspace, 1);
    methods.forEach((m, i) => {
      const im = r.images[m];
      if (!im) return;
      const x = 40 + (i + 1) * step;
      body += tile(x, 96, size, t.mri.methods[m], `PSNR ${num(im.metrics.psnr)} dB, SSIM ${num(im.metrics.ssim, 3)}`, im.image, max);
      body += tile(x, 430, size, t.mri.errorMap, `${t.mri.errorScale}, NRMSE ${num(im.metrics.nrmse, 3)}`, im.image, max / 5, r.reference);
    });
    height = 770;
  } else if (s.discipline === "neuro") {
    const r = s.results.neuro;
    if (!r) return null;
    title = t.neuro.title;
    const pick = (v: number[], f: number[]) => v.map((y, i) => ({ x: f[i], y })).filter((q) => q.x >= 1 && q.x <= 60);
    body += text(40, 108, `${t.neuro.clean}, 50 ${t.neuro.scale}`, `font-size="15" font-weight="600" fill="${INK}"`);
    const secs = 8;
    CHANNELS.forEach((c, k) => {
      const y0 = 140 + k * 34;
      let d = "";
      for (let i = 0; i < secs * FS; i += 2) d += `${i ? "L" : "M"}${(90 + (i / (secs * FS)) * 1070).toFixed(1)},${(y0 - (r.clean[k][i] / 50) * 34).toFixed(1)}`;
      body += text(40, y0 + 4, c, `font-size="12" fill="${GREY}"`) + `<path d="${d}" fill="none" stroke="${INK}" stroke-width="0.9"/>`;
    });
    for (let q = 0; q <= secs; q += 2) body += text(90 + (q / secs) * 1070, 528, `${q} s`, `font-size="12" text-anchor="middle" fill="${GREY}"`);
    body += chart(40, 560, 690, 330, { title: t.neuro.psd, xl: t.neuro.frequency, yl: "µV²/Hz", xr: [0, 60], yr: [0.01, 100], log: true, lines: [{ name: "C3", pts: pick(r.psd.C3.clean, r.psd.C3.f), color: TEAL }, { name: "C4", pts: pick(r.psd.C4.clean, r.psd.C4.f), color: INK, dash: "5 3" }] });
    const db = r.snr.map((q) => q.db);
    body += chart(770, 560, 390, 330, { title: t.neuro.snr, xl: t.neuro.time, yl: "dB", xr: [0, r.snr[r.snr.length - 1].t], yr: [Math.min(0, ...db), Math.max(25, ...db)], lines: [{ name: "", pts: r.snr.map((q) => ({ x: q.t, y: q.db })), color: TEAL }] });
    height = 910;
  } else {
    const r = s.results.bio;
    if (!r) return null;
    const p = s.params.bio;
    title = p.organ === "heart" ? t.bio.titleHeart : t.bio.titleLung;
    const f = r.fem;
    let ext = 0;
    for (const v of f.x) ext = Math.max(ext, Math.abs(v));
    const k = 235 / ext;
    body += text(40, 108, p.organ === "heart" ? t.bio.mesh : t.bio.meshLung, `font-size="15" font-weight="600" fill="${INK}"`) + `<g transform="translate(290 365)">`;
    for (let e = 0; e < f.quads.length; e += 4) {
      const q = Array.from(f.quads.subarray(e, e + 4));
      body += `<path d="${q.map((n, i) => `${i ? "L" : "M"}${(f.x[2 * n] * k).toFixed(1)},${(-f.x[2 * n + 1] * k).toFixed(1)}`).join("")}Z" fill="${stressColor(q.reduce((a, n) => a + f.hoop[n], 0) / 4 / f.peak.value)}" stroke="#fff" stroke-width="0.5"/>`;
    }
    const [ix, iy] = ringPoint(f, f.x, 0, 0);
    body += text(0, 5, `${t.bio.peak} ${num(f.peak.value)} kPa`, `font-size="14" text-anchor="middle" fill="${INK}"`) + `<circle cx="${ix * k}" cy="${-iy * k}" r="0"/></g>`;
    body += [0, 1 / 3, 2 / 3, 1].map((v, i) => `<rect x="${130 + i * 60}" y="622" width="60" height="10" fill="${stressColor(v)}"/>`).join("") + text(118, 632, "0", `font-size="12" text-anchor="end" fill="${GREY}"`) + text(380, 632, `${num(f.peak.value)} kPa`, `font-size="12" fill="${GREY}"`) + text(250, 652, t.bio.hoop, `font-size="13" text-anchor="middle" fill="${INK}"`);
    if (p.organ === "heart") {
      const pts = [...r.pv.loop, r.pv.loop[0]].map((q) => ({ x: q.v, y: q.p }));
      body += chart(600, 94, 560, 290, { title: t.bio.pv, xl: t.bio.volume, yl: t.bio.pressureMmHg, xr: [0, Math.max(170, r.pv.edv * 1.1)], yr: [0, Math.max(140, ...pts.map((q) => q.y))], lines: [{ name: "", pts, color: TEAL }] });
    } else body += chart(600, 94, 560, 290, { title: t.bio.pvLung, xl: t.bio.pressureCm, yl: t.bio.volume, xr: [0, Math.max(35, r.lung.peak + 4)], yr: [0, Math.max(800, ...r.lung.loop.map((q) => q.v)) * 1.1], lines: [{ name: "", pts: [...r.lung.loop, r.lung.loop[0]].map((q) => ({ x: q.p, y: q.v })), color: TEAL }] });
    if (r.pinn) {
      const n = r.pinn;
      const all = [...n.truth, ...n.fit];
      body += chart(600, 400, 560, 270, { title: t.bio.pinnFit, xl: t.bio.radius, yl: t.bio.displacement, xr: [n.r[0], n.r[n.r.length - 1]], yr: [Math.min(...all) * 0.9, Math.max(...all) * 1.1], lines: [{ name: t.bio.truth, pts: n.truth.map((y, i) => ({ x: n.r[i], y })), color: GREY, dash: "5 3" }, { name: t.bio.network, pts: n.fit.map((y, i) => ({ x: n.r[i], y })), color: TEAL }] });
    } else body += chart(600, 400, 560, 270, { title: t.bio.curve, xl: t.bio.strainAxis, yl: t.bio.stressAxis, xr: [0, r.curve.load[r.curve.load.length - 1].x], yr: [0, Math.max(...r.curve.load.map((q) => q.y))], lines: [{ name: t.bio.loading, pts: r.curve.load, color: TEAL }, { name: t.bio.unloading, pts: r.curve.unload, color: INK, dash: "5 3" }] });
    height = 690;
  }
  const p = Object.entries(s.params[s.discipline]).map(([k, v]) => `${k}=${typeof v === "number" ? Number(v.toPrecision(4)) : v}`).join("  ");
  const numbers = headline(s).map((h) => `${t.metrics[h.key]} ${num(h.value, h.digits)} ${h.unit}`.trim()).join(", ");
  const note = s.discipline === "mri" ? t.mri.simulated : s.discipline === "neuro" ? t.neuro.simulated : t.bio.simulated;
  const H = height + 54;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Archivo, Inter, Helvetica, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>${text(40, 46, title, `font-size="22" font-weight="600" fill="${INK}"`)}${text(40, 70, numbers, `font-size="14" fill="${GREY}"`)}${body}${text(40, height + 14, p, `font-size="11" font-family="IBM Plex Mono, Menlo, monospace" fill="${GREY}"`)}${text(40, height + 34, `${note} ${BRAND.name} ${BRAND.version}`, `font-size="12" fill="${GREY}"`)}</svg>`;
}

export function svgToPng(svg: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const size = svg.match(/width="(\d+)" height="(\d+)"/);
    const [w, h] = [Number(size?.[1] ?? W), Number(size?.[2] ?? 800)];
    const image = new Image();
    image.onload = () => {
      const c = document.createElement("canvas");
      c.width = w * 2;
      c.height = h * 2;
      const ctx = c.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png");
    };
    image.onerror = () => reject(new Error("svg"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Everything needed to repeat the run. */
export function configJson(s: Store): string {
  const metrics = s.discipline === "mri"
    ? Object.fromEntries(Object.entries(s.results.mri?.images ?? {}).map(([k, v]) => [k, v?.metrics]))
    : s.discipline === "neuro"
      ? s.results.neuro && { snr_db: s.results.neuro.snrMean, accuracy: s.results.neuro.decoder.accuracy, trials: s.results.neuro.decoder.trials, bands_uv2: s.results.neuro.bands }
      : s.results.bio && { peak_stress_kpa: s.results.bio.fem.peak.value, ejection_fraction: s.results.bio.pv.ef, driving_pressure_cmh2o: s.results.bio.lung.driving, mechanical_power_j_min: s.results.bio.lung.power, pinn_modulus_kpa: s.results.bio.pinn?.eHat ?? null };
  return JSON.stringify({ app: BRAND.name, version: BRAND.version, simulated: true, discipline: s.discipline, method: s.discipline === "mri" ? s.method : undefined, parameters: s.params[s.discipline], metrics }, null, 2);
}
