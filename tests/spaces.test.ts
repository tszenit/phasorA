import { describe, expect, it } from "vitest";
import { canExtra, canUse, OFFER, perMonth, pesos, PLAN_IDS, PLANS, planOf, saving, total, TRIAL_DAYS, type Account, type PlanId } from "../src/data/plans";
import { PROFILES } from "../src/data/profiles";
import { SPACE_VIEWS } from "../src/data/spaces";
import { spacesDe } from "../src/i18n/spaces/de";
import { spacesEn } from "../src/i18n/spaces/en";
import { spacesEs } from "../src/i18n/spaces/es";
import { DIAGNOSES } from "../src/engines/mri/bench";
import { DEFAULT_MRI } from "../src/data/parameters";
import { acquire } from "../src/engines/mri/mriEngine";
import { buildUp } from "../src/services/buildup";
import { challenge } from "../src/services/challenge";
import { toCsv } from "../src/services/notebook";

const NOW = 1_800_000_000_000;
const account = (plan: PlanId, trialEnds: number | null = null, provider: Account["provider"] = "google"): Account => ({ provider, name: "", plan, billing: "monthly", trialEnds, since: NOW });

describe("plans", () => {
  it("states prices and savings that follow from each other", () => {
    expect(total("student", "yearly")).toBe(59_900);
    expect(perMonth("student", "yearly")).toBe(4992);
    expect(saving("academic")).toBe(19);
    expect(saving("lab")).toBe(20);
    expect(saving("student")).toBe(0);
    expect([pesos(0), pesos(2990), pesos(599_900), pesos(1_234_567)]).toEqual(["$0", "$2.990", "$599.900", "$1.234.567"]);
  });
  it("offers only plans that open the space, and never charges for patient basics", () => {
    for (const space of PROFILES) for (const plan of OFFER[space]) expect(PLANS[plan].spaces).toContain(space);
    for (const plan of PLAN_IDS) expect(PLANS[plan].spaces).toContain("patient");
    expect(canUse(null, "patient")).toBe("ok");
  });
  it("asks for an account first, then for a plan", () => {
    expect(canUse(null, "student", NOW)).toBe("account");
    expect(canUse(account("free", null, "guest"), "student", NOW)).toBe("account");
    expect(canUse(account("free"), "student", NOW)).toBe("plan");
    expect(canUse(account("student"), "student", NOW)).toBe("ok");
    expect(canUse(account("student"), "researcher", NOW)).toBe("plan");
    expect(canUse(account("academic"), "researcher", NOW)).toBe("ok");
  });
  it("falls back to the free plan when the trial ends", () => {
    const trial = account("clinician", NOW + TRIAL_DAYS * 86_400_000);
    expect(canUse(trial, "clinician", NOW)).toBe("ok");
    expect(planOf(trial, NOW + 15 * 86_400_000)).toBe("free");
    expect(canUse(trial, "clinician", NOW + 15 * 86_400_000)).toBe("plan");
    expect(canExtra(trial, NOW + 15 * 86_400_000)).toBe("plan");
  });
  it("gives every paid plan the patient extras", () => {
    for (const plan of PLAN_IDS) expect(canExtra(account(plan), NOW)).toBe(plan === "free" ? "plan" : "ok");
  });
});

describe("spaces", () => {
  it("starts each one at its own home, never at the chat", () => {
    for (const p of PROFILES) { expect(SPACE_VIEWS[p][0]).toBe("home"); expect(SPACE_VIEWS[p].at(-1)).toBe("chat"); }
    expect(new Set(PROFILES.map((p) => SPACE_VIEWS[p].join())).size).toBe(4);
  });
  it("has the same texts in the three languages", () => {
    const shape = (v: unknown, at = ""): string[] => (typeof v === "object" && v !== null ? Object.entries(v).flatMap(([k, x]) => shape(x, `${at}.${k}`)) : [`${at}:${typeof v}`]);
    expect(shape(spacesEs)).toEqual(shape(spacesEn));
    expect(shape(spacesDe)).toEqual(shape(spacesEn));
  });
});

describe("daily challenge", () => {
  it("always offers four different answers with the right one among them", () => {
    const seen = new Set<string>();
    for (let turn = 0; turn < 100; turn++) {
      const c = challenge(20_820, turn);
      seen.add(c.item.id);
      expect(new Set(c.options).size).toBe(4);
      expect(c.options).toContain(c.item.diagnosis);
      expect(c.options.every((o) => DIAGNOSES.includes(o))).toBe(true);
    }
    expect(seen.size).toBe(100);
  });
  it("is the same for everyone on one day", () => expect(challenge(20_000, 3)).toEqual(challenge(20_000, 3)));
  it("does not give the answer away by its position", () => {
    const at = [0, 0, 0, 0];
    for (let t = 0; t < 400; t++) { const c = challenge(20_000 + (t >> 5), t); at[c.options.indexOf(c.item.diagnosis)]++; }
    for (const n of at) expect(n).toBeGreaterThan(60);
  });
});

describe("k-space build-up", () => {
  it("approaches the image as k-space fills and ends on it", () => {
    const image = acquire({ ...DEFAULT_MRI, r: 1 }, { fast: true }).reference;
    const frames = buildUp(image, 8);
    const err = frames.map((f) => Math.sqrt(f.reduce((s, v, i) => s + (v - image[i]) ** 2, 0)));
    for (let i = 1; i < err.length; i++) expect(err[i]).toBeLessThanOrEqual(err[i - 1] + 1e-9);
    expect(err.at(-1)! / Math.hypot(...image.slice(0, 1), Math.sqrt(image.reduce((s, v) => s + v * v, 0)))).toBeLessThan(1e-4);
  });
});

describe("notebook export", () => {
  it("quotes separators and disarms spreadsheet formulas", () => {
    const row = toCsv([{ id: "1", at: 0, experiment: '=SUM(A1), "x"', metric: "psnr", expect: "decrease", first: 34.3, last: 27.3, held: true }]).split("\n")[1];
    expect(row).toBe(`1970-01-01T00:00:00.000Z,"'=SUM(A1), ""x""",psnr,decrease,34.3,27.3,true`);
  });
});
