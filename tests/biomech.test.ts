import { describe, expect, it } from "vitest";
import { solveVentricle } from "../src/engines/biomech/fem";
import { actionPotential, pvLoop } from "../src/engines/biomech/cardio";
import { ventilate } from "../src/engines/biomech/lung";
import { material, stressStrain, uniaxial } from "../src/engines/biomech/material";
import { pinnLoss, TinyPinn, trainPinn, tubeProblem } from "../src/engines/biomech/pinn";
import type { BioParams } from "../src/engines/biomech/types";

const p: BioParams = { organ: "heart", modulus: 40, load: 4, viscosity: 3, fiber: 60, logLambda: -1, nu: 0.48, contractility: 2.4, preload: 10, vt: 6, peep: 8, rr: 18, aeration: 1 };

describe("finite elements", () => {
  it("converges quadratically at small and large load", () => {
    const r = solveVentricle(p);
    expect(r.converged).toBe(true);
    expect(r.residuals.at(-1)!).toBeLessThan(1e-4);
    expect(solveVentricle({ ...p, load: 15 }).converged).toBe(true);
  });
  it("approaches the Lame hoop stress for a tiny load", () => {
    // Isotropic wall, inner-surface stress of a thick tube: p (ro^2+ri^2)/(ro^2-ri^2)
    const r = solveVentricle({ ...p, modulus: 150, load: 0.5 }, { fibres: false, septalLoad: false });
    const lame = (0.5 * (32.1 ** 2 + 22.5 ** 2)) / (32.1 ** 2 - 22.5 ** 2);
    const inner = Array.from(r.hoop).filter((_, i) => i % (r.nR + 1) === 0);
    const mean = inner.reduce((a, b) => a + b, 0) / inner.length;
    expect(mean / lame).toBeGreaterThan(0.88);
    expect(mean / lame).toBeLessThan(1.12);
  });
  it("thins the wall as pressure rises", () => {
    const r = solveVentricle(p);
    expect(r.wall[1]).toBeLessThan(r.wall[0]);
  });
});

describe("material", () => {
  it("recovers E at small strain across the fibres", () => {
    const m = material({ ...p, nu: 0.4999 });
    expect(uniaxial(1.0005, m, 90) / 0.0005).toBeCloseTo(40, 0);
  });
  it("dissipates energy only when viscous", () => {
    expect(stressStrain({ ...p, viscosity: 0 }).dissipated).toBeCloseTo(0);
    expect(stressStrain(p).dissipated).toBeGreaterThan(0.1);
  });
});

describe("physiology", () => {
  it("gives a normal ejection fraction and responds to contractility", () => {
    const r = pvLoop(p);
    expect(r.ef).toBeGreaterThan(0.5);
    expect(r.ef).toBeLessThan(0.7);
    expect(pvLoop({ ...p, contractility: 1 }).ef).toBeLessThan(r.ef);
  });
  it("conducts at about 0.67 m/s along fibres and three times slower across", () => {
    const a = actionPotential({ fiber: 0 });
    const b = actionPotential({ fiber: 90 });
    expect(a.cv).toBeGreaterThan(0.6);
    expect(a.cv).toBeLessThan(0.75);
    expect(a.cv / b.cv).toBeCloseTo(3, 0);
  });
});

describe("PINN", () => {
  it("has exact gradients", () => {
    const net = new TinyPinn(5);
    const prob = tubeProblem(p);
    const g = new Float64Array(TinyPinn.SIZE);
    pinnLoss(net, prob, 0.3, g);
    const f = () => {
      const l = pinnLoss(net, prob, 0.3, null);
      return l.data + 0.3 * l.pde;
    };
    for (const i of [0, 9, 20, 40, 130, 295, 310, TinyPinn.SIZE - 1]) {
      const h = 1e-6;
      net.theta[i] += h;
      const up = f();
      net.theta[i] -= 2 * h;
      const dn = f();
      net.theta[i] += h;
      expect(g[i]).toBeCloseTo((up - dn) / (2 * h), 4);
    }
  });
  it("recovers the stiffness when physics and data are balanced", () => {
    const r = trainPinn(p);
    expect(Math.abs(r.eHat - 40) / 40).toBeLessThan(0.25);
  });
});

describe("ventilation", () => {
  const base = { vt: 6, peep: 8, rr: 18, aeration: 1 };
  it("gives a healthy compliance and a stiffer baby lung", () => {
    const healthy = ventilate(base);
    const injured = ventilate({ ...base, aeration: 0.3 });
    expect(healthy.compliance).toBeGreaterThan(75);
    expect(healthy.compliance).toBeLessThan(115);
    expect(injured.compliance).toBeGreaterThan(18);
    expect(injured.compliance).toBeLessThan(45);
    expect(injured.strain).toBeGreaterThan(healthy.strain * 1.5);
  });
  it("lowers driving pressure and mechanical power with a smaller tidal volume", () => {
    const a = ventilate({ ...base, aeration: 0.4, vt: 10 });
    const b = ventilate({ ...base, aeration: 0.4, vt: 6 });
    expect(b.driving).toBeLessThan(a.driving * 0.75);
    expect(b.power).toBeLessThan(a.power);
    expect(a.plateau - a.driving).toBeCloseTo(base.peep, 6);
  });
});
