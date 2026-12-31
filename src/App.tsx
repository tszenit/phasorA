import { X } from "lucide-react";
import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { BottomNav, Header } from "./components/layout/Header";
import { LabView } from "./components/lab/LabView";
import { Button } from "./components/ui";
import { BRAND } from "./data/brand";
import { dictionaries, useI18n } from "./i18n";
import { useStore } from "./store";

const ChatView = lazy(() => import("./components/chat/ChatView").then((m) => ({ default: m.ChatView })));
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
  useEffect(() => {
    if (!toast || toast.detail) return;
    const id = setTimeout(dismiss, 4000);
    return () => clearTimeout(id);
  }, [toast, dismiss]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 max-md:bottom-20">
      {toast && (
        <div key={toast.id} className="toast pointer-events-auto flex max-w-[min(560px,100%)] items-start gap-3 rounded-lg border border-strong bg-elevated py-2.5 pr-2 pl-4 text-sm shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <div className="min-w-0 self-center">
            {toast.text}
            {toast.detail && <input readOnly value={toast.detail} aria-label={t.actions.share} onFocus={(e) => e.target.select()} className="num mt-2 block w-full rounded-md border bg-input px-2 py-1.5 text-xs" />}
          </div>
          <button type="button" onClick={dismiss} aria-label={t.actions.close} className="grid size-7 shrink-0 place-items-center rounded-md text-secondary hover:text-primary"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

export function App() {
  const { t, lang } = useI18n();
  const view = useStore((s) => s.view);
  const discipline = useStore((s) => s.discipline);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${BRAND.name}, ${t.nav[view]}`;
  }, [lang, view, t]);
  // The lab solves the active discipline the first time it is shown
  useEffect(() => {
    const s = useStore.getState();
    if (view === "lab" && !s.results[discipline] && s.run[discipline].status !== "running") s.simulate(true);
  }, [view, discipline]);
  return (
    <div className="flex h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-canvas focus:not-sr-only focus:absolute focus:top-2 focus:left-2">{t.nav.skip}</a>
      <Header />
      <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
        <Boundary reset={`${view}/${discipline}`}>
          <Suspense fallback={null}>
            {view === "chat" ? <ChatView /> : view === "lab" ? <LabView /> : view === "learn" ? <LearnView /> : view === "models" ? <ModelsView /> : <ApplicationsView />}
          </Suspense>
        </Boundary>
      </main>
      <BottomNav />
      <Toast />
    </div>
  );
}
