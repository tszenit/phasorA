import { N } from "../engines/mri/types";
import { complexImage, plan } from "../engines/shared/fft";

/**
 * The image a scanner would have after filling k-space out to each radius, from the centre outwards.
 * A real inverse transform per frame, not a blur.
 */
export function buildUp(image: Float32Array, frames: number): Float32Array[] {
  const fft = plan(N);
  const src = complexImage(N * N);
  src.re.set(image);
  const k = fft.forward2(src);
  const part = complexImage(N * N);
  const out: Float32Array[] = [];
  for (let f = 1; f <= frames; f++) {
    // Slow at first: the centre holds the shapes, the rim holds the edges
    const r = 2 + (N * 0.71 - 2) * (f / frames) ** 2.4;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const on = Math.hypot(x - N / 2, y - N / 2) <= r;
      part.re[i] = on ? k.re[i] : 0;
      part.im[i] = on ? k.im[i] : 0;
    }
    const back = fft.inverse2(part);
    const mag = new Float32Array(N * N);
    for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(back.re[i], back.im[i]);
    out.push(mag);
  }
  return out;
}
