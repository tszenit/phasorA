import { create } from "zustand";
import { isProfile, type Profile } from "../data/profiles";
import { canExtra, canUse, FOUNDER_MONTHS, OFFER, PLAN_IDS, TRIAL_DAYS, type Account, type Billing, type PlanId, type Provider } from "../data/plans";
import { isOpen } from "../data/spaces";
import type { VisitSheet } from "../services/chat/types";
import { DEMO, store, type EntryStep } from "../services/demo";
import { forgetKept } from "../services/kept";
import { useChat } from "./chat";
import { useExams } from "./exams";
import { useStore } from "./index";
import { useMemory } from "./memory";
import type { View } from "./types";

const DAY = 86_400_000;
const KEY = "phasora.account.1";
const PEOPLE = "phasora.people.1";

export interface Person { id: string; name: string; sheet: VisitSheet | null }

export interface Flow { id: string; step: EntryStep; space: Profile; plan: PlanId; billing: Billing; provider: Provider | null; name: string; /** Declared to work or train in health care */ attested: boolean; /** Opened from inside the app, so it can be closed */ inside: boolean; /** Where to go once it is done */ next: View; /** Coming back to an account of this device */ returning: boolean }

interface AccountStore {
  account: Account | null;
  flow: Flow | null;
  /** A shared link opens one view without an account */
  visitor: boolean;
  people: Person[];
  /** Changes when someone signs out: earlier screens are not theirs any more */
  session: number;
  open(step: EntryStep, patch?: Partial<Flow>): void;
  set(patch: Partial<Flow>): void;
  close(): void;
  /** False when returning to an account this device does not have */
  signIn(provider: Provider, name: string): boolean;
  finish(kind: "free" | "trial" | "paid" | "founder"): void;
  enter(space: Profile, view?: View): void;
  /** Leaves the flow towards what the person was after, or back to where they were */
  resume(): void;
  /** Leaves the flow without touching the plan in force */
  look(): void;
  /** Goes to a view, or to the step that unlocks it. `then` runs on arrival, also after unlocking. */
  go(view: View, then?: () => void): void;
  needExtra(): boolean;
  setPeople(p: Person[]): void;
  cancelPlan(): void;
  signOut(): void;
  erase(): void;
}

const start: Omit<Flow, "id"> = { step: "welcome", space: "patient", plan: "free", billing: "monthly", provider: null, name: "", attested: false, inside: false, next: "chat", returning: false };
const newId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** What to do once the flow with this id is done. Lost on a reload, and then the person simply arrives. */
let after: { flow: string; run: () => void } | null = null;

function load(): Account | null {
  const a = store.get<Partial<Account> | null>(KEY, null);
  if (!a || !PLAN_IDS.includes(a.plan as PlanId) || !["google", "apple", "email", "guest"].includes(String(a.provider))) return null;
  return { provider: a.provider!, name: String(a.name ?? "").slice(0, 40), plan: a.plan!, billing: a.billing === "yearly" ? "yearly" : "monthly", trialEnds: typeof a.trialEnds === "number" ? a.trialEnds : null, since: Number(a.since) || Date.now() };
}

