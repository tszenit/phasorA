/**
 * AI Research Copilot.
 *
 * `CopilotProvider` is the seam for a real model: the default provider is a set of physical
 * rules evaluated on the live state, and `httpProvider` posts the same context to an endpoint
 * set in VITE_COPILOT_URL. Keep API keys on that server, never in this bundle.
 */
import { ventilate } from "../engines/biomech/lung";
import type { BioParams } from "../engines/biomech/types";
import { ernstAngle } from "../engines/mri/signal";
import { relaxation } from "../engines/mri/tissue";
import type { MriParams, ReconMethod } from "../engines/mri/types";
import type { NeuroParams } from "../engines/neuro/types";
import { dictionaries, formatNumber } from "../i18n";
import type { Discipline, Lang, Level, Params, Results } from "../store/types";

export type Intent = "diagnose" | "explain" | "experiment";
export interface Fix { label: string; patch: Partial<Params[Discipline]>; method?: ReconMethod }
export interface Insight {
  id: string;
  severity: "warn" | "info" | "ok";
  title: string;
  body: string;
  /** LaTeX */
  equation?: string;
  source?: { label: string; url: string };
  fix?: Fix;
}
export interface CopilotContext {
  discipline: Discipline;
  level: Level;
  lang: Lang;
  intent: Intent;
  params: Params;
  results: Results;
  method: ReconMethod;
}
export interface CopilotProvider {
  readonly name: "local" | "remote";
  analyze(context: CopilotContext, signal?: AbortSignal): Promise<Insight[]>;
}

const doi = (label: string, id: string) => ({ label, url: `https://doi.org/${id}` });
const CITE = {
  lustig: doi("Lustig et al., MRM 2007", "10.1002/mrm.21391"),
  hoult: doi("Hoult & Lauterbur, JMR 1979", "10.1016/0022-2364(79)90019-2"),
  inav: doi("0.55 T whole-heart CMRA, MRM 2024", "10.1002/mrm.30316"),
  low: doi("Campbell-Washburn et al., Radiology 2019", "10.1148/radiol.2019190452"),
  antun: doi("Antun et al., PNAS 2020", "10.1073/pnas.1907377117"),
  modl: { label: "MoDL, Aggarwal et al. 2019", url: "https://arxiv.org/abs/1712.02862" },
  erd: doi("Pfurtscheller & Lopes da Silva 1999", "10.1016/S1388-2457(99)00141-8"),
  ica: doi("Jung et al., Psychophysiology 2000", "10.1111/1469-8986.3720163"),
  suga: doi("Suga & Sagawa, Circ. Res. 1974", "10.1161/01.RES.35.1.117"),
  hgo: doi("Holzapfel & Ogden 2009", "10.1098/rsta.2009.0091"),
  pinn: doi("Raissi et al., J. Comput. Phys. 2019", "10.1016/j.jcp.2018.10.045"),
  amato: doi("Amato et al., NEJM 2015", "10.1056/NEJMsa1410639"),
  serpa: doi("Serpa Neto et al., ICM 2018", "10.1007/s00134-018-5375-6"),
  power: doi("Gattinoni et al., ICM 2016", "10.1007/s00134-016-4505-2"),
  chiumello: doi("Chiumello et al., AJRCCM 2008", "10.1164/rccm.200710-1589OC"),
} as const;

/** TV weight that suits a noise level; fitted to a sweep over the simulator's phantoms. */
export const suggestedLambda = (sigma: number): number => Math.min(0.05, Math.max(0.002, 0.003 * (sigma / 0.012) ** 1.7));

/** Wilson score interval, 95 %. */
export function wilson(p: number, n: number): [number, number] {
  const z = 1.96;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - h) / d, (c + h) / d];
}

type Tools = { t: (typeof dictionaries)["en"]["copilot"]; f: (v: number, d?: number) => string };
const roundLambda = (v: number) => Number(v.toPrecision(1));

