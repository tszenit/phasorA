import type { Profile } from "./profiles";

/**
 * Plans, prices and what each one opens. Prices are hypotheses in Chilean pesos, tax included,
 * to be adjusted once the cost per answer is measured with real use.
 * This file only decides what the interface shows: a real service must check the same rules on its server.
 */
export const PLAN_IDS = ["free", "patient_plus", "student", "clinician", "researcher", "academic", "lab"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type Billing = "monthly" | "yearly";

export interface Plan {
  id: PlanId;
  /** Pesos per month, billed monthly */
  price: number;
  spaces: readonly Profile[];
  seats: number;
  /** Plans it bundles, with how many of each: the saving is computed, never typed */
  bundles?: readonly { plan: PlanId; count: number }[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", price: 0, spaces: ["patient"], seats: 1 },
  patient_plus: { id: "patient_plus", price: 2990, spaces: ["patient"], seats: 1 },
  student: { id: "student", price: 5990, spaces: ["patient", "student"], seats: 1 },
  clinician: { id: "clinician", price: 14990, spaces: ["patient", "clinician"], seats: 1 },
  researcher: { id: "researcher", price: 14990, spaces: ["patient", "researcher"], seats: 1 },
  academic: { id: "academic", price: 16990, spaces: ["patient", "student", "researcher"], seats: 1, bundles: [{ plan: "student", count: 1 }, { plan: "researcher", count: 1 }] },
  lab: { id: "lab", price: 59990, spaces: ["patient", "researcher"], seats: 5, bundles: [{ plan: "researcher", count: 5 }] },
};

export const TRIAL_DAYS = 14;
/** Yearly billing charges ten months */
export const YEARLY_MONTHS = 10;
export const FOUNDER_CODE = "FUNDADOR";
export const FOUNDER_MONTHS = 6;

/** Which plans to offer first to each kind of person, best fit first. */
export const OFFER: Record<Profile, readonly PlanId[]> = {
  patient: ["free", "patient_plus"],
  student: ["student", "academic"],
  clinician: ["clinician"],
  researcher: ["researcher", "academic", "lab"],
};

export const total = (plan: PlanId, billing: Billing): number => PLANS[plan].price * (billing === "yearly" ? YEARLY_MONTHS : 1);
export const perMonth = (plan: PlanId, billing: Billing): number => Math.round(total(plan, billing) / (billing === "yearly" ? 12 : 1));

/** Percent saved against buying the parts one by one. */
export function saving(plan: PlanId): number {
  const parts = PLANS[plan].bundles?.reduce((sum, b) => sum + PLANS[b.plan].price * b.count, 0);
  return parts ? Math.round((1 - PLANS[plan].price / parts) * 100) : 0;
}

export const pesos = (v: number): string => `$${Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, ".")}`;

export type Provider = "google" | "apple" | "email" | "guest";
export interface Account {
  provider: Provider;
  name: string;
  plan: PlanId;
  billing: Billing;
  /** Free until this moment; null when it is not a trial */
  trialEnds: number | null;
  since: number;
}

/** The plan in force: an expired trial falls back to the free one. */
export const planOf = (a: Account | null, now = Date.now()): PlanId => (!a ? "free" : a.trialEnds !== null && a.trialEnds < now ? "free" : a.plan);

/** Paid extras of the patient space. Safety notices, guides and the visit sheet are never here. */
export type Extra = "history" | "people" | "export";
export type Verdict = "ok" | "account" | "plan";

export const spacesOf = (a: Account | null, now?: number): readonly Profile[] => PLANS[planOf(a, now)].spaces;

/** Everyone may see any space's activity; using the space itself needs an account and a plan that includes it. */
export function canUse(a: Account | null, space: Profile, now?: number): Verdict {
  if (space === "patient") return "ok";
  if (!a || a.provider === "guest") return "account";
  return spacesOf(a, now).includes(space) ? "ok" : "plan";
}

export function canExtra(a: Account | null, now?: number): Verdict {
  if (!a || a.provider === "guest") return "account";
  return planOf(a, now) === "free" ? "plan" : "ok";
}
