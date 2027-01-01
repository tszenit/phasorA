import { create } from "zustand";
import { canUse } from "../data/plans";
import { isProfile, type Profile } from "../data/profiles";
import { SPACE_VIEWS } from "../data/spaces";
import { DEMO, store } from "../services/demo";
import { useAccount, type Flow } from "./account";
import { born, useChat } from "./chat";
import { useStore, type Store } from "./index";
import { Trail, type Entry, type Port, type Route, type Saved } from "./trail";
import { VIEWS, type Discipline, type Level, type Params, type View } from "./types";

interface LabState { params: Params[Discipline]; discipline: Discipline; method: Store["method"]; viewMode: Store["viewMode"]; scenario: string | null }
interface Place extends Route {
  space: Profile; view: View; discipline: Discipline; level: Level;
  lesson: string | null; focus: string | null; chat: string | null;
  visitor: boolean; step: Flow | null; layer: string | null;
  /** The simulation left on screen, so coming back finds it */
  lab?: LabState;
}

interface NavStore {
  /** The place behind this one, to name it on the back button */
  from: { view: View; space: Profile } | null;
  layer: string | null;
  setLayer(id: string | null): void;
}
export const useNav = create<NavStore>()((set) => ({ from: null, layer: null, setLayer: (layer) => set({ layer }) }));

const TRAIL = "phasora.trail.1";
const PLACE = "phasora.place.1";
const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const main = () => document.getElementById("main");
const narrow = () => matchMedia("(max-width: 1023px)").matches;

/** A view that belongs to another space lands on the chat. */
export const shownView = (space: Profile, view: View): View => (view !== "account" && !SPACE_VIEWS[space].includes(view) && (space === "patient" || view === "assistant" || view === "experiments") ? "chat" : view);

function describe(): Place {
  const s = useStore.getState();
  const { profile: space, active } = useChat.getState();
  const { flow, visitor } = useAccount.getState();
  const view = shownView(space, s.view);
  const layer = !flow && narrow() ? useNav.getState().layer : null;
  const item = view === "learn" ? s.lesson : view === "guides" ? s.focus : view === "models" ? (s.focus === "bench" ? "bench" : null) : view === "chat" ? active : null;
  return {
    key: flow ? `${flow.id}/${flow.step}` : [space, view, item ?? "", layer ?? ""].join("/"),
    flow: flow?.id ?? null, overlay: !!layer,
    space, view, discipline: s.discipline, level: s.level, lesson: s.lesson, focus: s.focus, chat: view === "chat" ? active : null, visitor, step: flow, layer,
  };
}

const labOf = (s: Store): LabState => ({ params: s.params[s.discipline], discipline: s.discipline, method: s.method, viewMode: s.viewMode, scenario: s.scenario });

function show(p: Place): void {
  const account = useAccount.getState();
  const now = account.flow;
  // Inside one flow the choices made later survive a step back
  useAccount.setState({ flow: p.step ? (now?.id === p.step.id ? { ...now, step: p.step.step } : p.step) : null, visitor: p.visitor && canUse(account.account, p.space) !== "ok" });
  useNav.setState({ layer: p.layer });
  if (p.step) return;
  if (useChat.getState().profile !== p.space) useChat.getState().setProfile(p.space);
  if (p.view === "chat") useChat.getState().open(useChat.getState().conversations.some((c) => c.id === p.chat) ? p.chat : null);
  const s = useStore.getState();
  const lab = p.view === "lab" ? p.lab : undefined;
  const moved = !!lab && (JSON.stringify(lab) !== JSON.stringify(labOf(s)));
  useStore.setState({
    view: p.view, discipline: p.discipline, level: p.level, lesson: p.lesson, focus: p.focus,
    ...(p.discipline !== s.discipline ? { viewMode: "primary" as const, applied: null } : {}),
    ...(moved ? { params: { ...s.params, [lab.discipline]: lab.params }, method: lab.method, viewMode: lab.viewMode, scenario: lab.scenario, applied: null } : {}),
  });
  if (moved) useStore.getState().simulate(true);
}

let settle = 0;
/** Lists and figures arrive late, so the position is held until the page is tall enough. */
function restore(y: number): void {
  cancelAnimationFrame(settle);
  const t0 = performance.now();
  let steady = 0;
  const tick = () => {
    const m = main();
    if (m && m.scrollHeight - m.clientHeight >= y - 1) {
      if (Math.abs(m.scrollTop - y) > 1) { m.scrollTop = y; steady = 0; } else steady++;
    }
    if (steady < 12 && performance.now() - t0 < 2500) settle = requestAnimationFrame(tick);
  };
  tick();
}

let trail: Trail<Place> | null = null;
let queued = false;
let guard: ReturnType<typeof setTimeout> | undefined;
let seed: (() => void) | null = null;

