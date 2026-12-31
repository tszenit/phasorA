import { ArrowLeft, ArrowRight, BookHeart, BookOpen, Boxes, Check, ChevronDown, ClipboardList, Download, FileCode, FileHeart, FileJson, FlaskConical, House, Image, Lock, MessageSquare, Play, Shapes, Share2, Stethoscope, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { APPLICATIONS } from "../../data/applications";
import { BRAND } from "../../data/brand";
import { LESSONS } from "../../data/lessons";
import { canUse } from "../../data/plans";
import { PROFILES } from "../../data/profiles";
import { SPACE_VIEWS } from "../../data/spaces";
import { useI18n, type Dictionary } from "../../i18n";
import { copyText, download, EMBEDDED } from "../../services/download";
import { configJson, figureSvg, svgToPng } from "../../services/figure";
import { scriptsFor } from "../../services/scripts";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { useChat } from "../../store/chat";
import { back, shownView, useNav } from "../../store/nav";
import type { Lang, Level, View } from "../../store/types";
import { toQuery } from "../../store/url";
import { RuntimeInfo } from "../lab/LabView";
import { Button, cx, Mark, Segmented } from "../ui";

const ICONS: Record<View, typeof BookOpen> = {
  home: House, guides: BookHeart, visit: ClipboardList, exams: FileHeart, account: UserRound, chat: MessageSquare, learn: BookOpen, lab: FlaskConical, models: Boxes, applications: Stethoscope,
};

/** A menu that the phone's back button closes before leaving the screen. */
export function useLayer(id: string): [boolean, (on: boolean) => void] {
  const open = useNav((s) => s.layer === id);
  const setLayer = useNav((s) => s.setLayer);
  return [open, useCallback((on: boolean) => setLayer(on ? id : null), [id, setLayer])];
}

/** Goes to the place the person came from, and says which one. */
function BackButton() {
  const { t } = useI18n();
  const from = useNav((s) => s.from);
  const profile = useChat((s) => s.profile);
  const place = from ? viewName(t, from.view) : t.spaces.nav.home;
  const label = t.spaces.backTo(from && from.space !== profile ? `${place}, ${t.spaces.space.items[from.space].name}` : place);
  return <button type="button" onClick={back} aria-label={label} title={label} className="-ml-1.5 grid size-9 shrink-0 place-items-center rounded-md hover:bg-elevated max-md:size-11"><ArrowLeft size={20} aria-hidden="true" /></button>;
}

function ExportMenu() {
  const { t } = useI18n();
  const [open, setOpen] = useLayer("export");
  const root = useRef<HTMLDivElement>(null);
  const discipline = useStore((s) => s.discipline);
  const ready = useStore((s) => s.results[s.discipline] !== null);
  const notify = useStore((s) => s.notify);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    root.current?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus();
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const save = async (kind: "script" | "config" | "png" | "svg") => {
    setOpen(false);
    const s = useStore.getState();
    const stem = `phasora-${s.discipline === "bio" ? s.params.bio.organ : s.discipline === "mri" ? s.params.mri.anatomy : "eeg"}`;
    let name = "";
    let ok: string | null = null;
    try {
      if (kind === "script") {
        const list = scriptsFor(s.discipline, s.params);
        const script = list[Math.min(s.codeTab, list.length - 1)];
        name = script.file;
        ok = await download(name, script.text, "text/plain");
      } else if (kind === "config") {
        name = `${stem}.json`;
        ok = await download(name, configJson(s), "application/json");
      } else {
        name = `${stem}.${kind}`;
        const svg = figureSvg(s);
        if (svg) ok = await download(name, kind === "svg" ? svg : await svgToPng(svg), kind === "svg" ? "image/svg+xml" : "image/png");
      }
    } catch {
      ok = null;
    }
    notify(ok ? t.toast.exported(ok) : t.toast.exportBlocked);
  };
  const items = [
    ["script", FileCode, `${t.exportMenu.script}, .${discipline === "mri" ? "jl / .py" : "py"}`, t.exportMenu.scriptHint, true],
    ["config", FileJson, `${t.exportMenu.config}, .json`, t.exportMenu.configHint, true],
    ["png", Image, t.exportMenu.png, t.exportMenu.pngHint, ready],
    ["svg", Shapes, t.exportMenu.svg, t.exportMenu.svgHint, ready],
  ] as const;
  return (
    <div ref={root} className="relative" onKeyDown={(e) => {
      if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); }
      if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const all = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? [])];
        const i = all.indexOf(document.activeElement as HTMLElement);
        all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
      }
    }}>
      <Button aria-haspopup="menu" aria-expanded={open} aria-label={t.actions.export} onClick={() => setOpen(!open)} className="max-xl:px-2">
        <Download size={14} aria-hidden="true" /><span className="max-xl:hidden">{t.actions.export}</span><ChevronDown size={12} aria-hidden="true" className="max-xl:hidden" />
      </Button>
      {open && (
        <div role="menu" aria-label={t.actions.export} className="absolute top-full right-0 z-50 mt-1.5 w-72 rounded-lg border border-strong bg-elevated p-1 shadow-[var(--shadow-pop)]">
          {items.map(([kind, Icon, label, hint, on]) => (
            <button key={kind} type="button" role="menuitem" disabled={!on} onClick={() => save(kind)} className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-hairline focus-visible:bg-hairline disabled:opacity-45">
              <Icon size={15} className="mt-0.5 shrink-0 text-secondary" aria-hidden="true" />
              <span><span className="block text-sm">{label}</span><span className="block text-2xs text-secondary">{hint}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Actions() {
  const { t } = useI18n();
  const view = useStore((s) => s.view);
  const running = useStore((s) => s.run[s.discipline].status === "running");
  const simulate = useStore((s) => s.simulate);
  const go = useAccount((s) => s.go);
  const notify = useStore((s) => s.notify);
  const share = async () => {
    if (EMBEDDED) return notify(t.toast.linkEmbedded);
    const url = `${location.origin}${location.pathname}?${toQuery(useStore.getState())}`;
    if (await copyText(url)) notify(t.toast.linkCopied);
    else notify(t.toast.linkManual, url);
  };
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Button onClick={share} aria-label={t.actions.share} title={t.actions.share} className="max-xl:px-2"><Share2 size={14} aria-hidden="true" /><span className="max-xl:hidden">{t.actions.share}</span></Button>
      <ExportMenu />
      {view === "lab" ? (
        <Button variant="primary" onClick={() => simulate(true)} aria-busy={running} className="max-md:px-3">
          <Play size={13} fill="currentColor" aria-hidden="true" /><span className="max-sm:sr-only">{running ? t.actions.running : t.actions.run}</span>
        </Button>
      ) : (
        <Button variant="primary" onClick={() => go("lab")} className="max-md:hidden">{t.nav.lab}<ArrowRight size={14} aria-hidden="true" /></Button>
      )}
    </div>
  );
}

function Breadcrumb() {
  const { t, pick } = useI18n();
  const discipline = useStore((s) => s.discipline);
  const scenario = useStore((s) => s.scenario);
  const [kind, id] = scenario?.split(":") ?? [];
  const name = kind === "app" ? APPLICATIONS.find((a) => a.id === id)?.title : kind === "lesson" ? LESSONS.find((l) => l.id === id)?.title : undefined;
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-xs text-secondary">
      <span className="shrink-0">{t.nav[discipline]}</span>
      {name && <><span aria-hidden="true">/</span><span className="truncate text-primary">{pick(name)}</span></>}
    </p>
  );
}

/** The last A is a capital on purpose: it is read as the English letter. */
export const Wordmark = () => <>{BRAND.name.slice(0, -1)}<span className="text-teal">{BRAND.name.slice(-1)}</span></>;

export function viewName(t: Dictionary, view: View, short = false): string {
  if (view === "home" || view === "guides" || view === "visit" || view === "account") return t.spaces.nav[view];
  if (view === "exams") return t.clinic.exams.nav;
  if (short && view === "models") return t.nav.modelsShort;
  if (short && view === "applications") return t.nav.applicationsShort;
  return t.nav[view];
}

/** Names the current space and moves between the ones the plan includes. */
function SpaceMenu() {
  const { t } = useI18n();
  const [open, setOpen] = useLayer("spaces");
  const root = useRef<HTMLDivElement>(null);
  const profile = useChat((s) => s.profile);
  const { account, enter } = useAccount();
  const x = t.spaces;
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    root.current?.querySelector<HTMLElement>("[role=menuitemradio]")?.focus();
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div ref={root} className="relative" onKeyDown={(e) => {
      if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); }
      if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const all = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? [])];
        all[(all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
      }
    }}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${x.nav.switch}: ${x.space.items[profile].name}`} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium hover:bg-elevated max-md:h-11">
        {x.space.items[profile].name}<ChevronDown size={14} className="text-secondary" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label={x.nav.switch} className="absolute top-full left-0 z-50 mt-1.5 w-72 rounded-lg border border-strong bg-elevated p-1 shadow-[var(--shadow-pop)]">
          {PROFILES.map((p) => {
            const locked = canUse(account, p) !== "ok";
            return (
              <button key={p} type="button" role="menuitemradio" aria-checked={p === profile} onClick={() => { setOpen(false); if (p !== profile) enter(p); }} className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-hairline focus-visible:bg-hairline">
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{x.space.items[p].name}</span><span className="block text-xs text-secondary">{x.space.items[p].line}</span></span>
                {p === profile ? <Check size={16} className="text-teal" aria-hidden="true" /> : locked && <Lock size={14} className="text-secondary" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TOOLS: readonly View[] = ["learn", "lab", "models", "applications"];

export function Header() {
  const { t } = useI18n();
  const { view: wanted, discipline, setDiscipline, level, setLevel, lang, setLang } = useStore();
  const { account, visitor, go, open } = useAccount();
  const view = shownView(useChat((s) => s.profile), wanted);
  const tool = TOOLS.includes(view);
  const disciplines = (["mri", "neuro", "bio"] as const);
  const levels = ([1, 2, 3] as Level[]).map((l) => ({ value: l, title: `${t.nav.level} ${l} · ${t.nav.levels[l]}: ${t.nav.levelHints[l]}`, label: <>{l}<span className="max-2xl:sr-only"> · {t.nav.levels[l]}</span></> }));
  const initial = account?.name.trim().charAt(0).toUpperCase();
  return (
    <header className="app-header z-40 shrink-0 border-b bg-panel">
      <div className="flex h-14 items-center gap-1.5 px-3 md:gap-3 md:px-4">
        {view !== "home" && !visitor && <BackButton />}
        <button type="button" onClick={() => go("home")} className={cx("flex shrink-0 items-center gap-2 max-md:min-h-11", view !== "home" && !visitor && "max-sm:hidden")} title={t.spaces.nav.home}>
          <span className="text-primary"><Mark size={24} /></span><span className={cx("text-base font-semibold tracking-[-0.01em]", tool && "max-sm:sr-only")}><Wordmark /></span>
        </button>
        {!visitor && <><span className="h-5 w-px bg-hairline max-sm:hidden" aria-hidden="true" /><SpaceMenu /></>}
        <div className="ml-auto flex items-center gap-2">
          {view === "lab" && <RuntimeInfo className="max-2xl:hidden" />}
          {tool && <Actions />}
          {visitor && <select aria-label={t.nav.language} value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-8 rounded-md border bg-input px-1.5 text-sm max-md:h-11"><option value="es">ES</option><option value="en">EN</option><option value="de">DE</option></select>}
          {account && account.provider !== "guest"
            ? <button type="button" onClick={() => go("account")} aria-current={view === "account" ? "page" : undefined} aria-label={t.spaces.nav.account} title={t.spaces.nav.account} className="grid size-9 shrink-0 place-items-center rounded-full border border-strong bg-elevated text-sm font-semibold hover:border-primary max-md:size-11">{initial || <UserRound size={16} aria-hidden="true" />}</button>
            : <Button className={cx(tool && "max-sm:hidden")} onClick={() => open(visitor ? "welcome" : "account")}>{t.spaces.welcome.create}</Button>}
        </div>
      </div>
      {tool && (
        <div className="flex h-11 items-center justify-between gap-3 border-t px-3 max-md:h-12 md:px-4">
          <div className="min-w-0 flex-1 max-lg:hidden"><Breadcrumb /></div>
          <Segmented dense label={t.nav.disciplines} value={discipline} onChange={setDiscipline} options={disciplines.map((d) => ({ value: d, label: <><span className="max-md:hidden">{t.nav[d]}</span><span className="md:hidden">{t.nav[`${d}Short`]}</span></> }))} />
          <div className="flex flex-1 items-center justify-end gap-2 max-lg:flex-none">
            <span className="text-xs text-secondary max-lg:sr-only">{t.nav.level}</span>
            <Segmented dense label={t.nav.level} value={level} onChange={setLevel} options={levels} />
          </div>
        </div>
      )}
    </header>
  );
}

function NavItem({ id, side }: { id: View; side: boolean }) {
  const { t } = useI18n();
  const wanted = useStore((s) => s.view);
  const on = shownView(useChat((s) => s.profile), wanted) === id;
  const go = useAccount((s) => s.go);
  const Icon = ICONS[id];
  return (
    <button type="button" aria-current={on ? "page" : undefined} onClick={() => go(id)} className={cx("nav-item", side ? "nav-side" : "nav-tab", on && "is-on")}>
      <span className="nav-icon"><Icon size={side ? 20 : 22} aria-hidden="true" strokeWidth={on ? 2.2 : 1.8} /></span>
      <span className="nav-label">{viewName(t, id, true)}</span>
    </button>
  );
}

/** Tablets and desktop. Compact beside the Lab, which needs the width. */
export function Rail() {
  const { t } = useI18n();
  const profile = useChat((s) => s.profile);
  const lab = useStore((s) => s.view === "lab");
  return (
    <nav aria-label={t.nav.views} className={cx("nav-rail flex shrink-0 flex-col gap-1 border-r bg-panel p-2 max-md:hidden", lab && "is-compact")}>
      {SPACE_VIEWS[profile].map((id) => <NavItem key={id} id={id} side />)}
    </nav>
  );
}

export function BottomNav() {
  const { t } = useI18n();
  const profile = useChat((s) => s.profile);
  const views = SPACE_VIEWS[profile];
  return (
    <nav aria-label={t.nav.views} style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }} className="nav-bar z-40 grid shrink-0 border-t bg-panel md:hidden">
      {views.map((id) => <NavItem key={id} id={id} side={false} />)}
    </nav>
  );
}
