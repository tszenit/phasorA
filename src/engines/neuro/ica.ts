import { Rng } from "../shared/rng";
import { eigenSymmetric, matmul, transpose, zeros, type Matrix } from "../shared/linalg";

export interface IcaModel {
  /** sources = unmixing * (x - mean) */
  unmixing: Matrix;
  mixing: Matrix;
  mean: number[];
  iterations: number;
}

const symmetricOrthonormal = (w: Matrix): Matrix => {
  const { values, vectors } = eigenSymmetric(matmul(w, transpose(w)));
  const d = values.map((v, i) => values.map((_, j) => (i === j ? 1 / Math.sqrt(Math.max(v, 1e-12)) : 0)));
  return matmul(matmul(matmul(vectors, d), transpose(vectors)), w);
};

/** Symmetric FastICA with the logcosh contrast (Hyvarinen 1999). */
export function fastIca(x: Float32Array[], maxIter = 80): IcaModel {
  const n = x.length;
  const stride = 2;
  const T = Math.floor(x[0].length / stride);
  const mean = x.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
  const cov = zeros(n, n);
  for (let i = 0; i < n; i++)
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let t = 0; t < T; t++) s += (x[i][t * stride] - mean[i]) * (x[j][t * stride] - mean[j]);
      cov[i][j] = cov[j][i] = s / T;
    }
  const { values, vectors } = eigenSymmetric(cov);
  const white = values.map((v, i) => vectors.map((r) => r[i] / Math.sqrt(Math.max(v, 1e-9))));
  const dewhite = vectors.map((r) => r.map((v, i) => v * Math.sqrt(Math.max(values[i], 1e-9))));
  const z = white.map((row) => {
    const o = new Float64Array(T);
    for (let c = 0; c < n; c++) for (let t = 0; t < T; t++) o[t] += row[c] * (x[c][t * stride] - mean[c]);
    return o;
  });
  const rng = new Rng(42);
  let w = symmetricOrthonormal(Array.from({ length: n }, () => Array.from({ length: n }, () => rng.normal())));
  const y = new Float64Array(T);
  let it = 0;
  for (; it < maxIter; it++) {
    const next = zeros(n, n);
    for (let k = 0; k < n; k++) {
      y.fill(0);
      for (let c = 0; c < n; c++) for (let t = 0; t < T; t++) y[t] += w[k][c] * z[c][t];
      let dg = 0;
      for (let t = 0; t < T; t++) {
        const g = Math.tanh(y[t]);
        y[t] = g;
        dg += 1 - g * g;
      }
      for (let c = 0; c < n; c++) {
        let s = 0;
        for (let t = 0; t < T; t++) s += y[t] * z[c][t];
        next[k][c] = s / T - (dg / T) * w[k][c];
      }
    }
    const wn = symmetricOrthonormal(next);
    let worst = 0;
    for (let k = 0; k < n; k++) {
      let d = 0;
      for (let c = 0; c < n; c++) d += wn[k][c] * w[k][c];
      worst = Math.max(worst, Math.abs(Math.abs(d) - 1));
    }
    w = wn;
    if (worst < 1e-4) break;
  }
  return { unmixing: matmul(w, white), mixing: matmul(dewhite, transpose(w)), mean, iterations: it };
}
