import { ArrowRight, BookOpen, Boxes, ChevronDown, Download, FileCode, FileJson, FlaskConical, Image, MessageSquare, Play, Shapes, Share2, Stethoscope } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { APPLICATIONS } from "../../data/applications";
import { BRAND } from "../../data/brand";
import { LESSONS } from "../../data/lessons";
import { useI18n } from "../../i18n";
import { copyText, download, EMBEDDED } from "../../services/download";
import { configJson, figureSvg, svgToPng } from "../../services/figure";
import { scriptsFor } from "../../services/scripts";
import { useStore } from "../../store";
import type { Level, View } from "../../store/types";
import { toQuery } from "../../store/url";
import { RuntimeInfo } from "../lab/LabView";
import { Button, cx, Mark, Segmented } from "../ui";

const VIEWS: { id: View; icon: typeof BookOpen }[] = [
  { id: "chat", icon: MessageSquare },
  { id: "learn", icon: BookOpen },
  { id: "lab", icon: FlaskConical },
  { id: "models", icon: Boxes },
  { id: "applications", icon: Stethoscope },
];

function ExportMenu() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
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
        <div role="menu" aria-label={t.actions.export} className="absolute top-full right-0 z-50 mt-1.5 w-72 rounded-lg border border-strong bg-elevated p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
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
  const setView = useStore((s) => s.setView);
  const notify = useStore((s) => s.notify);
  const share = async () => {
    if (EMBEDDED) return notify(t.toast.linkEmbedded);
    const url = `${location.origin}${location.pathname}?${toQuery(useStore.getState())}`;
    if (await copyText(url)) notify(t.toast.linkCopied);
    else notify(t.toast.linkManual, url);
  };
  // Sharing and exporting act on the Lab scenario, so the chat does not offer them
  if (view === "chat") return <Button className="max-md:hidden" onClick={() => setView("lab")}>{t.nav.lab}<ArrowRight size={14} aria-hidden="true" /></Button>;
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Button onClick={share} aria-label={t.actions.share} title={t.actions.share} className="max-xl:px-2"><Share2 size={14} aria-hidden="true" /><span className="max-xl:hidden">{t.actions.share}</span></Button>
      <ExportMenu />
      {view === "lab" ? (
        <Button variant="primary" onClick={() => simulate(true)} aria-busy={running} className="max-md:px-3">
          <Play size={13} fill="currentColor" aria-hidden="true" /><span className="max-sm:sr-only">{running ? t.actions.running : t.actions.run}</span>
        </Button>
      ) : (
        <Button variant="primary" onClick={() => setView("lab")} className="max-md:px-3">{t.nav.lab}<ArrowRight size={14} aria-hidden="true" /></Button>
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
const Wordmark = () => <>{BRAND.name.slice(0, -1)}<span className="text-teal">{BRAND.name.slice(-1)}</span></>;

export function Header() {
  const { t, lang } = useI18n();
  const chat = useStore((s) => s.view === "chat");
  const { view, setView, discipline, setDiscipline, level, setLevel, setLang } = useStore();
  const langs = <Segmented dense label={t.nav.language} value={lang} onChange={setLang} options={(["en", "es", "de"] as const).map((l) => ({ value: l, label: l.toUpperCase() }))} />;
  const levels = (names: boolean): { value: Level; label: ReactNode; title: string }[] => ([1, 2, 3] as Level[]).map((l) => ({
    value: l, title: `${t.nav.level} ${l} · ${t.nav.levels[l]}: ${t.nav.levelHints[l]}`,
    label: <>{l}{names && <span className="max-2xl:sr-only"> · {t.nav.levels[l]}</span>}</>,
  }));
  return (
    <header className="z-40 shrink-0 border-b bg-panel">
      <div className="flex h-12 items-center gap-3 px-3 max-md:h-14">
        <button type="button" onClick={() => setView("chat")} className="flex shrink-0 items-center gap-2" title={t.brand.tagline}>
          <Mark size={22} /><span className={cx("text-[0.9375rem] font-semibold tracking-[-0.01em] max-[400px]:sr-only", chat && "max-[400px]:not-sr-only")}><Wordmark /></span>
        </button>
        <div className={cx("mx-auto hidden", !chat && "md:block")}>
          <Segmented label={t.nav.disciplines} value={discipline} onChange={setDiscipline} options={(["mri", "neuro", "bio"] as const).map((d) => ({ value: d, label: <><span className="max-lg:hidden">{t.nav[d]}</span><span className="lg:hidden">{t.nav[`${d}Short`]}</span></> }))} />
        </div>
        <div className={cx("flex items-center gap-2.5", chat ? "ml-auto" : "max-md:ml-auto")}>
          {!chat && <RuntimeInfo className="max-2xl:hidden" />}
          {langs}
          <Actions />
        </div>
      </div>
      <div className={cx("grid h-10 grid-cols-[1fr_auto_1fr] items-center gap-3 border-t px-3 max-md:flex max-md:h-12 max-md:justify-between", chat && "max-md:hidden")}>
        <div className="max-md:hidden">{!chat && <Breadcrumb />}</div>
        <nav aria-label={t.nav.views} className="flex h-full max-md:hidden">
          {VIEWS.map(({ id }) => (
            <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => setView(id)}
              className={cx("relative px-3.5 text-sm font-medium transition-colors", view === id ? "text-primary after:absolute after:inset-x-3.5 after:bottom-0 after:h-px after:bg-primary" : "text-secondary hover:text-primary")}>
              {t.nav[id]}
            </button>
          ))}
        </nav>
        <Segmented dense className="md:hidden" label={t.nav.disciplines} value={discipline} onChange={setDiscipline} options={(["mri", "neuro", "bio"] as const).map((d) => ({ value: d, label: t.nav[`${d}Short`] }))} />
        <div className={cx("flex items-center justify-end gap-2", chat && "invisible")}>
          <span className="text-xs text-secondary max-lg:sr-only">{t.nav.level}</span>
          <Segmented dense label={t.nav.level} value={level} onChange={setLevel} options={levels(true)} />
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { t } = useI18n();
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  return (
    <nav aria-label={t.nav.views} className="z-40 grid shrink-0 grid-cols-5 border-t bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
      {VIEWS.map(({ id, icon: Icon }) => (
        <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => setView(id)} className={cx("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 text-2xs", view === id ? "text-primary" : "text-secondary")}>
          <Icon size={18} aria-hidden="true" /><span className="max-w-full truncate">{id === "models" ? t.nav.modelsShort : id === "applications" ? t.nav.applicationsShort : t.nav[id]}</span>
        </button>
      ))}
    </nav>
  );
}
