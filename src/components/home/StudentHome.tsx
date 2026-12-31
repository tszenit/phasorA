import { ArrowRight, Check, Flame, FlaskConical, X } from "lucide-react";
import { useMemo, useState } from "react";
import { LESSONS } from "../../data/lessons";
import type { Diagnosis } from "../../engines/mri/bench";
import type { MriParams } from "../../engines/mri/types";
import { useI18n } from "../../i18n";
import { challenge, dayNumber } from "../../services/challenge";
import { DEMO, store } from "../../services/demo";
import { useKept } from "../../services/kept";
import { useSweep } from "../../services/sandbox";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { displayMax, ImageCanvas } from "../lab/ImageCanvas";
import { readDone } from "../learn/LearnView";
import { Button, cx } from "../ui";
import { AskBar } from "./AskBar";

const KEY = "phasora.challenge";
interface Score { day: number; turn: number; right: number; total: number; streak: number }

const job = (params: MriParams) => ({ kind: "mri" as const, params, methods: ["cs" as const], fast: false });

function Challenge() {
  const { t } = useI18n();
  const x = t.spaces.student;
  const loadScenario = useStore((s) => s.loadScenario);
  const go = useAccount((s) => s.go);
  const today = DEMO ? 20820 : dayNumber();
  // The question stays on screen on the way back from the Lab, answered or not
  const [score, setScore] = useKept<Score>("challenge.score", () => {
    const s = store.get<Partial<Score>>(KEY, {});
    const n = (v: unknown) => (Number.isFinite(v) ? Number(v) : 0);
    return { day: today, turn: s.day === today ? n(s.turn) : 0, right: n(s.right), total: n(s.total), streak: n(s.streak) };
  });
  const [choice, setChoice] = useKept<Diagnosis | null>("challenge.choice", null);
  const { item, options } = useMemo(() => challenge(score.day, score.turn), [score.day, score.turn]);
  const answered = choice !== null;
  const right = choice === item.diagnosis;
  const jobs = useMemo(() => [job(item.params), ...(item.diagnosis === "none" ? [] : [job(item.repaired)])], [item]);
  const { parts } = useSweep(jobs);
  const now = parts[0]?.images[0] ? parts[0] : undefined;
  const after = parts[1]?.images[0] ? parts[1] : undefined;
  const show = (p: typeof now, params: MriParams, label: string) => (
    <figure className="relative aspect-square overflow-hidden rounded-xl bg-black">
      {p?.images[0] && p.acquisition ? <ImageCanvas data={p.images[0].image} max={displayMax(p.acquisition.reference, params)} alt={`${t.bench.families[item.family]}, ${label}`} className="size-full" /> : <p className="grid size-full place-items-center text-sm text-secondary">{x.loading}</p>}
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-8 text-sm font-medium text-white">{label}</figcaption>
    </figure>
  );
  const answer = (d: Diagnosis) => {
    if (answered) return;
    setChoice(d);
    const ok = d === item.diagnosis;
    const next = { ...score, right: score.right + (ok ? 1 : 0), total: score.total + 1, streak: ok ? score.streak + 1 : 0 };
    setScore(next);
    store.set(KEY, { ...next, turn: next.turn + 1 });
  };
  const next = () => { setChoice(null); setScore((s) => (s.day === today ? { ...s, turn: s.turn + 1 } : { ...s, day: today, turn: 0 })); };
  return (
    <section aria-labelledby="challenge" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] lg:gap-10">
      <div className={cx("grid gap-2", answered && after && "sm:grid-cols-2")}>
        <div className={cx(!answered && "mx-auto w-full max-w-[560px]", "lg:max-w-none")}>{show(now, item.params, answered ? x.asked : t.bench.families[item.family])}</div>
        {answered && after && <div className="step-in">{show(after, item.repaired, x.repaired)}</div>}
      </div>
      <div>
        <h2 id="challenge" className="title-xl text-balance">{x.challenge}</h2>
        <p className="mt-3 text-base text-secondary">{x.body}</p>
        <div role="group" aria-label={x.question} className="mt-5 grid gap-2">
          {options.map((d) => {
            const good = answered && d === item.diagnosis;
            const bad = answered && d === choice && !right;
            return (
              <button key={d} type="button" aria-disabled={answered} aria-pressed={choice === d} onClick={() => answer(d)} className={cx("flex min-h-13 items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-base font-medium transition-colors", good ? "border-ok/70 bg-ok/12" : bad ? "border-amber bg-amber-dim" : answered ? "text-secondary" : "bg-panel hover:border-teal hover:bg-teal-dim")}>
                {t.bench.faults[d]}{good && <Check size={18} className="text-ok" aria-hidden="true" />}{bad && <X size={18} className="text-warn" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div role="status" className="mt-4">
          {answered && (
            <div className="step-in">
              <p className="text-lg font-semibold">{right ? x.right : x.wrong(t.bench.faults[item.diagnosis])}</p>
              <p className="mt-1 text-base leading-relaxed text-secondary">{x.why[item.diagnosis]}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="md" variant="primary" onClick={next}>{x.next}<ArrowRight size={16} aria-hidden="true" /></Button>
                <Button size="md" onClick={() => go("lab", () => loadScenario({ id: item.id, discipline: "mri", patch: item.params, method: "cs" }))}><FlaskConical size={16} aria-hidden="true" />{x.lab}</Button>
              </div>
            </div>
          )}
        </div>
        {score.total > 0 && <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary"><span>{x.score(score.right, score.total)}</span>{score.streak > 1 && <span className="flex items-center gap-1.5 font-medium text-teal"><Flame size={15} aria-hidden="true" />{x.streak(score.streak)}</span>}</p>}
      </div>
    </section>
  );
}

export default function StudentHome() {
  const { t, pick } = useI18n();
  const x = t.spaces.student;
  const go = useAccount((s) => s.go);
  const openItem = useStore((s) => s.openItem);
  const setDiscipline = useStore((s) => s.setDiscipline);
  const [done] = useState(() => (DEMO ? ["k-space", "speed", "rhythm"] : readDone()));
  const open = (id: string) => {
    const lesson = LESSONS.find((l) => l.id === id);
    if (lesson) go("learn", () => { setDiscipline(lesson.discipline); openItem("learn", id); });
  };
  return (
    <div className="mx-auto max-w-[1280px] space-y-12 px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="sr-only">{t.spaces.nav.home}</h1>
      <Challenge />
      <section aria-labelledby="path">
        <h2 id="path" className="title-lg">{x.path}</h2>
        <p className="mt-1.5 text-base text-secondary">{x.pathBody}</p>
        <div className="mt-5 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {(["mri", "neuro", "bio"] as const).map((d) => {
            const list = LESSONS.filter((l) => l.discipline === d);
            const next = list.find((l) => !done.includes(l.id));
            return (
              <div key={d}>
                <h3 className="font-semibold">{t.nav[d]}</h3>
                <ol className="relative mt-2">
                  {list.map((l, i) => {
                    const ok = done.includes(l.id);
                    return (
                      <li key={l.id} className="relative">
                        {i < list.length - 1 && <span aria-hidden="true" className={cx("absolute top-9 bottom-[-12px] left-[13px] w-0.5", ok ? "bg-teal" : "bg-hairline")} />}
                        <button type="button" onClick={() => open(l.id)} className="group flex min-h-14 w-full items-center gap-3 rounded-lg py-1.5 pr-2 text-left hover:bg-elevated">
                          <span className={cx("z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold", ok ? "border-teal bg-teal text-canvas" : l === next ? "border-teal bg-canvas text-teal" : "border-strong bg-canvas text-secondary")}>{ok ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
                          <span className="min-w-0"><span className={cx("block text-[0.9375rem] leading-snug", l === next && "font-semibold")}>{pick(l.title)}</span><span className="text-xs text-secondary">{ok ? x.done : t.learn.minutes(l.minutes)}</span></span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </section>
      <AskBar placeholder={x.ask} />
    </div>
  );
}
