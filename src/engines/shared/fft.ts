/** Radix-2 FFT with orthonormal, centred 2D transforms. */
export interface ComplexImage {
  re: Float32Array;
  im: Float32Array;
}

export const complexImage = (n: number): ComplexImage => ({
  re: new Float32Array(n),
  im: new Float32Array(n),
});

export const cloneComplex = (a: ComplexImage): ComplexImage => ({ re: a.re.slice(), im: a.im.slice() });

export class FFT {
  readonly n: number;
  private rev: Uint32Array;
  private cos: Float64Array;
  private sin: Float64Array;
  private tr: Float64Array;
  private ti: Float64Array;

  constructor(n: number) {
    if (n < 2 || (n & (n - 1)) !== 0) throw new Error(`FFT size must be a power of two, got ${n}`);
    this.n = n;
    const bits = Math.log2(n);
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.cos = new Float64Array(n / 2);
    this.sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    this.tr = new Float64Array(n);
    this.ti = new Float64Array(n);
  }

  /** In-place, unnormalised. `sign` -1 is the forward transform. */
  transform(re: Float64Array, im: Float64Array, sign: -1 | 1): void {
    const { n, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const a = re[i];
        re[i] = re[j];
        re[j] = a;
        const b = im[i];
        im[i] = im[j];
        im[j] = b;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sign * sin[k * step];
        for (let p = k; p < n; p += size) {
          const q = p + half;
          const xr = re[q] * wr - im[q] * wi;
          const xi = re[q] * wi + im[q] * wr;
          re[q] = re[p] - xr;
          im[q] = im[p] - xi;
          re[p] += xr;
          im[p] += xi;
        }
      }
    }
  }

  /**
   * Centred orthonormal 2D transform of an n x n image, out of place.
   * fftshift is folded into a checkerboard sign, valid because n is a multiple of 4.
   */
  transform2(src: ComplexImage, sign: -1 | 1, dst: ComplexImage = complexImage(this.n * this.n)): ComplexImage {
    const { n, tr, ti } = this;
    const scale = 1 / n;
    for (let y = 0; y < n; y++) {
      const o = y * n;
      for (let x = 0; x < n; x++) {
        const s = (x + y) & 1 ? -1 : 1;
        tr[x] = s * src.re[o + x];
        ti[x] = s * src.im[o + x];
      }
      this.transform(tr, ti, sign);
      for (let x = 0; x < n; x++) {
        dst.re[o + x] = tr[x];
        dst.im[o + x] = ti[x];
      }
    }
    for (let x = 0; x < n; x++) {
      for (let y = 0, p = x; y < n; y++, p += n) {
        tr[y] = dst.re[p];
        ti[y] = dst.im[p];
      }
      this.transform(tr, ti, sign);
      for (let y = 0, p = x; y < n; y++, p += n) {
        const s = (x + y) & 1 ? -scale : scale;
        dst.re[p] = s * tr[y];
        dst.im[p] = s * ti[y];
      }
    }
    return dst;
  }

  forward2(src: ComplexImage, dst?: ComplexImage): ComplexImage {
    return this.transform2(src, -1, dst);
  }
  inverse2(src: ComplexImage, dst?: ComplexImage): ComplexImage {
    return this.transform2(src, 1, dst);
  }
}

const plans = new Map<number, FFT>();
export function plan(n: number): FFT {
  let p = plans.get(n);
  if (!p) plans.set(n, (p = new FFT(n)));
  return p;
}
