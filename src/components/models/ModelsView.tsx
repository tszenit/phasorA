import { ArrowRight, ArrowUpRight, Copy, Search } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { MODELS, type ModelEntry } from "../../data/models";
import { useI18n } from "../../i18n";
import { copyText } from "../../services/download";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import type { Discipline } from "../../store/types";
import { Button, cx, Segmented } from "../ui";
import { Highlighted } from "../ui/highlight";

const BenchView = lazy(() => import("./BenchView"));

function Detail({ m, className }: { m: ModelEntry; className?: string }) {
  const { t, pick } = useI18n();
  const notify = useStore((s) => s.notify);
  const load = useStore((s) => s.loadScenario);
  const row = "grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2 text-sm";
  const link = "inline-flex items-center gap-1 text-sm text-primary underline decoration-strong underline-offset-4 hover:decoration-primary";
  return (
    <article className={cx("min-w-0", className)}>
      <div className="p-4 lg:p-5">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">{m.name}</h2>
        <p className="mt-2 max-w-[65ch] text-[0.9375rem] leading-relaxed text-[#C3C9D2]">{pick(m.summary)}</p>
        <dl className="mt-4 divide-y divide-hairline border-y">
          <div className={row}><dt className="text-secondary">{t.models.architecture}</dt><dd>{pick(m.architecture)}</dd></div>
          <div className={row}><dt className="text-secondary">{t.models.licence}</dt><dd className="num text-xs leading-5">{m.licence}</dd></div>
          <div className={row}><dt className="text-secondary">{t.models.level}</dt><dd>{m.level} · {t.nav.levels[m.level]}</dd></div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          {m.url && <a className={link} href={m.url} target="_blank" rel="noreferrer">{t.models.docs}<ArrowUpRight size={13} aria-hidden="true" /></a>}
          {m.paper && <a className={link} href={m.paper.url} target="_blank" rel="noreferrer">{m.paper.label}<ArrowUpRight size={13} aria-hidden="true" /></a>}
          {m.own && <Button onClick={() => load({ id: "phasornet", discipline: "mri", patch: { b0: 0.55, trajectory: "spiral", r: 4 }, method: "ai", viewMode: "secondary", level: 3 })}>{t.models.openLab}<ArrowRight size={14} /></Button>}
        </div>
      </div>
      <div className="border-t bg-input">
        <div className="flex items-center justify-between px-4 pt-2 lg:px-5">
          <span className="text-xs text-secondary">{m.language}</span>
          <Button variant="ghost" onClick={async () => (await copyText(m.snippet)) && notify(t.toast.codeCopied)}><Copy size={13} />{t.models.copySnippet}</Button>
        </div>
        <pre tabIndex={0} className="num overflow-x-auto px-4 pt-1 pb-5 text-xs leading-[1.65] text-[#C3C9D2] lg:px-5"><Highlighted text={m.snippet} language={m.language === "Julia" ? "julia" : "python"} /></pre>
      </div>
    </article>
  );
}

export function ModelsView() {
  const { t, pick, lang } = useI18n();
  const discipline = useStore((s) => s.discipline);
  const focus = useStore((s) => s.focus);
  const tab = focus === "bench" ? "bench" : "catalogue";
  const setTab = (v: "catalogue" | "bench") => useStore.setState({ focus: v === "bench" ? "bench" : null });
  const [filter, setFilter] = useKept<Discipline | "all">("models.filter", "all");
  const [query, setQuery] = useKept("models.query", "");
  const [last, setLast] = useKept("models.open", MODELS[0].id);
  const open = MODELS.some((m) => m.id === focus) ? focus : last;
  const first = useState(discipline)[0];
  useEffect(() => { if (discipline !== first) setFilter(discipline); }, [discipline, first]);

  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return MODELS.filter((m) => {
      if (filter !== "all" && m.discipline !== filter) return false;
      const text = [m.name, m.language, m.licence, ...m.tags, pick(m.summary), pick(m.architecture), t.nav[m.discipline]].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [query, filter, lang]);
  const current = list.find((m) => m.id === open) ?? list[0];

  const tabs = <Segmented label={t.bench.views} value={tab} onChange={setTab} options={[{ value: "catalogue" as const, label: t.bench.catalogue }, { value: "bench" as const, label: t.bench.tab }]} />;
  if (tab === "bench") return (
    <div className="mx-auto max-w-[1560px] p-4 max-lg:pb-28 lg:p-6">
      <div className="mb-5">{tabs}</div>
      <Suspense fallback={<p role="status" className="grid h-64 place-items-center text-sm text-secondary">{t.bench.loading}</p>}><BenchView /></Suspense>
    </div>
  );
  return (
    <div className="mx-auto flex max-w-[1560px] flex-col p-4 max-lg:pb-28 lg:h-full lg:p-6">
      <div className="mb-5">{tabs}</div>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">{t.models.title}</h1>
          <p className="mt-1.5 text-[0.9375rem] text-secondary">{t.models.intro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Segmented label={t.nav.disciplines} value={filter} onChange={setFilter} className="max-sm:w-full" fill={false}
            options={[{ value: "all" as const, label: t.models.all }, ...(["mri", "neuro", "bio"] as const).map((d) => ({ value: d, label: t.nav[`${d}Short`] }))]} />
          <label className="relative max-sm:w-full">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-secondary" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.models.search} aria-label={t.models.search}
              className="h-8 w-72 rounded-md border bg-input pr-3 pl-8 text-sm placeholder:text-secondary focus:border-strong max-lg:h-10 max-sm:w-full max-sm:text-base" />
          </label>
        </div>
      </header>
      <p className="mt-4 text-xs text-secondary" role="status">{t.models.showing(list.length, MODELS.length)}</p>
      {list.length === 0 ? (
        <div className="panel mt-2 grid place-items-center gap-3 p-12 text-center">
          <p className="max-w-[44ch] text-sm text-secondary">{t.models.empty}</p>
          <Button onClick={() => { setQuery(""); setFilter("all"); }}>{t.models.clear}</Button>
        </div>
      ) : (
        <div className="panel mt-2 overflow-hidden lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <ul className="divide-y divide-hairline lg:overflow-y-auto lg:border-r">
            {list.map((m) => {
              const on = m === current;
              return (
                <li key={m.id}>
                  <button type="button" aria-expanded={on} onClick={() => { setLast(m.id); if (focus) useStore.setState({ focus: null }); }} className={cx("grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 px-4 py-3 text-left transition-colors", on ? "bg-elevated" : "hover:bg-elevated/60")}>
                    <span className="text-sm font-semibold">{m.name}</span>
                    <span className="num text-right text-2xs text-secondary">{m.licence}</span>
                    <span className="truncate text-xs text-secondary">{pick(m.architecture)}</span>
                    <span className="text-right text-2xs text-secondary">{m.own ? t.models.own : t.nav[`${m.discipline}Short`]}</span>
                  </button>
                  {on && <Detail m={m} className="border-t lg:hidden" />}
                </li>
              );
            })}
          </ul>
          {current && <Detail key={current.id} m={current} className="max-lg:hidden lg:overflow-y-auto" />}
        </div>
      )}
    </div>
  );
}