function remember(): void {
  if (!trail) return;
  const p = trail.current?.route;
  const back = trail.previous?.route;
  const from = back && !back.step ? { view: back.view, space: back.space } : null;
  const old = useNav.getState().from;
  if (old?.view !== from?.view || old?.space !== from?.space) useNav.setState({ from });
  if (DEMO) return;
  try { sessionStorage.setItem(TRAIL, JSON.stringify(trail.save())); } catch { /* storage blocked: the browser still holds each entry */ }
  // What a patient was reading is not written down, only which part of the app
  if (p && !p.step && !p.visitor && useAccount.getState().account) store.set(PLACE, p.space === "patient" ? { at: Date.now(), space: p.space, view: p.view } : { at: Date.now(), space: p.space, view: p.view, discipline: p.discipline, level: p.level, lesson: p.lesson, focus: p.focus, chat: p.chat });
}

function sync(): void {
  queued = false;
  if (!trail || trail.moving) return;
  const next = describe();
  const now = trail.current?.route;
  if (now?.key === next.key && now.discipline === next.discipline && now.level === next.level && now.focus === next.focus && now.visitor === next.visitor && now.step === next.step) return;
  // The first question names its conversation: still the same place
  const named = now?.view === "chat" && now.chat === null && next.view === "chat" && next.chat !== null && born.has(next.chat);
  // A deleted conversation is not a place to come back to
  const gone = now?.view === "chat" && !!now.chat && next.view === "chat" && !next.chat && !useChat.getState().conversations.some((c) => c.id === now.chat);
  const fresh = trail.sync(next, named || gone || replaceNext);
  if (trail.moving) { clearTimeout(guard); guard = setTimeout(() => { if (trail?.moving) { trail.giveUp(); trail.put(describe()); remember(); } }, 1200); return; }
  replaceNext = false;
  if (fresh && !named && !next.overlay && !now?.overlay) { cancelAnimationFrame(settle); main()?.scrollTo({ top: 0 }); }
  remember();
}

let replaceNext = false;
/** While a past place is being shown, what is on screen says nothing about it yet */
let showing = false;
let waiting: ReturnType<typeof setTimeout> | undefined;

function arrive(at: number, fallback: Entry<Place> | null): void {
  if (!trail) return;
  clearTimeout(waiting);
  const leaving = trail.current;
  if (leaving && !trail.moving) keep(leaving, useStore.getState());
  const flow = useAccount.getState().flow;
  const got = trail.arrived(at, fallback);
  if (got === "bounced") return;
  if (got === "settled") {
    clearTimeout(guard);
    const to = trail.current;
    sync();
    if (to && !trail.moving && to.route.key === trail.current?.route.key) restore(to.scroll);
    return remember();
  }
  // A finished sign-up has no way back into its own steps
  if (flow?.step === "ready" && got.route.flow === flow.id) { useAccount.getState().resume(); return; }
  showing = true;
  try { show(got.route); } finally { showing = false; }
  trail.put({ ...describe(), ...(got.route.lab ? { lab: got.route.lab } : {}) });
  restore(got.scroll);
  remember();
}

/** Notes how a place looked at the moment of leaving it. */
function keep(entry: Entry<Place>, s: Store): void {
  if (entry.route.step) return;
  entry.scroll = main()?.scrollTop ?? 0;
  if (entry.route.view === "lab") entry.route = { ...entry.route, lab: labOf(s) };
}

function changed(s: Store): void {
  if (queued || !trail) return;
  queued = true;
  // Called before React draws the change: the page still shows the place being left
  if (trail.current && !trail.moving && !showing) keep(trail.current, s);
  queueMicrotask(sync);
}

/** Back one place. With nothing behind, the way out of any view is a new chat. */
export function back(): void {
  if (trail && trail.at > 0 && (useNav.getState().from || useAccount.getState().flow)) return step();
  replaceNext = true;
  useNav.setState({ layer: null });
  useChat.getState().open(null);
  useStore.getState().setView("chat");
}
/** One step back. Where the page may not move its own history, the trail does it alone. */
function step(): void {
  const to = (trail?.at ?? 0) - 1;
  clearTimeout(waiting);
  port.go(-1);
  if (port === browser) waiting = setTimeout(() => { port = memory; arrive(to, null); }, 600);
}

/** From an item to the list that holds it: a step back when that is where the person came from. */
export function up(): void {
  const here = trail?.current?.route, before = trail?.previous?.route;
  if (here && before && before.view === here.view && before.space === here.space && !before.focus && !before.step) return step();
  replaceNext = true;
  useStore.setState({ focus: null });
}

/** The previous step of the flow on screen. `fallback` is for a flow opened halfway. */
export function stepBack(fallback: Flow["step"]): void {
  const flow = useAccount.getState().flow;
  if (flow && trail?.previous?.route.flow === flow.id) return step();
  replaceNext = true;
  useAccount.getState().set({ step: fallback });
}
export const canGoBack = (): boolean => !!trail && trail.at > 0;

