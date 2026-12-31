import type { Metrics } from "./types";

/** Separable Gaussian filter with mirrored edges, matching scipy's default. */
function gaussian(src: Float32Array | Float64Array, n: number, sigma: number): Float64Array {
  const r = Math.floor(3.5 * sigma + 0.5);
  const w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = w.reduce((a, b) => a + b, 0);
  const mirror = (i: number) => (i < 0 ? -i - 1 : i >= n ? 2 * n - 1 - i : i);
  const tmp = new Float64Array(n * n);
  const out = new Float64Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let v = 0;
      if (x >= r && x < n - r) for (let k = -r; k <= r; k++) v += w[k + r] * src[y * n + x + k];
      else for (let k = -r; k <= r; k++) v += w[k + r] * src[y * n + mirror(x + k)];
      tmp[y * n + x] = v / sum;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let v = 0;
      if (y >= r && y < n - r) for (let k = -r; k <= r; k++) v += w[k + r] * tmp[(y + k) * n + x];
      else for (let k = -r; k <= r; k++) v += w[k + r] * tmp[mirror(y + k) * n + x];
      out[y * n + x] = v / sum;
    }
  return out;
}

/** Mean structural similarity (Wang et al. 2004), sigma 1.5, K1 = 0.01, K2 = 0.03. */
export function ssim(a: Float32Array, b: Float32Array, n: number, range: number): number {
  const len = n * n;
  const mul = (p: Float32Array, q: Float32Array) => {
    const o = new Float64Array(len);
    for (let i = 0; i < len; i++) o[i] = p[i] * q[i];
    return o;
  };
  const ma = gaussian(a, n, 1.5);
  const mb = gaussian(b, n, 1.5);
  const aa = gaussian(mul(a, a), n, 1.5);
  const bb = gaussian(mul(b, b), n, 1.5);
  const ab = gaussian(mul(a, b), n, 1.5);
  const c1 = (0.01 * range) ** 2;
  const c2 = (0.03 * range) ** 2;
  let sum = 0;
  let count = 0;
  const pad = 5;
  for (let y = pad; y < n - pad; y++)
    for (let x = pad; x < n - pad; x++) {
      const i = y * n + x;
      const va = aa[i] - ma[i] * ma[i];
      const vb = bb[i] - mb[i] * mb[i];
      const cov = ab[i] - ma[i] * mb[i];
      sum += ((2 * ma[i] * mb[i] + c1) * (2 * cov + c2)) / ((ma[i] ** 2 + mb[i] ** 2 + c1) * (va + vb + c2));
      count++;
    }
  return sum / count;
}

export function computeMetrics(img: Float32Array, ref: Float32Array, n: number, roi?: Uint8Array): Metrics {
  let max = 0;
  let se = 0;
  let energy = 0;
  let count = 0;
  let mean = 0;
  let em = 0;
  let e2 = 0;
  for (let i = 0; i < ref.length; i++) {
    max = Math.max(max, ref[i]);
    const e = img[i] - ref[i];
    se += e * e;
    energy += ref[i] * ref[i];
    if (roi?.[i]) {
      count++;
      mean += img[i];
      em += e;
      e2 += e * e;
    }
  }
  const mse = se / ref.length;
  const sd = count ? Math.sqrt(Math.max(1e-20, e2 / count - (em / count) ** 2)) : 1;
  return {
    psnr: 10 * Math.log10((max * max) / Math.max(mse, 1e-20)),
    ssim: ssim(img, ref, n, max),
    nrmse: Math.sqrt(se / energy),
    snr: count ? mean / count / sd : 0,
  };
}
