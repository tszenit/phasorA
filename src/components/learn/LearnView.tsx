import { ArrowLeft, ArrowRight, Check, CircleCheck, FlaskConical, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useKept } from "../../services/kept";
import { LESSONS, type Lesson } from "../../data/lessons";
import { DEFAULT_BIO, DEFAULT_MRI, DEFAULT_NEURO, normalizeBio, normalizeMri, normalizeNeuro } from "../../data/parameters";
import { useI18n } from "../../i18n";
import { store } from "../../services/demo";
import { useStore } from "../../store";
import type { Discipline, Level, Params } from "../../store/types";
import { Button, cx, Equation } from "../ui";
import { Challenge } from "./Challenge";
import { Experiment } from "./experiments";

const KEY = "phasora.lessons";
/** Stands among the lessons, so the way back treats it as one of them */
const PRACTICE = "practice";
const readDone = (): string[] => {
  const v = store.get<unknown>(KEY, []);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
};

const resolve = (d: Discipline, patch: Partial<Params[Discipline]>): Params[Discipline] =>
  d === "mri" ? normalizeMri({ ...DEFAULT_MRI, ...(patch as Partial<Params["mri"]>) }) : d === "neuro" ? normalizeNeuro({ ...DEFAULT_NEURO, ...(patch as Partial<Params["neuro"]>) }) : normalizeBio({ ...DEFAULT_BIO, ...(patch as Partial<Params["bio"]>) });

const Rich = ({ text }: { text: string }) => <>{text.split("**").map((s, i) => (i % 2 ? <strong key={i} className="font-semibold text-primary">{s}</strong> : <Fragment key={i}>{s}</Fragment>))}</>;

function Question({ lesson, done, onDone }: { lesson: Lesson; done: boolean; onDone: () => void }) {
  const { t, pick } = useI18n();
  const [choice, setChoice] = useState<number | null>(done ? lesson.question.answer : null);
  const { prompt, options, answer, why } = lesson.question;
  const right = choice === answer;
  return (
    <section aria-labelledby="check" className="border-t pt-5">
      <h2 id="check" className="text-sm font-semibold">{t.learn.check}</h2>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed">{pick(prompt)}</p>
      <div className="mt-3 space-y-2">
        {pick(options).map((o, i) => {
          const on = choice === i;
          return (
            <button key={i} type="button" aria-pressed={on} onClick={() => { setChoice(i); if (i === answer) onDone(); }}
              className={cx("flex min-h-11 w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors", on ? (right ? "border-ok/60 bg-ok/10" : "border-amber/60 bg-amber-dim") : "bg-panel hover:border-strong")}>
              <span className={cx("grid size-5 shrink-0 place-items-center rounded-full border", on && "border-transparent", on && (right ? "bg-ok text-canvas" : "bg-amber text-canvas"))}>{on && (right ? <Check size={12} /> : <X size={12} />)}</span>
              {o}
            </button>
          );
        })}
      </div>
      <p role="status" className="mt-3 min-h-10 text-sm leading-relaxed text-secondary">
        {choice !== null && (right ? <><strong className="text-primary">{t.learn.correct}. </strong>{pick(why)}</> : <><strong className="text-primary">{t.learn.incorrect}. </strong>{t.learn.again}.</>)}
      </p>
    </section>
  );
}