function mriRules(c: CopilotContext, { t, f }: Tools): Insight[] {
  const p = c.params.mri;
  const res = c.results.mri;
  if (!res) return [];
  const { info } = res;
  const out: Insight[] = [];
  const fix = (label: string, patch: Partial<MriParams>, method?: ReconMethod): Fix => ({ label, patch, method });
  const moving = p.motion !== "none" && p.motionAmp >= 1;
  const uncorrected = moving && p.correction === "off";
  const incoherent = p.trajectory !== "cartesian";
  const target = p.anatomy === "cardiac" ? "radial" : "poisson";
  const noisy = info.thermalSnr < 5;
  const wanted = Math.min(16, Math.max(p.averages + 1, Math.ceil(p.averages * (7 / Math.max(0.5, info.thermalSnr)) ** 2)));
  const lambdaFor = (averages: number) => roundLambda(suggestedLambda(info.sigma * Math.sqrt(p.averages / averages)));

  if (uncorrected && p.b0 < 1 && p.r >= 2) {
    const averages = Math.min(8, Math.max(p.averages, noisy ? Math.min(4, wanted) : p.averages));
    out.push({
      id: "stack", severity: "warn", title: t.rules.stack.title, body: t.rules.stack.body(p.b0, p.r, p.motionAmp, f(info.thermalSnr)),
      equation: String.raw`\mathrm{SNR}\propto B_0^{\alpha}\,\Delta z\,\sqrt{N_\mathrm{avg}/R},\qquad y_s=M_s\,\mathcal F\,T_s\,x+\varepsilon`,
      source: CITE.inav, fix: fix(t.fixes.stack(averages), { correction: "nonrigid", trajectory: incoherent ? p.trajectory : target, averages, lambda: lambdaFor(averages) }, c.method === "zf" ? "cs" : undefined),
    });
  } else if (uncorrected) {
    out.push({
      id: "motion", severity: "warn", title: t.rules.motion.title, body: t.rules.motion.body(p.motionAmp),
      equation: String.raw`\mathcal F\{x(\mathbf r-\mathbf d)\}(\mathbf k)=e^{-2\pi i\,\mathbf k\cdot\mathbf d}\,\hat x(\mathbf k)`, source: CITE.inav,
      fix: fix(t.fixes.motion, { correction: "nonrigid", ...(incoherent ? {} : { trajectory: target }) }, c.method === "zf" ? "cs" : undefined),
    });
  }
  if (moving && p.correction === "gated" && info.gateEfficiency < 0.65)
    out.push({ id: "gate", severity: "warn", title: t.rules.gate.title, body: t.rules.gate.body(Math.round(info.gateEfficiency * 100), f(info.rEff, 1)), source: CITE.inav, equation: String.raw`R_\mathrm{eff}=R/\eta_\mathrm{gate}`, fix: fix(t.fixes.nonrigid, { correction: "nonrigid" }) });
  if (!incoherent && p.r >= 1.5 && !uncorrected)
    out.push({ id: "coherent", severity: "warn", title: t.rules.coherent.title, body: t.rules.coherent.body(f(p.r, 1)), source: CITE.lustig, equation: String.raw`x_\mathrm{zf}=\mathcal F^{-1}(M\hat x)=x*\mathcal F^{-1}M`, fix: fix(t.fixes.poisson, { trajectory: target }, c.method === "zf" ? "cs" : undefined) });
  if (noisy && !(uncorrected && p.b0 < 1 && p.r >= 2) && p.averages < 16)
    out.push({ id: "noise", severity: "warn", title: t.rules.noise.title, body: t.rules.noise.body(f(info.thermalSnr), p.b0), source: CITE.hoult, equation: String.raw`\mathrm{SNR}\propto \frac{B_0^{2}}{\sqrt{a\,B_0^{1/2}+b\,B_0^{2}}}\;\Delta V\,\sqrt{N_\mathrm{avg}}`, fix: fix(t.fixes.averages(wanted), { averages: wanted, lambda: lambdaFor(wanted) }) });
  if (c.method === "zf" && p.r >= 2 && incoherent && !uncorrected)
    out.push({ id: "zf", severity: "info", title: t.rules.zf.title, body: t.rules.zf.body(), source: CITE.lustig, equation: String.raw`\hat x=\arg\min_x \tfrac12\lVert M\mathcal F x-y\rVert_2^2+\lambda\,\mathrm{TV}(x)`, fix: fix(t.fixes.cs, { lambda: lambdaFor(p.averages) }, "cs") });
  const best = suggestedLambda(info.sigma);
  if (c.method === "cs" && !uncorrected && (p.lambda > best * 3 || p.lambda < best / 3))
    out.push({ id: "lambda", severity: "info", title: t.rules.lambda.title, body: t.rules.lambda.body(f(p.lambda, 4), f(roundLambda(best), 3)), source: CITE.lustig, equation: String.raw`\lambda\uparrow\;\Rightarrow\;\text{bias}\uparrow,\ \text{variance}\downarrow`, fix: fix(t.fixes.lambda(f(roundLambda(best), 3)), { lambda: roundLambda(best) }) });
  if (p.anatomy === "brain" && info.cnr < 1.5 && info.thermalSnr > 4)
    out.push({ id: "contrast", severity: "info", title: t.rules.contrast.title, body: t.rules.contrast.body(f(info.cnr, 1)), equation: String.raw`S=\rho\,(1-e^{-T_R/T_1})\,e^{-T_E/T_2}`, source: CITE.low, fix: fix(t.fixes.t2, { sequence: "se", tr: 4000, te: 90, flip: 90 }) });
  if (p.sequence === "gre" && c.level > 1) {
    const e = Math.round(ernstAngle(p.tr, relaxation(p.anatomy === "brain" ? "gm" : "myocardium", p.b0).t1));
    if (Math.abs(p.flip - e) > 22) out.push({ id: "ernst", severity: "info", title: t.rules.ernst.title, body: t.rules.ernst.body(p.flip, e), equation: String.raw`\cos\alpha_E=e^{-T_R/T_1}`, fix: fix(t.fixes.ernst(e), { flip: e }) });
  }
  if (p.sequence === "bssfp" && p.b0 >= 2.5) out.push({ id: "banding", severity: "info", title: t.rules.banding.title, body: t.rules.banding.body(), equation: String.raw`\Delta f_\mathrm{band}=1/T_R`, source: CITE.low, fix: fix(t.fixes.field(1.5), { b0: 1.5 }) });
  if (c.method === "ai") out.push({ id: "ai", severity: "info", title: t.rules.ai.title, body: t.rules.ai.body(), source: CITE.antun, equation: String.raw`x_{k+1}=\arg\min_x\lVert M\mathcal F x-y\rVert^2+\lambda_k\lVert x-D_\theta(x_k)\rVert^2` });
  if (!out.some((i) => i.severity === "warn")) {
    const m = res.images[c.method]?.metrics;
    const r = Math.min(8, p.r + 1);
    if (m) out.unshift({ id: "mriOk", severity: "ok", title: t.rules.mriOk.title, body: t.rules.mriOk.body(f(m.psnr, 1), f(m.ssim, 2)), ...(r > p.r ? { fix: fix(t.fixes.r(r), { r }) } : {}) });
  }
  return out;
}

