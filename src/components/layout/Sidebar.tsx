import { BookHeart, BookOpen, Boxes, ClipboardList, FileHeart, FlaskConical, Layers, Lightbulb, LineChart, MessageSquare, NotebookPen, Search, SquarePen, Stethoscope, Trash2, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { planOf } from "../../data/plans";
import { SPACE_VIEWS } from "../../data/spaces";
import { useI18n } from "../../i18n";
import { plain } from "../../services/chat/safety";
import { textOf } from "../../services/chat/types";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { isSaved, useChat } from "../../store/chat";
import { shownView } from "../../store/nav";
import type { View } from "../../store/types";
import { Button, cx, Mark } from "../ui";
import { useLayer, viewName, Wordmark } from "./Header";

const ICONS: Record<View, typeof BookOpen> = {
  chat: MessageSquare, guides: BookHeart, visit: ClipboardList, exams: FileHeart, account: UserRound, skills: Layers, memory: NotebookPen, assistant: Stethoscope, experiments: LineChart, learn: BookOpen, lab: FlaskConical, models: Boxes, applications: Lightbulb,
};

/** Who answers, and the code of a private server. A connected server needs no note. */
function ConnectionNote() {
  const { t } = useI18n();
  const { connection, unlock } = useChat();
  const c = t.chat.connection;
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  if (connection.mode === "server" && connection.needsCode)
    return (
      <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); setWrong(!(await unlock(code))); }}>
        <label className="block text-xs text-secondary">{c.codeHint}
          <input type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }} aria-invalid={wrong} aria-label={c.code} placeholder={c.code} className={cx("mt-1.5 block h-9 w-full rounded-md border bg-input px-2.5 text-sm text-primary placeholder:text-secondary max-md:h-10 max-md:text-base", wrong && "border-amber")} />
        </label>
        <Button className="w-full" onClick={async () => setWrong(!(await unlock(code)))}>{c.unlock}</Button>
      </form>
    );
  if (connection.mode === "checking") return <p className="text-xs text-secondary">{c.checking}</p>;
  if (connection.mode === "server") return null;
  return (
    <div>
      <p className="flex items-center gap-2 text-sm"><span className={cx("size-1.5 rounded-full", connection.mode === "local" ? "bg-secondary" : "bg-ok")} aria-hidden="true" />{c[connection.mode]}</p>
      <p className="mt-1 text-xs text-secondary">{c[`${connection.mode}Hint`]}</p>
    </div>
  );
}


/** Conversations, newest first. Each space keeps its own list: a patient question never shows up among clinical work. */
function Recent({ find, close }: { find: string; close: () => void }) {
  const { t, lang } = useI18n();
  const { conversations, profile, active, open, remove, clear, kept } = useChat();
  const go = useAccount((s) => s.go);
  const view = useStore((s) => s.view);
  const notify = useStore((s) => s.notify);
  const [asking, setAsking] = useState(false);
  const c = t.chat;
  const all = conversations.filter((x) => x.profile === profile);
  const words = plain(find).split(" ").filter(Boolean);
  const list = words.length ? all.filter((x) => { const text = plain(`${x.title} ${x.messages.map(textOf).join(" ")}`); return words.every((w) => text.includes(w)); }) : all;
  const show = (id: string) => { go("chat"); open(id); close(); };
  return (
    <nav aria-label={c.conversations} className="mt-4">
      <h2 className="px-3 text-sm text-secondary">{c.menu.recent}</h2>
      {!list.length && <p className="px-3 py-2 text-sm text-secondary">{all.length ? c.menu.none : c.empty}</p>}
      <ul className="mt-1 space-y-px">
        {list.map((x) => {
          const on = view === "chat" && x.id === active;
          return (
            <li key={x.id} className={cx("group flex items-center rounded-lg", on ? "bg-elevated" : "hover:bg-elevated")}>
              <button type="button" aria-current={on ? "true" : undefined} title={isSaved(x, kept) ? new Date(x.updated).toLocaleDateString(lang) : c.privacy.unsaved} onClick={() => show(x.id)} className="min-h-9 min-w-0 flex-1 truncate py-1.5 pl-3 text-left text-[0.9375rem] max-lg:min-h-11">{x.title}</button>
              <button type="button" aria-label={`${c.remove}: ${x.title}`} title={c.remove} onClick={() => { const undo = remove(x.id); notify(c.removed, x.title, { label: t.spaces.undo, run: undo }); }} className="mr-0.5 grid size-8 shrink-0 place-items-center rounded-md text-secondary opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-primary max-lg:size-11 max-lg:opacity-100"><Trash2 size={15} /></button>
            </li>
          );
        })}
      </ul>
      {!words.length && all.length > 1 && (asking
        ? <div className="mt-2 space-y-2 px-3"><p className="text-sm">{c.removeAllAsk}</p><div className="flex gap-2"><Button onClick={() => { clear(); setAsking(false); }}>{c.removeAll}</Button><Button variant="ghost" onClick={() => setAsking(false)}>{c.cancel}</Button></div></div>
        : <button type="button" onClick={() => setAsking(true)} className="mt-1 min-h-9 px-3 text-sm text-secondary hover:text-primary max-lg:min-h-11">{c.removeAll}</button>)}
    </nav>
  );
}

