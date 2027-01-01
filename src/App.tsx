import { X } from "lucide-react";
import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { Header, viewName } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { LabView, useCases } from "./components/lab/LabView";
import { Button } from "./components/ui";
import { BRAND } from "./data/brand";
import { dictionaries, useI18n } from "./i18n";
import { canUse, OFFER } from "./data/plans";
import { isOpen } from "./data/spaces";
import { DEMO, platform } from "./services/demo";
import { useStore } from "./store";
import { useAccount } from "./store/account";
import { useChat } from "./store/chat";
import { shownView } from "./store/nav";
import type { View } from "./store/types";

const ChatView = lazy(() => import("./components/chat/ChatView").then((m) => ({ default: m.ChatView })));
const Entry = lazy(() => import("./components/entry/Entry").then((m) => ({ default: m.Entry })));
const SkillsView = lazy(() => import("./components/skills/SkillsView").then((m) => ({ default: m.SkillsView })));
const MemoryView = lazy(() => import("./components/skills/MemoryView").then((m) => ({ default: m.MemoryView })));
const AssistantView = lazy(() => import("./components/clinic/AssistantView").then((m) => ({ default: m.AssistantView })));
const ExperimentsView = lazy(() => import("./components/lab/ExperimentsView").then((m) => ({ default: m.ExperimentsView })));
const GuidesView = lazy(() => import("./components/patient/GuidesView").then((m) => ({ default: m.GuidesView })));
const VisitView = lazy(() => import("./components/patient/VisitView").then((m) => ({ default: m.VisitView })));
const ExamsView = lazy(() => import("./components/exam/ExamsView").then((m) => ({ default: m.ExamsView })));
const AccountView = lazy(() => import("./components/entry/AccountView").then((m) => ({ default: m.AccountView })));
const LearnView = lazy(() => import("./components/learn/LearnView").then((m) => ({ default: m.LearnView })));
const ModelsView = lazy(() => import("./components/models/ModelsView").then((m) => ({ default: m.ModelsView })));
const ApplicationsView = lazy(() => import("./components/applications/ApplicationsView").then((m) => ({ default: m.ApplicationsView })));

/** A rendering fault in one view keeps the shell usable. */
class Boundary extends Component<{ children: ReactNode; reset: string }, { failed: string | null }> {
  state = { failed: null };
  static getDerivedStateFromError(e: unknown) { return { failed: e instanceof Error ? e.message : String(e) }; }
  componentDidUpdate(old: { reset: string }) { if (old.reset !== this.props.reset && this.state.failed) this.setState({ failed: null }); }
  render() {
    if (!this.state.failed) return this.props.children;
    const t = dictionaries[useStore.getState().lang];
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="space-y-3">
          <p className="text-sm">{t.status.errorHelp}</p>
          <p className="num text-xs text-secondary">{this.state.failed}</p>
          <Button onClick={() => { location.href = location.pathname; }}>{t.actions.reset}</Button>
        </div>
      </div>
    );
  }
}

