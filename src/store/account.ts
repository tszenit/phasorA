import { create } from "zustand";
import { isProfile, type Profile } from "../data/profiles";
import { canExtra, canUse, FOUNDER_MONTHS, OFFER, PLAN_IDS, TRIAL_DAYS, type Account, type Billing, type PlanId, type Provider } from "../data/plans";
import { OPEN_VIEWS } from "../data/spaces";
import type { VisitSheet } from "../services/chat/types";
import { DEMO, store, type EntryStep } from "../services/demo";
import { useChat } from "./chat";
import { useStore } from "./index";
import type { View } from "./types";

const DAY = 86_400_000;
const KEY = "phasora.account.1";
const PEOPLE = "phasora.people.1";

export interface Person { id: string; name: string; sheet: VisitSheet | null }

interface Flow { step: EntryStep; space: Profile; plan: PlanId; billing: Billing; provider: Provider | null; name: string; /** Declared to work or train in health care */ attested: boolean; /** Opened from inside the app, so it can be closed */ inside: boolean }

interface AccountStore {
  account: Account | null;
  flow: Flow | null;
  /** A shared link opens one view without an account */
  visitor: boolean;
  people: Person[];
  open(step: EntryStep, patch?: Partial<Flow>): void;
  set(patch: Partial<Flow>): void;
  close(): void;
  signIn(provider: Provider, name: string): void;
  finish(kind: "free" | "trial" | "paid" | "founder"): void;
  enter(space: Profile, view?: View): void;
  /** Leaves the flow without touching the plan in force */
  look(): void;
  /** Goes to a view, or to the step that unlocks it */
  go(view: View): void;
  needExtra(): boolean;
  setPeople(p: Person[]): void;
  signOut(): void;
  erase(): void;
}

const start: Flow = { step: "welcome", space: "patient", plan: "free", billing: "monthly", provider: null, name: "", attested: false, inside: false };

function load(): Account | null {
  const a = store.get<Partial<Account> | null>(KEY, null);
  if (!a || !PLAN_IDS.includes(a.plan as PlanId) || !["google", "apple", "email", "guest"].includes(String(a.provider))) return null;
  return { provider: a.provider!, name: String(a.name ?? "").slice(0, 40), plan: a.plan!, billing: a.billing === "yearly" ? "yearly" : "monthly", trialEnds: typeof a.trialEnds === "number" ? a.trialEnds : null, since: Number(a.since) || Date.now() };
}

const demoAccount = (): Account | null => (DEMO && DEMO.space && !DEMO.step ? { provider: "google", name: DEMO.space === "patient" ? "Elena" : "Alex", plan: DEMO.space === "patient" ? "patient_plus" : DEMO.space, billing: "monthly", trialEnds: Date.now() + 9 * DAY, since: Date.now() - 5 * DAY } : null);

const first = DEMO ? demoAccount() : load();
/** A shared Lab link belongs to one space. Without a plan for it, the person sees that view and nothing else. */
const LINKS: Partial<Record<View, Profile>> = { learn: "student", applications: "clinician", lab: "researcher", models: "researcher" };
const query = typeof location !== "undefined" && !DEMO ? new URLSearchParams(location.search) : null;
const linkSpace = query?.size && ["view", "d"].some((k) => query.has(k)) ? LINKS[useStore.getState().view] : undefined;
const visiting = !!linkSpace && canUse(first, linkSpace) !== "ok";
if (linkSpace && canUse(first, useChat.getState().profile) !== "ok" || linkSpace && useChat.getState().profile === "patient") useChat.setState({ profile: linkSpace });

export const useAccount = create<AccountStore>()((set, get) => {
  const save = (account: Account | null) => { set({ account }); store.set(KEY, account); };
  return {
    account: first,
    flow: DEMO?.step ? { ...start, step: DEMO.step, space: DEMO.space ?? "patient", plan: OFFER[DEMO.space ?? "patient"][DEMO.space && DEMO.space !== "patient" ? 0 : 1], provider: DEMO.step === "welcome" ? null : "google" } : first || visiting ? null : start,
    visitor: visiting,
    people: store.get<Person[]>(PEOPLE, []).filter((p) => p && typeof p.id === "string" && typeof p.name === "string"),
    open: (step, patch) => set({ flow: { ...start, space: useChat.getState().profile, provider: get().account?.provider ?? null, name: get().account?.name ?? "", inside: !!get().account || get().visitor, step, ...patch } }),
    set: (patch) => { const f = get().flow; if (f) set({ flow: { ...f, ...patch } }); },
    close: () => set({ flow: null }),
    signIn: (provider, name) => {
      const f = get().flow ?? start;
      const old = get().account;
      if (old && old.provider === "guest" && provider !== "guest") save({ ...old, provider, name });
      set({ flow: { ...f, provider, name, step: f.inside ? "plan" : "space" } });
    },
    finish: (kind) => {
      const f = get().flow ?? start;
      const now = Date.now();
      const ends = kind === "trial" ? now + TRIAL_DAYS * DAY : kind === "founder" ? now + FOUNDER_MONTHS * 30 * DAY : null;
      save({ provider: f.provider ?? "guest", name: f.name, plan: kind === "free" ? "free" : f.plan, billing: f.billing, trialEnds: ends, since: get().account?.since ?? now });
      set({ visitor: false });
      if (kind === "free") get().enter(f.space);
      else set({ flow: { ...f, step: "ready" } });
    },
    look: () => {
      const { account, flow, finish, enter } = get();
      if (account && flow?.provider === account.provider) enter(flow.space);
      else finish("free");
    },
    enter: (space, view = "home") => {
      useChat.getState().setProfile(space);
      useStore.getState().setView(view);
      set({ flow: null, visitor: false });
    },
    go: (view) => {
      const { account, visitor } = get();
      const space = useChat.getState().profile;
      const verdict = OPEN_VIEWS.includes(view) ? "ok" : canUse(account, space);
      if (visitor && view !== useStore.getState().view) return account ? get().enter(space) : get().open("welcome");
      if (verdict === "account") return get().open("account", { plan: OFFER[space][0] });
      if (verdict === "plan") return get().open("plan", { plan: OFFER[space][0] });
      useStore.getState().setView(view);
    },
    needExtra: () => {
      const v = canExtra(get().account);
      if (v === "account") get().open("account", { space: "patient", plan: "patient_plus" });
      if (v === "plan") get().open("plan", { space: "patient", plan: "patient_plus" });
      return v !== "ok";
    },
    setPeople: (people) => { set({ people }); if (canExtra(get().account) === "ok") store.set(PEOPLE, people); },
    signOut: () => { save(null); set({ flow: start }); },
    erase: () => {
      useChat.getState().clear();
      store.drop("phasora");
      set({ account: null, people: [], flow: start });
    },
  };
});

export const spaceFrom = (v: unknown): Profile => (isProfile(v) ? v : "patient");