type State = { phasora?: { at: number; entry: Entry<Place> } } | null;
const browser = {
  push: (at: number, entry: Entry<Place>) => {
    const state = { phasora: { at, entry } };
    // Past a shared link, its settings leave the address
    try { history.pushState(state, "", location.search ? location.pathname : undefined); } catch { try { history.pushState(state, ""); } catch { /* the host owns the history */ } }
  },
  replace: (at: number, entry: Entry<Place>) => { try { history.replaceState({ ...(history.state as object | null), phasora: { at, entry } }, ""); } catch { /* the host owns the history */ } },
  go: (delta: number) => history.go(delta),
};
/** Several devices share one page in the prototype, so each keeps its own steps. */
const memory = { push: () => undefined, replace: () => undefined, go: (delta: number) => { const to = (trail?.at ?? 0) + delta; queueMicrotask(() => { if (to >= 0) arrive(to, null); }); } };
let port: Port<Place> = DEMO ? memory : browser;

/** Coming back within this time continues where the person was. Later, the app opens on a new chat. */
const RECENT = 30 * 60_000;
/** The last place of an earlier visit, when it belongs to the account now open. */
function lastPlace(): Partial<Place> | null {
  const p = store.get<(Partial<Place> & { at?: number }) | null>(PLACE, null);
  if (!p || !(Date.now() - (p.at ?? 0) < RECENT) || !isProfile(p.space) || !VIEWS.includes(p.view as View) || p.space !== useChat.getState().profile) return null;
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  return { space: p.space, view: p.view, lesson: text(p.lesson), focus: text(p.focus), chat: text(p.chat), ...(p.discipline && ["mri", "neuro", "bio"].includes(p.discipline) ? { discipline: p.discipline } : {}), ...(p.level && [1, 2, 3].includes(p.level) ? { level: p.level } : {}) };
}

/** Call once, before the first render. */
export function startNavigation(): void {
  trail = new Trail<Place>({ push: (a, e) => port.push(a, e), replace: (a, e) => port.replace(a, e), go: (d) => port.go(d) }, id());
  const { account, visitor } = useAccount.getState();
  const state = DEMO ? undefined : (history.state as State)?.phasora;
  const flow = state?.entry?.route?.step;
  // A reload stays where it was, unless the account that was there is gone
  const usable = state && typeof state.at === "number" && state.entry?.route && (flow ? !account || flow.inside || flow.step === "ready" : !!account || state.entry.route.visitor);
  let y = 0;
  if (usable) {
    let saved: Saved<Place> | undefined;
    try { const s = JSON.parse(sessionStorage.getItem(TRAIL) ?? "null") as Saved<Place> | null; if (s?.epoch === state.entry.epoch && Array.isArray(s.entries)) saved = s; } catch { /* storage blocked */ }
    const entry = saved?.entries[state.at] ?? state.entry;
    show(entry.route);
    trail.start({ ...describe(), ...(entry.route.lab ? { lab: entry.route.lab } : {}) }, state.at, saved);
    y = entry.scroll;
  } else {
    const last = account && !visitor && !DEMO && !location.search ? lastPlace() : null;
    if (last) show({ ...describe(), ...last } as Place);
    const here = describe();
    trail.start(here);
    // The browser skips steps added before any touch, so a new chat goes underneath at the first one
    if (last && (here.view !== "chat" || here.chat)) {
      seed = () => {
        if (!trail || trail.at !== 0 || trail.current?.route.key !== here.key) return;
        trail.put({ ...here, view: "chat", lesson: null, focus: null, chat: null, layer: null, key: [here.space, "chat", "", ""].join("/") });
        trail.sync(describe());
        remember();
      };
      addEventListener("click", () => { seed?.(); seed = null; }, { capture: true, once: true });
    }
  }
  remember();
  if (y) restore(y);
  useStore.subscribe((s, before) => { if (s.view !== before.view || s.lesson !== before.lesson || s.focus !== before.focus || s.discipline !== before.discipline || s.level !== before.level) changed(before); });
  useChat.subscribe((s, before) => { if (s.active !== before.active || s.profile !== before.profile) changed(useStore.getState()); });
  useAccount.subscribe((s, before) => {
    if (s.session !== before.session && trail) { trail.dead.add(trail.epoch); trail.epoch = id(); }
    if (s.flow !== before.flow || s.visitor !== before.visitor || s.session !== before.session) changed(useStore.getState());
  });
  useNav.subscribe((s, before) => { if (s.layer !== before.layer) changed(useStore.getState()); });
  // The person moves: do not pull the page back
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, () => cancelAnimationFrame(settle), { passive: true, capture: true });
  if (DEMO) {
    addEventListener("message", (e) => {
      if (e.source !== window.parent || (e.data as { phasora?: string } | null)?.phasora !== "back") return;
      if (canGoBack()) step();
      else if (!useAccount.getState().flow) back();
    });
    return;
  }
  addEventListener("popstate", (e) => { const s = ((e as PopStateEvent).state as State)?.phasora; if (s) arrive(s.at, s.entry); });
  addEventListener("pagehide", () => { if (trail?.current && !trail.moving) { keep(trail.current, useStore.getState()); remember(); } });
}