function neuroRules(c: CopilotContext, { t, f }: Tools): Insight[] {
  const p = c.params.neuro;
  const r = c.results.neuro;
  if (!r) return [];
  const out: Insight[] = [];
  const fix = (label: string, patch: Partial<NeuroParams>): Fix => ({ label, patch });
  if (p.lowCut > 7.5 || p.highCut < 24)
    out.push({ id: "band", severity: "warn", title: t.rules.band.title, body: t.rules.band.body(f(p.lowCut, 1), f(p.highCut)), source: CITE.erd, equation: String.raw`\mathrm{ERD}\,\%=\frac{P_\mathrm{task}-P_\mathrm{rest}}{P_\mathrm{rest}}\cdot 100`, fix: fix(t.fixes.band, { lowCut: 1, highCut: 45 }) });
  if (p.eog >= 30 && !p.ica) out.push({ id: "ocular", severity: "warn", title: t.rules.ocular.title, body: t.rules.ocular.body(p.eog), source: CITE.ica, equation: String.raw`\mathbf x=A\,\mathbf s,\qquad \hat{\mathbf x}=A\,\mathrm{diag}(\mathbf m)\,W\mathbf x`, fix: fix(t.fixes.ica, { ica: true }) });
  if (p.notch !== 50 && p.highCut > 44) out.push({ id: "mains", severity: "warn", title: t.rules.mains.title, body: t.rules.mains.body(p.notch), equation: String.raw`H(z)=\frac{1-2\cos\omega_0\,z^{-1}+z^{-2}}{1-2r\cos\omega_0\,z^{-1}+r^2z^{-2}}`, fix: fix(t.fixes.notch, { notch: 50 }) });
  if (p.emg >= 16) out.push({ id: "muscle", severity: "warn", title: t.rules.muscle.title, body: t.rules.muscle.body(p.emg), source: CITE.ica, fix: p.ica && p.highCut <= 35 ? undefined : fix(t.fixes.emg, { ica: true, highCut: 35 }) });
  const [lo, hi] = wilson(r.decoder.accuracy, r.decoder.trials);
  if (lo < 0.45 && !out.some((i) => i.id === "band"))
    out.push({ id: "chance", severity: "warn", title: t.rules.chance.title, body: t.rules.chance.body(f(r.decoder.accuracy * 100), f(lo * 100), f(hi * 100)), source: CITE.erd, equation: String.raw`\hat p\pm 1.96\sqrt{\hat p(1-\hat p)/n}`, ...(p.erd < 0.55 ? { fix: fix(t.fixes.trained, { erd: 0.7 }) } : {}) });
  if (p.lowCut < 0.5 && p.ica) out.push({ id: "drift", severity: "info", title: t.rules.drift.title, body: t.rules.drift.body(f(p.lowCut, 1)), fix: fix(t.fixes.band, { lowCut: 1 }) });
  if (!out.some((i) => i.severity === "warn")) out.unshift({ id: "neuroOk", severity: "ok", title: t.rules.neuroOk.title, body: t.rules.neuroOk.body(f(r.snrMean, 1), f(r.decoder.accuracy * 100)), ...(p.ica && p.eog > 0 ? { fix: fix(t.fixes.icaOff, { ica: false }) } : {}) });
  return out;
}

