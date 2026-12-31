import { MessageSquare, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import { attachText } from "../../services/exam/attach";
import { HEALTH_UNIT, healthText, readHealth, trends, type HealthDay, type HealthId } from "../../services/exam/health";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { useChat } from "../../store/chat";
import { demoHealth, useExams } from "../../store/exams";
import { Plot } from "../charts/Plot";
import { useAsk } from "../home/AskBar";
import { Button, cx, Segmented } from "../ui";

const DAY = 86_400_000;
const dayOf = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);

function weekMeans(days: HealthDay[], id: HealthId) {
  return days.filter((d) => d.v[id] !== undefined).map((d) => {
    const x = dayOf(d.date);
    const near = days.filter((q) => q.v[id] !== undefined && dayOf(q.date) > x - 7 && dayOf(q.date) <= x);
    return { x, y: near.reduce((s, q) => s + q.v[id]!, 0) / near.length };
  });
}

/** Data from a watch or phone: this week against what is usual for the same person. */
export function WatchPanel() {
  const { t, lang, num } = useI18n();
  const x = t.clinic.watch;
  const { health, healthKept, setHealth, keepHealth } = useExams();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useKept<HealthId | null>("watch.metric", null);
  const [span, setSpan] = useKept("watch.span", 90);
  const notify = useStore((s) => s.notify);
  const profile = useChat((s) => s.profile);
  const { needExtra, setPeople } = useAccount();
  const ask = useAsk();
  const list = useMemo(() => (health ? trends(health.days) : []), [health]);
  const value = (id: HealthId, v: number) => `${num(v, HEALTH_UNIT[id].digits)}${HEALTH_UNIT[id].unit ? ` ${HEALTH_UNIT[id].unit}` : ""}`;
  const open = async (f?: File) => {
    if (!f) return;
    setFailed(false);
    setReading(0);
    try { setHealth(await readHealth(f, (b) => setReading(b))); } catch { setFailed(true); }
    setReading(null);
  };
  const buttons = (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept=".zip,.xml,.csv,application/zip,text/csv,text/xml" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      <Button size="md" variant={health ? "default" : "primary"} disabled={reading !== null} onClick={() => input.current?.click()}><Upload size={16} aria-hidden="true" />{reading === null ? x.import : x.reading(num(reading / 1e6, 0))}</Button>
      {!health && <Button size="md" onClick={() => setHealth(demoHealth())}>{x.sample}</Button>}
    </div>
  );
  if (!health) {
    return (
      <div className="space-y-6">
        <p className="max-w-[62ch] text-base leading-relaxed text-secondary">{x.body}</p>
        {buttons}
        {failed && <p role="alert" className="text-base">{x.failed}</p>}
        <section className="max-w-[62ch]"><h2 className="title-md">{x.how}</h2><ul className="mt-2 list-disc space-y-1.5 pl-5 text-base leading-relaxed">{x.steps.map((s) => <li key={s}>{s}</li>)}</ul></section>
        <p className="max-w-[62ch] border-t pt-4 text-sm leading-relaxed text-secondary">{x.direct}</p>
      </div>
    );
  }
  const metric = list.find((m) => m.id === shown) ?? list[0];
  const days = metric ? health.days.filter((d) => dayOf(d.date) > dayOf(health.days.at(-1)!.date) - span) : [];
  const points = metric ? days.filter((d) => d.v[metric.id] !== undefined).map((d) => ({ x: dayOf(d.date), y: d.v[metric.id]! })) : [];
  const lo = Math.min(...points.map((p) => p.y)), hi = Math.max(...points.map((p) => p.y)), pad = Math.max((hi - lo) * 0.12, 0.5);
  const date = (d: number) => new Date(d * DAY).toLocaleDateString(lang, { day: "numeric", month: "short", timeZone: "UTC" });
  const line = x.line(list.map((m) => x.item(x.names[m.id], value(m.id, m.last), m.usual === null ? null : value(m.id, m.usual))).join(", "));
  const toVisit = () => {
    const people = useAccount.getState().people;
    const me = people.find((p) => p.id === "me") ?? { id: "me", name: "", sheet: null };
    const sheet = me.sheet ?? { reason: "", since: "", details: [], history: [], medicines: [], questions: [...t.chat.visit.defaultQuestions] };
    const head = x.line("").trim();
    setPeople([...people.filter((p) => p.id !== "me"), { ...me, sheet: { ...sheet, details: [...sheet.details.filter((d) => !d.startsWith(head)), line] } }]);
    notify(x.added, undefined, { label: t.spaces.nav.visit, run: () => useAccount.getState().go("visit") });
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base text-secondary">{x.until(health.days.length, date(dayOf(health.days.at(-1)!.date)))}{health.source === "sample" && <strong className="ml-2 font-medium text-primary">{x.simulated}</strong>}</p>
        {buttons}
      </div>
      {failed && <p role="alert" className="text-base">{x.failed}</p>}
      <div className="panel grid overflow-hidden lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
        <ul className="border-b lg:border-r lg:border-b-0">
          {list.map((m) => (
            <li key={m.id} className="border-b last:border-b-0">
              <button type="button" aria-pressed={m.id === metric?.id} onClick={() => setShown(m.id)} className={cx("grid w-full grid-cols-[1fr_auto] items-center gap-x-3 px-4 py-3 text-left hover:bg-elevated", m.id === metric?.id && "bg-elevated")}>
                <span className="text-base font-medium">{x.names[m.id]}</span><span className="num text-right text-base font-medium">{value(m.id, m.last)}</span>
                <span className={cx("text-sm", m.change === "up" || m.change === "down" ? "font-medium" : "text-secondary")}>{m.change === "up" ? "↑ " : m.change === "down" ? "↓ " : ""}{x.change[m.change]}</span>
                <span className="num text-right text-sm text-secondary">{m.usual === null ? "" : `${x.usual} ${value(m.id, m.usual)}`}</span>
              </button>
            </li>
          ))}
        </ul>
        {metric && (
          <div className="flex min-w-0 flex-col p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="title-md">{x.names[metric.id]}</h2><Segmented dense label={x.range} value={span} onChange={setSpan} options={[30, 90, 365].map((v, i) => ({ value: v, label: x.ranges[i] }))} /></div>
            <div className="mt-3 h-[290px]">
              {points.length > 1 && <Plot className="h-full" key={`${metric.id}/${span}`} x={[points[0].x - 0.5, points.at(-1)!.x + 0.5]} y={[Math.max(0, lo - pad), hi + pad]} xLabel="" yLabel={HEALTH_UNIT[metric.id].unit} xFormat={date} alt={`${x.names[metric.id]}: ${x.week} ${value(metric.id, metric.last)}${metric.usual === null ? "" : `, ${x.usual} ${value(metric.id, metric.usual)}`}`}
                series={[{ label: x.daily, points, color: "var(--text-secondary)", dots: points.length < 100, width: 1, digits: HEALTH_UNIT[metric.id].digits }, { label: x.mean, points: weekMeans(days, metric.id), color: "var(--accent-teal)", width: 2.5, digits: 1 }]} />}
            </div>
          </div>
        )}
      </div>
      <p className="max-w-[70ch] text-base leading-relaxed">{x.note}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" variant="primary" onClick={() => ask(x.question, undefined, [attachText(t.clinic.exams.tabs.watch, healthText(health))])}><MessageSquare size={16} aria-hidden="true" />{x.ask}</Button>
        {profile === "patient" && <Button size="md" onClick={toVisit}>{x.visit}</Button>}
        {!healthKept && health.source !== "sample" && <Button size="md" onClick={() => { if (profile !== "patient" || !needExtra()) keepHealth(true); }}>{x.save}</Button>}
        <Button size="md" variant="ghost" onClick={() => { const old = health, kept = healthKept; setHealth(null); notify(x.erased, undefined, { label: t.spaces.undo, run: () => { setHealth(old); if (kept) keepHealth(true); } }); }}><Trash2 size={16} aria-hidden="true" />{x.erase}</Button>
      </div>
      <p className="text-sm text-secondary">{healthKept ? x.saved : x.unsaved}</p>
      <p className="max-w-[70ch] border-t pt-4 text-sm leading-relaxed text-secondary">{x.direct}</p>
    </div>
  );
}