const loadPeople = (): Person[] => store.get<Person[]>(PEOPLE, []).filter((p) => p && typeof p.id === "string" && typeof p.name === "string");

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
  const leave = () => {
    after = null;
    forgetKept();
    useChat.getState().reload();
    useExams.getState().reload();
    useMemory.getState().reload();
    useStore.setState({ view: "chat", lesson: null, focus: null, scenario: null, applied: null, toast: null });
    set({ account: null, people: [], visitor: false, session: get().session + 1, flow: { ...start, id: newId() } });
  };
  return {
    account: first,
    flow: DEMO?.step ? { ...start, id: newId(), step: DEMO.step, space: DEMO.space ?? "patient", plan: OFFER[DEMO.space ?? "patient"][0], provider: DEMO.step === "welcome" ? null : "google" } : first || visiting ? null : { ...start, id: newId() },
    visitor: visiting,
    session: 0,
    people: loadPeople(),
    open: (step, patch) => {
      const { account, visitor } = get();
      after = null;
      set({ flow: { ...start, id: newId(), space: useChat.getState().profile, provider: account?.provider ?? null, name: account?.name ?? "", inside: !!account || visitor, next: useStore.getState().view, step, ...patch } });
    },
    set: (patch) => { const f = get().flow; if (f) set({ flow: { ...f, ...patch } }); },
    close: () => set({ flow: null }),
    signIn: (provider, name) => {
      const f = get().flow ?? { ...start, id: newId() };
      if (store.takeOut(provider)) {
        useChat.getState().reload();
        useExams.getState().reload();
        useMemory.getState().reload();
        forgetKept();
        set({ account: load(), people: loadPeople(), flow: { ...f, provider, space: useChat.getState().profile } });
        get().resume();
        return true;
      }
      if (f.returning) return false;
      const old = get().account;
      if (old && old.provider === "guest" && provider !== "guest") save({ ...old, provider, name });
      set({ flow: { ...f, provider, name, step: f.inside ? "plan" : "space" } });
      return true;
    },
    finish: (kind) => {
      const f = get().flow ?? { ...start, id: newId() };
      const now = Date.now();
      const ends = kind === "trial" ? now + TRIAL_DAYS * DAY : kind === "founder" ? now + FOUNDER_MONTHS * 30 * DAY : null;
      save({ provider: f.provider ?? "guest", name: f.name, plan: kind === "free" ? "free" : f.plan, billing: f.billing, trialEnds: ends, since: get().account?.since ?? now });
      if (kind === "free") get().resume();
      else set({ flow: { ...f, step: "ready" } });
    },
    resume: () => {
      const { flow, account, enter } = get();
      if (!flow) return;
      const run = after?.flow === flow.id ? after.run : null;
      after = null;
      const same = flow.inside && flow.space === useChat.getState().profile;
      const here = useStore.getState().view;
      const open = (v: View) => isOpen(v, flow.space) || canUse(account, flow.space) === "ok";
      if (!same || !open(flow.next) && !open(here)) return enter(flow.space);
      set({ flow: null, visitor: false });
      if (!open(flow.next)) return;
      if (flow.next !== here) useStore.getState().setView(flow.next);
      run?.();
    },
    look: () => {
      const { account, flow, finish, resume } = get();
      if (account && flow?.provider === account.provider) resume();
      else finish("free");
    },
    enter: (space, view = "chat") => {
      useChat.getState().setProfile(space);
      useChat.getState().open(null);
      useStore.setState({ level: space === "researcher" ? 3 : 2 });
      useStore.getState().setView(view);
      set({ flow: null, visitor: false });
    },
    go: (view, then) => {
      const { account, visitor } = get();
      const space = useChat.getState().profile;
      // Looking at the chat is free; asking in it belongs to the plan of the space
      const verdict = isOpen(view, space) && !(view === "chat" && then) ? "ok" : canUse(account, space);
      if (visitor && view !== useStore.getState().view) return account ? get().enter(space) : get().open("welcome");
      if (verdict !== "ok") {
        get().open(verdict, { plan: OFFER[space][0], next: view });
        if (then) after = { flow: get().flow!.id, run: then };
        return;
      }
      // Tapping the tab of the screen in use goes back to its top
      if (view === useStore.getState().view) document.getElementById("main")?.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      useStore.getState().setView(view);
      then?.();
    },
    needExtra: () => {
      const v = canExtra(get().account);
      if (v === "account") get().open("account", { space: "patient", plan: "patient_plus" });
      if (v === "plan") get().open("plan", { space: "patient", plan: "patient_plus" });
      return v !== "ok";
    },
    setPeople: (people) => { set({ people }); if (canExtra(get().account) === "ok") store.set(PEOPLE, people); },
    cancelPlan: () => { const a = get().account; if (a) save({ ...a, plan: "free", trialEnds: null }); },
    signOut: () => {
      const a = get().account;
      if (a) store.putAway(a.provider);
      leave();
    },
    erase: () => { store.clear(); leave(); },
  };
});

export const spaceFrom = (v: unknown): Profile => (isProfile(v) ? v : "patient");
