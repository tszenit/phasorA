import { ArrowRight, Check, Flame, FlaskConical, X } from "lucide-react";
import { useMemo } from "react";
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
import { Button, cx } from "../ui";

const KEY = "phasora.challenge";
interface Score { day: number; turn: number; right: number; total: number; streak: number }

const job = (params: MriParams) => ({ kind: "mri" as const, params, methods: ["cs" as const], fast: false });

/** An exam with one fault: the student names it and the simulator repairs it. */
export function Challenge() {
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
        <h1 id="challenge" className="title-lg text-balance">{x.challenge}</h1>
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