function Toast() {
  const { t } = useI18n();
  const toast = useStore((s) => s.toast);
  const dismiss = useStore((s) => s.dismiss);
  // In the chat the lower edge holds the text box
  const chat = useStore((s) => s.view === "chat");
  useEffect(() => {
    if (!toast || toast.detail) return;
    const id = setTimeout(dismiss, toast.action ? 8000 : 4000);
    return () => clearTimeout(id);
  }, [toast, dismiss]);
  return (
    <div role="status" aria-live="polite" className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 ${chat ? "top-[72px]" : "bottom-6"}`}>
      {toast && (
        <div key={toast.id} className="toast pointer-events-auto flex max-w-[min(560px,100%)] items-start gap-3 rounded-lg border border-strong bg-elevated py-2.5 pr-2 pl-4 text-sm shadow-[var(--shadow-pop)]">
          <div className="min-w-0 self-center">
            {toast.text}
            {toast.detail && <input readOnly value={toast.detail} aria-label={t.actions.share} onFocus={(e) => e.target.select()} className="num mt-2 block w-full rounded-md border bg-input px-2 py-1.5 text-xs" />}
          </div>
          {toast.action && <button type="button" onClick={() => { toast.action?.run(); dismiss(); }} className="min-h-7 shrink-0 rounded-md px-2 font-semibold text-teal hover:bg-hairline max-md:min-h-10">{toast.action.label}</button>}
          <button type="button" onClick={dismiss} aria-label={t.actions.close} className="grid size-7 shrink-0 place-items-center rounded-md text-secondary hover:text-primary max-md:size-10"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

/** Tells the person what opens this view, instead of hiding it. */
function Gate({ verdict }: { verdict: "account" | "plan" }) {
  const { t } = useI18n();
  const profile = useChat((s) => s.profile);
  const open = useAccount((s) => s.open);
  const g = t.spaces.gate;
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="max-w-[46ch] space-y-3 text-center">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{verdict === "account" ? g.account : g.plan(t.spaces.space.items[profile].name)}</h1>
        <p className="text-base text-secondary">{verdict === "account" ? g.accountBody : g.planBody}</p>
        <Button variant="primary" size="md" onClick={() => open(verdict, { plan: OFFER[profile][0] })}>{verdict === "account" ? g.create : g.see}</Button>
      </div>
    </div>
  );
}

const THEME = { light: "#F6F7F4", dark: "#11151B" };

export function App() {
  const { t, lang } = useI18n();
  const wanted = useStore((s) => s.view);
  const discipline = useStore((s) => s.discipline);
  const profile = useChat((s) => s.profile);
  const { account, flow, visitor } = useAccount();
  const view: View = shownView(profile, wanted);
  const verdict = visitor || isOpen(view, profile) ? "ok" : canUse(account, profile);
  const entry = flow !== null;
  const [cases] = useCases();
  const docked = !visitor && (view !== "lab" || cases);
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dataset.space = entry ? "entry" : profile;
    root.dataset.platform = platform();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", !entry && profile === "patient" ? THEME.light : THEME.dark);
    document.title = entry ? BRAND.name : `${BRAND.name}, ${viewName(t, view)}`;
    // The device prototype colours the system bars around the app from this
    if (DEMO && window.parent !== window) window.parent.postMessage({ phasora: "shown", space: entry ? "entry" : profile }, "*");
  }, [lang, view, t, profile, entry]);
  // The lab solves the active discipline the first time it is shown
  useEffect(() => {
    const s = useStore.getState();
    if (!entry && verdict === "ok" && view === "lab" && !cases && !s.results[discipline] && s.run[discipline].status !== "running") s.simulate(true);
  }, [view, discipline, entry, verdict, cases]);
  if (flow) return <><Boundary reset={flow.step}><Suspense fallback={null}><Entry /></Suspense></Boundary><Toast /></>;
  return (
    <div className="flex h-dvh">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }} className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-canvas focus:not-sr-only focus:absolute focus:top-2 focus:left-2">{t.nav.skip}</a>
      {!visitor && <Sidebar docked={docked} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header docked={docked} />
        <main id="main" tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto focus:outline-none">
          <Boundary reset={`${view}/${discipline}/${profile}`}>
            <Suspense fallback={null}>
              {verdict !== "ok" ? <Gate verdict={verdict} />
                : view === "skills" ? <SkillsView /> : view === "memory" ? <MemoryView /> : view === "assistant" ? <AssistantView /> : view === "experiments" ? <ExperimentsView /> : view === "guides" ? <GuidesView /> : view === "visit" ? <VisitView /> : view === "exams" ? <ExamsView /> : view === "account" ? <AccountView />
                  : view === "chat" ? <ChatView /> : view === "lab" ? <LabView /> : view === "learn" ? <LearnView /> : view === "models" ? <ModelsView /> : <ApplicationsView />}
            </Suspense>
          </Boundary>
        </main>
      </div>
      <Toast />
    </div>
  );
}