function bioRules(c: CopilotContext, { t, f }: Tools): Insight[] {
  const p = c.params.bio;
  const r = c.results.bio;
  if (!r) return [];
  const out: Insight[] = [];
  const fix = (label: string, patch: Partial<BioParams>): Fix => ({ label, patch });
  if (!r.fem.converged) out.push({ id: "diverged", severity: "warn", title: t.rules.diverged.title, body: t.rules.diverged.body(f(r.fem.reached, 1)), source: CITE.hgo, fix: fix(t.fixes.soften, { modulus: p.organ === "heart" ? 40 : 15, load: Math.min(p.load, 8) }) });
  if (r.pinn) {
    const pde = String.raw`\mathcal L=\tfrac1n\textstyle\sum_i|u_\theta(r_i)-u_i|^2+\lambda\,\lVert u''+\tfrac{u'}r-\tfrac{u}{r^2}\rVert^2`;
    const off = Math.abs(r.pinn.eHat / p.modulus - 1);
    if (p.logLambda > 0.4 && off > 0.15) out.push({ id: "over", severity: "warn", title: t.rules.over.title, body: t.rules.over.body(f(r.pinn.eHat), p.modulus), source: CITE.pinn, equation: pde, fix: fix(t.fixes.weight, { logLambda: -1 }) });
    else if (p.logLambda < -1.9 && off > 0.15) out.push({ id: "under", severity: "warn", title: t.rules.under.title, body: t.rules.under.body(f(r.pinn.eHat), p.modulus), source: CITE.pinn, equation: pde, fix: fix(t.fixes.weight, { logLambda: -1 }) });
  }
  if (p.organ === "lung") {
    const l = r.lung;
    if (l.driving > 15) {
      let vt = p.vt;
      while (vt > 4 && ventilate({ ...p, vt }).driving > 14) vt -= 0.5;
      out.push({ id: "driving", severity: "warn", title: t.rules.driving.title, body: t.rules.driving.body(f(l.driving, 1), p.vt), source: CITE.amato, equation: String.raw`\Delta P=P_\mathrm{plat}-\mathrm{PEEP}=V_T/C_{rs}`, ...(vt < p.vt ? { fix: fix(t.fixes.vt(vt), { vt }) } : {}) });
    }
    if (l.power > 17) {
      let rr = p.rr;
      while (rr > 10 && ventilate({ ...p, rr }).power > 16) rr--;
      out.push({ id: "power", severity: "warn", title: t.rules.power.title, body: t.rules.power.body(f(l.power, 1)), source: CITE.serpa, equation: String.raw`MP=0.098\cdot RR\cdot V_T\,(P_\mathrm{peak}-\tfrac12\Delta P)`, ...(rr < p.rr ? { fix: fix(t.fixes.rr(rr), { rr }) } : {}) });
    }
    if (l.trapped > 60) out.push({ id: "trapped", severity: "info", title: t.rules.trapped.title, body: t.rules.trapped.body(f(l.trapped)), equation: String.raw`V(t)=V_T\,e^{-t/(R\,C)}`, ...(p.rr > 12 ? { fix: fix(t.fixes.rr(Math.max(10, p.rr - 6)), { rr: Math.max(10, p.rr - 6) }) } : {}) });
    if (!out.some((i) => i.severity === "warn")) out.unshift({ id: "lungOk", severity: "ok", title: t.rules.lungOk.title, body: t.rules.lungOk.body(f(l.driving, 1), f(l.strain, 2)), source: CITE.chiumello, ...(p.aeration > 0.5 ? { fix: fix(t.fixes.injure, { aeration: 0.35 }) } : {}) });
    return out;
  }
  if (r.pv.ef < 0.45) out.push({ id: "ef", severity: "warn", title: t.rules.ef.title, body: t.rules.ef.body(f(r.pv.ef * 100)), source: CITE.suga, equation: String.raw`P_{es}=E_{es}\,(V_{es}-V_0)`, fix: fix(t.fixes.contract, { contractility: 2.6 }) });
  if (p.modulus > 75) out.push({ id: "filling", severity: "warn", title: t.rules.filling.title, body: t.rules.filling.body(f(r.pv.edv)), source: CITE.hgo, equation: String.raw`P_{ed}=A\,(e^{\beta(E)(V-V_0)}-1)`, fix: fix(t.fixes.soften, { modulus: 40 }) });
  if (r.fem.peak.value > 45) out.push({ id: "stress", severity: "info", title: t.rules.stress.title, body: t.rules.stress.body(f(r.fem.peak.value, 1)), source: CITE.hgo, equation: String.raw`\bar\sigma_\theta\approx \frac{P\,r}{h}`, ...(p.load > 5 ? { fix: fix(`${dictionaries[c.lang].bio.load}: 4 kPa`, { load: 4 }) } : {}) });
  if (p.nu >= 0.49) out.push({ id: "locking", severity: "info", title: t.rules.locking.title, body: t.rules.locking.body(), equation: String.raw`\kappa=\frac{E}{3(1-2\nu)}`, fix: fix(t.fixes.nu, { nu: 0.48 }) });
  if (!out.some((i) => i.severity === "warn")) out.unshift({ id: "heartOk", severity: "ok", title: t.rules.heartOk.title, body: t.rules.heartOk.body(f(r.pv.ef * 100), f(r.fem.peak.value, 1)), source: CITE.hgo, ...(p.fiber > 0 ? { fix: fix(t.fixes.fiber, { fiber: 0 }) } : {}) });
  return out;
}

