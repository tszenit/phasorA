import { ArrowRight, ChevronDown } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useI18n } from "../../i18n";
import { skillsOf, type Skill } from "../../services/chat/skills";
import { useChat } from "../../store/chat";
import { useAsk } from "../chat/useAsk";
import { Button, cx } from "../ui";

const Markdown = lazy(() => import("../chat/Markdown"));

function Row({ s }: { s: Skill }) {
  const { t, lang } = useI18n();
  const x = t.chat.skills;
  const ask = useAsk();
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="title-md">{s.name[lang]}{!s.ready && <span className="ml-2.5 rounded-full border border-strong px-2.5 py-0.5 align-middle text-sm font-normal tracking-normal text-secondary">{x.soon}</span>}</h2>
          <p className="mt-1 max-w-[64ch] text-base leading-relaxed text-secondary">{s.summary[lang]}{!s.ready && ` ${x.soonHint}`}</p>
          {s.reviewed && <p className="mt-1 text-sm text-secondary">{x.reviewed(s.reviewed)}</p>}
        </div>
        <Button size="md" onClick={() => ask(s.example[lang])} title={s.example[lang]} aria-label={`${x.try}: ${s.example[lang]}`}>{x.try}<ArrowRight size={16} aria-hidden="true" /></Button>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-2 flex min-h-9 items-center gap-1.5 text-[0.9375rem] font-medium text-teal max-md:min-h-11">{x.how}<ChevronDown size={16} className={cx("transition-transform", open && "rotate-180")} aria-hidden="true" /></button>
      {open && <div lang="es" className="mt-2 max-w-[72ch] rounded-xl bg-elevated px-5 py-4 text-[0.9375rem] leading-relaxed [&_h1]:hidden [&_h2]:text-base"><Suspense fallback={null}><Markdown text={s.body} /></Suspense></div>}
    </li>
  );
}

/** What the app knows how to do in this space, and the exact instructions behind each one. */
export function SkillsView() {
  const { t } = useI18n();
  const list = skillsOf(useChat((s) => s.profile));
  const x = t.chat.skills;
  return (
    <div className="mx-auto max-w-[900px] px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="title-lg">{x.title}</h1>
      <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-secondary">{x.body}</p>
      {list.some((s) => !s.reviewed) && <p className="mt-4 rounded-xl bg-amber-dim px-4 py-3 text-base">{x.review}.</p>}
      <ul className="mt-4 border-t">{list.map((s) => <Row key={s.id} s={s} />)}</ul>
    </div>
  );
}
