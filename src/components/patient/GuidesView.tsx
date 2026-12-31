import { ArrowLeft, ChevronRight, MessageSquare, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { GUIDES } from "../../data/guides";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { useAsk } from "../home/AskBar";
import { Button, cx } from "../ui";
import { GuideBody } from "./GuideBody";

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function GuidesView() {
  const { t, pick } = useI18n();
  const focus = useStore((s) => s.focus);
  const ask = useAsk();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(focus);
  useEffect(() => setOpen(focus), [focus]);
  const x = t.spaces.guides;
  const words = plain(query).split(/\s+/).filter(Boolean);
  const list = GUIDES.filter((g) => { const hay = plain(`${pick(g.title)} ${g.words} ${pick(g.what)}`); return words.every((w) => hay.includes(w)); });
  const guide = GUIDES.find((g) => g.id === open);
  const wide = guide ?? list[0];
  const choose = (id: string | null) => { setOpen(id); document.getElementById("main")?.scrollTo({ top: 0 }); };
  const detail = (g: typeof wide) => (
    <article>
      <h2 className="title-lg">{pick(g.title)}</h2>
      <div className="mt-5"><GuideBody guide={g} /></div>
      <Button size="md" className="mt-4" onClick={() => ask(pick(g.title))}><MessageSquare size={16} aria-hidden="true" />{t.spaces.patient.askAbout}</Button>
    </article>
  );
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-9">
      {guide && <Button variant="ghost" size="md" className="-ml-3 mb-3 lg:hidden" onClick={() => choose(null)}><ArrowLeft size={16} aria-hidden="true" />{x.title}</Button>}
      <div className="grid gap-x-12 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className={cx(guide && "max-lg:hidden")}>
          <h1 className="title-lg">{x.title}</h1>
          <p className="mt-1.5 text-base text-secondary">{x.body}</p>
          <label className="mt-5 flex h-12 items-center gap-2.5 rounded-lg border border-strong bg-input px-3.5 focus-within:border-primary">
            <Search size={18} className="shrink-0 text-secondary" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={x.search} aria-label={x.search} className="h-full min-w-0 flex-1 bg-transparent text-base placeholder:text-secondary focus:outline-none" />
          </label>
          <ul className="mt-3">
            {list.map((g) => (
              <li key={g.id} className="border-b last:border-0">
                <button type="button" aria-current={g === wide ? "true" : undefined} onClick={() => choose(g.id)} className={cx("flex min-h-14 w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left text-base hover:bg-elevated", g === wide && "lg:bg-elevated lg:font-semibold")}>{pick(g.title)}<ChevronRight size={17} className="shrink-0 text-secondary" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          {!list.length && <div className="mt-4"><p className="text-base">{x.none}</p><Button size="md" className="mt-3" onClick={() => ask(query)}>{x.askChat}</Button></div>}
        </div>
        {wide && <div className={cx(!guide && "max-lg:hidden")}>{detail(wide)}</div>}
      </div>
    </div>
  );
}