function explain(c: CopilotContext, { t }: Tools): Insight[] {
  if (c.discipline === "mri")
    return [{ id: "explainMri", severity: "info", title: t.rules.explainMri.title, body: t.rules.explainMri.body(), source: c.method === "ai" ? CITE.modl : CITE.lustig, equation: String.raw`\hat x=\arg\min_x\;\tfrac12\lVert M\mathcal F x-y\rVert_2^2+\lambda\,\mathcal R(x)` }];
  if (c.discipline === "neuro")
    return [{ id: "explainNeuro", severity: "info", title: t.rules.explainNeuro.title, body: t.rules.explainNeuro.body(), source: CITE.erd, equation: String.raw`\hat y=\arg\max_c\;\mathbf w_c^{\top}\log\mathbf P+b_c` }];
  return c.params.bio.organ === "heart"
    ? [{ id: "explainHeart", severity: "info", title: t.rules.explainHeart.title, body: t.rules.explainHeart.body(), source: CITE.hgo, equation: String.raw`W=\tfrac{a}{2b}\big(e^{b(I_1-3)}-1\big)+\tfrac{a_f}{2b_f}\big(e^{b_f(I_4-1)^2}-1\big)` }]
    : [{ id: "explainLung", severity: "info", title: t.rules.explainLung.title, body: t.rules.explainLung.body(), source: CITE.chiumello, equation: String.raw`P_L=E_\mathrm{spec}\,\frac{\Delta V}{V_0}` }];
}