function AccountRow({ close }: { close: () => void }) {
  const { t } = useI18n();
  const { account, go, open } = useAccount();
  const view = useStore((s) => s.view);
  if (!account || account.provider === "guest") return <Button size="md" className="w-full" onClick={() => { close(); open("account"); }}>{t.spaces.welcome.create}</Button>;
  const initial = account.name.trim().charAt(0).toUpperCase();
  return (
    <button type="button" aria-current={view === "account" ? "page" : undefined} onClick={() => { go("account"); close(); }} className={cx("flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-elevated", view === "account" && "bg-elevated")}>
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-strong text-sm font-semibold" aria-hidden="true">{initial || <UserRound size={16} />}</span>
      <span className="min-w-0"><span className="block truncate text-[0.9375rem] font-medium">{account.name || t.spaces.nav.account}</span><span className="block truncate text-sm text-secondary">{t.spaces.plan.plans[planOf(account)].name}</span></span>
    </button>
  );
}

function Content({ close, drawer = false }: { close: () => void; drawer?: boolean }) {
  const { t } = useI18n();
  const profile = useChat((s) => s.profile);
  const connect = useChat((s) => s.connect);
  const active = useChat((s) => s.active);
  const view = shownView(profile, useStore((s) => s.view));
  const go = useAccount((s) => s.go);
  const [find, setFind] = useState("");
  const c = t.chat;
  useEffect(() => { void connect(); }, [connect]);
  const fresh = () => { go("chat"); useChat.getState().open(null); close(); };
  const row = "nav-side flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[0.9375rem] max-lg:min-h-12";
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
        <button type="button" onClick={fresh} title={c.newChat} className="flex min-h-11 items-center gap-2.5 text-lg font-semibold tracking-[-0.015em]"><Mark size={24} /><span><Wordmark /></span></button>
        {drawer && <button type="button" aria-label={c.menu.close} onClick={close} className="grid size-11 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary"><X size={20} /></button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <button type="button" onClick={fresh} aria-current={view === "chat" && !active ? "page" : undefined} className={cx(row, "font-medium", view === "chat" && !active && "is-on")}><SquarePen size={18} aria-hidden="true" />{c.newChat}</button>
        <label className="nav-side flex min-h-10 items-center gap-3 rounded-lg px-3 focus-within:bg-elevated max-lg:min-h-12"><Search size={18} aria-hidden="true" /><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={c.menu.search} aria-label={c.menu.search} className="h-9 min-w-0 flex-1 bg-transparent text-[0.9375rem] text-primary placeholder:text-secondary focus:outline-none max-lg:text-base" /></label>
        <nav aria-label={t.nav.views} className="mt-3">
          {SPACE_VIEWS[profile].filter((v) => v !== "chat").map((id) => {
            const Icon = ICONS[id];
            return <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => { go(id); close(); }} className={cx(row, view === id && "is-on")}><Icon size={18} aria-hidden="true" />{viewName(t, id)}</button>;
          })}
        </nav>
        <Recent find={find} close={close} />
      </div>
      <div className="space-y-3 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"><div className="px-1 empty:hidden"><ConnectionNote /></div><AccountRow close={close} /></div>
    </div>
  );
}

/** The menu: beside the page on wide screens, over it on narrow ones and in the Lab, which needs the width. */
export function Sidebar({ docked }: { docked: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useLayer("menu");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, a[href]")].filter((x) => x.offsetParent);
      const edge = e.shiftKey ? all[0] : all.at(-1);
      if (document.activeElement === edge || document.activeElement === box.current && e.shiftKey) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); before?.focus(); };
  }, [open, setOpen]);
  return (
    <>
      {docked && <aside className="app-side w-[272px] shrink-0 border-r bg-panel max-lg:hidden"><Content close={() => undefined} /></aside>}
      {open && (
        <div className={cx("fixed inset-0 z-50", docked && "lg:hidden")}>
          <button type="button" tabIndex={-1} aria-label={t.chat.menu.close} className="absolute inset-0 bg-black/55" onClick={() => setOpen(false)} />
          <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.nav.views} className="drawer absolute inset-y-0 left-0 w-[min(330px,88vw)] border-r bg-panel focus:outline-none"><Content drawer close={() => setOpen(false)} /></div>
        </div>
      )}
    </>
  );
}