export function LearnView() {
  const { t, pick } = useI18n();
  const discipline = useStore((s) => s.discipline);
  const chosen = useStore((s) => s.lesson);
  const setLesson = useStore((s) => s.setLesson);
  const loadScenario = useStore((s) => s.loadScenario);
  const [done, setDone] = useState(readDone);
  const [patches, setPatches] = useKept<Record<string, Partial<Params[Discipline]>>>("learn.patches", {});

  const list = LESSONS.filter((l) => l.discipline === discipline);
  const lesson = list.find((l) => l.id === chosen) ?? list[0];
  const practising = chosen === PRACTICE && discipline === "mri";
  const index = list.indexOf(lesson);
  const patch = patches[lesson.id];
  const p = useMemo(() => resolve(lesson.discipline, { ...lesson.scenario.patch, ...patch }), [lesson, patch]);
  const complete = (id: string) => {
    if (done.includes(id)) return;
    const next = [...done, id];
    setDone(next);
    store.set(KEY, next);
  };
  const go = setLesson;
  // Changing discipline starts from the top; coming back to this view does not
  const seen = useRef(discipline);
  useEffect(() => { if (seen.current !== discipline) document.getElementById("main")?.scrollTo({ top: 0 }); seen.current = discipline; }, [discipline]);
  const finished = list.filter((l) => done.includes(l.id)).length;

  return (
    <div className="mx-auto grid max-w-[1560px] gap-x-8 gap-y-6 p-4 max-lg:pb-28 lg:grid-cols-[232px_minmax(0,1fr)] lg:p-6 xl:grid-cols-[232px_minmax(0,1fr)_minmax(0,1.15fr)]">
      <nav aria-label={t.learn.title} className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <h2 className="text-sm font-semibold">{t.learn.title}</h2>
        <div className="mt-2 flex gap-1" role="img" aria-label={t.learn.progress(finished, list.length)}>
          {list.map((l) => <span key={l.id} className={cx("h-1 flex-1 rounded-full", done.includes(l.id) ? "bg-teal" : "bg-elevated")} />)}
        </div>
        <p className="mt-1.5 text-xs text-secondary">{t.learn.progress(finished, list.length)}</p>
        <ol className="mt-4 space-y-4 max-lg:flex max-lg:gap-2 max-lg:space-y-0 max-lg:overflow-x-auto max-lg:pb-1">
          {([1, 2, 3] as Level[]).map((n) => (
            <li key={n} className="max-lg:contents">
              <h3 className={cx("mb-1 text-xs max-lg:hidden", "text-secondary")}>{t.nav.levels[n]}</h3>
              <ol className="space-y-0.5 max-lg:contents">
                {list.filter((l) => l.level === n).map((l) => (
                  <li key={l.id} className="max-lg:shrink-0">
                    <button type="button" aria-current={l === lesson && !practising ? "page" : undefined} onClick={() => go(l.id)}
                      className={cx("flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-sm leading-snug transition-colors max-lg:h-full max-lg:w-48 max-lg:border", l === lesson && !practising ? "bg-elevated text-primary" : "text-secondary hover:bg-panel hover:text-primary")}>
                      <span className="min-w-0 flex-1">{pick(l.title)}</span>
                      {done.includes(l.id) && <CircleCheck size={14} className="mt-0.5 shrink-0 text-teal" aria-label={t.learn.completed} />}
                    </button>
                  </li>
                ))}
              </ol>
            </li>
          ))}
          {discipline === "mri" && (
            <li className="max-lg:order-first max-lg:shrink-0">
              <h3 className="mb-1 text-xs text-secondary max-lg:hidden">{t.spaces.nav.practise}</h3>
              <button type="button" aria-current={practising ? "page" : undefined} onClick={() => go(PRACTICE)} className={cx("flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-sm leading-snug transition-colors max-lg:h-full max-lg:w-48 max-lg:border", practising ? "bg-elevated text-primary" : "text-secondary hover:bg-panel hover:text-primary")}>{t.spaces.student.challenge}</button>
            </li>
          )}
        </ol>
      </nav>

      {practising ? <div className="min-w-0 xl:col-span-2"><Challenge /></div> : <>
      <article className="min-w-0 max-w-[62ch]" key={lesson.id}>
        <p className="text-xs text-secondary">{t.learn.lesson(index + 1, list.length)} · {t.nav.levels[lesson.level]} · {t.learn.minutes(lesson.minutes)}</p>
        <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em]">{pick(lesson.title)}</h1>
        <p className="mt-3 text-base leading-relaxed text-primary">{pick(lesson.lead)}</p>
        <div className="mt-4 space-y-3.5 text-[0.9375rem] leading-[1.65] text-[#C3C9D2]">
          {pick(lesson.body).map((b, i) => <p key={i}><Rich text={b} /></p>)}
        </div>
        {lesson.equation && <Equation tex={lesson.equation} className="mt-4 border bg-panel text-sm" />}
        <div className="mt-6"><Question key={lesson.id} lesson={lesson} done={done.includes(lesson.id)} onDone={() => complete(lesson.id)} /></div>
        <div className="mt-4 flex justify-between gap-2 border-t pt-4 max-xl:hidden">
          <Button variant="ghost" disabled={index === 0} onClick={() => go(list[index - 1].id)}><ArrowLeft size={14} />{t.actions.back}</Button>
          <Button disabled={index === list.length - 1} onClick={() => go(list[index + 1].id)}>{t.actions.next}<ArrowRight size={14} /></Button>
        </div>
      </article>

      <aside className="min-w-0 self-start lg:col-start-2 xl:sticky xl:top-6 xl:col-start-3" aria-label={t.learn.experiment}>
        <div className="panel overflow-hidden">
          <header className="flex min-h-10 items-center gap-2 border-b px-4">
            <FlaskConical size={14} className="text-secondary" aria-hidden="true" />
            <h2 className="panel-title">{t.learn.experiment}</h2>
          </header>
          <Experiment key={lesson.id} id={lesson.experiment} p={p} set={(q) => setPatches((old) => ({ ...old, [lesson.id]: { ...old[lesson.id], ...q } }))} />
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <span className="text-2xs text-secondary">{t.experiments.live}</span>
            <Button onClick={() => loadScenario({ id: `lesson:${lesson.id}`, discipline: lesson.discipline, patch: p, method: lesson.scenario.method, viewMode: lesson.level === 1 ? "primary" : lesson.scenario.viewMode, level: lesson.level })}>
              {t.actions.openLab}<ArrowRight size={14} />
            </Button>
          </footer>
        </div>
        <div className="mt-4 flex justify-between gap-2 xl:hidden">
          <Button variant="ghost" disabled={index === 0} onClick={() => go(list[index - 1].id)}><ArrowLeft size={14} />{t.actions.back}</Button>
          <Button disabled={index === list.length - 1} onClick={() => go(list[index + 1].id)}>{t.actions.next}<ArrowRight size={14} /></Button>
        </div>
      </aside>
      </>}
    </div>
  );
}