function experiment(c: CopilotContext, { t }: Tools): Insight[] {
  if (c.discipline === "mri") return [{ id: "tryField", severity: "info", title: t.rules.tryField.title, body: t.rules.tryField.body(), source: CITE.low, fix: { label: t.fixes.field(c.params.mri.b0 === 0.55 ? 1.5 : 0.55), patch: { b0: c.params.mri.b0 === 0.55 ? 1.5 : 0.55 } } }];
  if (c.discipline === "neuro") return [{ id: "tryErd", severity: "info", title: t.rules.tryErd.title, body: t.rules.tryErd.body(), source: CITE.erd, fix: { label: t.fixes.weakErd, patch: { erd: Number((c.params.neuro.erd / 2).toFixed(2)) } } }];
  return c.params.bio.organ === "heart"
    ? [{ id: "tryFail", severity: "info", title: t.rules.tryFail.title, body: t.rules.tryFail.body(), source: CITE.suga, fix: { label: t.fixes.failing, patch: { contractility: Math.max(0.8, c.params.bio.contractility / 2) } } }]
    : [{ id: "tryInjury", severity: "info", title: t.rules.tryInjury.title, body: t.rules.tryInjury.body(), source: CITE.chiumello, fix: { label: t.fixes.injure, patch: { aeration: 0.35 } } }];
}

const RANK = { warn: 0, ok: 1, info: 2 } as const;

/** Synchronous rule evaluation, exported so tests can check that each fix does what it says. */
export function localAnalysis(c: CopilotContext): Insight[] {
  const tools: Tools = { t: dictionaries[c.lang].copilot, f: (v, d = 0) => formatNumber(v, d, c.lang) };
  if (c.intent === "explain") return explain(c, tools).map((i) => localize(i, c.lang));
  if (c.intent === "experiment") return experiment(c, tools).map((i) => localize(i, c.lang));
  const list = c.discipline === "mri" ? mriRules(c, tools) : c.discipline === "neuro" ? neuroRules(c, tools) : bioRules(c, tools);
  return list.sort((a, b) => RANK[a.severity] - RANK[b.severity]).map((i) => localize(i, c.lang));
}

/** Spanish and German write decimals with a comma. */
const localize = (i: Insight, lang: Lang): Insight => {
  if (lang === "en") return i;
  const f = (s: string) => s.replace(/(\d)\.(\d)/g, "$1,$2");
  return { ...i, title: f(i.title), body: f(i.body), ...(i.fix ? { fix: { ...i.fix, label: f(i.fix.label) } } : {}) };
};

export const localProvider: CopilotProvider = { name: "local", analyze: async (c) => localAnalysis(c) };

const isInsight = (v: unknown): v is Insight => {
  const o = v as Partial<Insight> | null;
  return !!o && typeof o.id === "string" && typeof o.title === "string" && typeof o.body === "string" && ["warn", "info", "ok"].includes(String(o.severity));
};
const summary = (c: CopilotContext) => ({
  mri: c.results.mri && { info: c.results.mri.info, metrics: Object.fromEntries(Object.entries(c.results.mri.images).map(([k, v]) => [k, v.metrics])) },
  neuro: c.results.neuro && { snr: c.results.neuro.snrMean, bands: c.results.neuro.bands, decoder: { accuracy: c.results.neuro.decoder.accuracy, trials: c.results.neuro.decoder.trials }, excluded: c.results.neuro.excluded },
  bio: c.results.bio && { peakStress: c.results.bio.fem.peak.value, converged: c.results.bio.fem.converged, ef: c.results.bio.pv.ef, edp: c.results.bio.pv.edp, stiffness: c.results.bio.pinn?.eHat ?? null, lung: { driving: c.results.bio.lung.driving, power: c.results.bio.lung.power, strain: c.results.bio.lung.strain } },
});

/** Sends the live state as JSON and expects an array of `Insight` back. */
export const httpProvider = (url: string): CopilotProvider => ({
  name: "remote",
  async analyze(c, signal) {
    const response = await fetch(url, {
      method: "POST", signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discipline: c.discipline, level: c.level, lang: c.lang, intent: c.intent, method: c.method, params: c.params[c.discipline], results: summary(c)[c.discipline], local: localAnalysis(c) }),
    });
    if (!response.ok) throw new Error(`Copilot endpoint answered ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(isInsight)) throw new Error("Copilot endpoint returned an unexpected shape");
    return data.map((i) => ({ ...i, source: i.source && /^https:\/\//.test(i.source.url) ? i.source : undefined }));
  },
});

const endpoint: string | undefined = import.meta.env?.VITE_COPILOT_URL;
export const copilot: CopilotProvider = endpoint ? httpProvider(endpoint) : localProvider;
