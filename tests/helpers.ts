import type { MriParams } from "../src/engines/mri/types";
export const base: MriParams = {
  anatomy: "brain", sequence: "se", b0: 1.5, tr: 4000, te: 90, flip: 90, slice: 5, averages: 1, matrix: 256,
  r: 4, trajectory: "poisson", motion: "none", motionAmp: 0, correction: "off", lambda: 0.003,
};
