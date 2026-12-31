import { ArrowRight, Check, CircleAlert, ExternalLink, Info, Sparkles, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import { copilot, localAnalysis, type CopilotContext, type Insight, type Intent } from "../../services/copilot";
import { useStore, type Headline } from "../../store";
import { Button, cx, Equation, Panel } from "../ui";

function Delta({ before, after }: { before: Headline[]; after: Headline[] | null }) {
  const { t, num } = useI18n();
  if (!after) return <p className="text-xs text-secondary">{t.copilot.measuring}</p>;
  const rows = before.flatMap((b) => {
    const a = after.find((q) => q.key === b.key);
    return a ? [{ b, a }] : [];
  });
  return (
    <table className="num w-full text-xs">
      <tbody>
        {rows.map(({ b, a }) => {
          const d = a.value - b.value;
          const flat = Math.abs(d) < 0.5 * 10 ** -b.digits;
          const good = b.better === "up" ? d > 0 : d < 0;
          return (
            <tr key={b.key}>
              <th scope="row" className="py-0.5 pr-2 text-left font-sans font-normal text-secondary">{t.metrics[b.key]}{a.unit && <span className="num text-2xs">, {a.unit}</span>}</th>
              <td className="py-0.5 text-right text-secondary">{num(b.value, b.digits)}</td>
              <td className="px-1.5 text-center text-secondary"><ArrowRight size={11} className="inline" aria-hidden="true" /></td>
              <td className="py-0.5 text-right">{num(a.value, a.digits)}</td>
              <td className={cx("w-14 py-0.5 text-right whitespace-nowrap", flat ? "text-secondary" : good ? "text-ok" : "text-[#F0A23B]")}>{d > 0 ? "+" : ""}{num(d, b.digits)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const TONE = {
  warn: { icon: CircleAlert, cls: "text-[#F0A23B]" },
  info: { icon: Info, cls: "text-secondary" },
  ok: { icon: Check, cls: "text-ok" },
} as const;

function Card({ insight, primary }: { insight: Insight; primary: boolean }) {
  const { t } = useI18n();
  const level = useStore((s) => s.level);
  const applyFix = useStore((s) => s.applyFix);
  const busy = useStore((s) => s.run[s.discipline].status === "running");
  const { icon: Icon, cls } = TONE[insight.severity];
  return (
    <article className={cx("space-y-2.5", !primary && "border-t pt-3")}>
      <h3 className="flex items-start gap-2 text-sm leading-snug font-semibold"><Icon size={15} className={cx("mt-0.5 shrink-0", cls)} aria-hidden="true" />{insight.title}</h3>
      <p className="text-sm leading-relaxed text-[#C3C9D2]">{insight.body}</p>
      {insight.equation && level > 1 && <Equation tex={insight.equation} className="text-xs" />}
      {insight.source && level > 1 && (
        <a href={insight.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-2xs text-secondary underline decoration-strong underline-offset-2 hover:text-primary">
          {insight.source.label}<ExternalLink size={10} aria-hidden="true" />
        </a>
      )}
      {insight.fix && (
        <div className="space-y-1.5">
          <p className="text-xs text-secondary">{insight.fix.label}</p>
          <Button className={cx("w-full", primary && "border-strong")} disabled={busy} onClick={() => insight.fix && applyFix(insight.id, insight.fix.patch, insight.fix.method)}>{t.copilot.apply}</Button>
        </div>
      )}
    </article>
  );
}

export function CopilotPanel({ className }: { className?: string }) {
  const { t, lang } = useI18n();
  const { discipline, level, params, results, method, applied, undoFix } = useStore();
  const [intent, setIntent] = useState<Intent>("diagnose");
  const [insights, setInsights] = useState<Insight[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const ready = results[discipline] !== null;

  useEffect(() => { setIntent("diagnose"); setOpen(false); }, [discipline]);
  useEffect(() => {
    if (!ready) return setInsights([]);
    const context: CopilotContext = { discipline, level, lang, intent, params, results, method };
    if (copilot.name === "local") return setInsights(localAnalysis(context));
    const abort = new AbortController();
    const wait = setTimeout(() => {
      copilot.analyze(context, abort.signal)
        .then((list) => { setInsights(list); setFailed(false); })
        .catch(() => { if (!abort.signal.aborted) { setInsights(localAnalysis(context)); setFailed(true); } });
    }, 600);
    return () => { clearTimeout(wait); abort.abort(); };
  }, [discipline, level, lang, intent, params, results, method, ready]);

  const [first, ...rest] = insights;
  return (
    <Panel title={t.panels.copilot} icon={<Sparkles size={14} />} className={className} bodyClassName="overflow-y-auto"
      actions={<span className="text-2xs text-secondary">{copilot.name === "local" || failed ? t.copilot.local : t.copilot.remote}</span>}>
      <div className="flex flex-wrap gap-1.5 border-b p-3" role="radiogroup" aria-label={t.panels.copilot}>
        {(["diagnose", "explain", "experiment"] as const).map((i) => (
          <button key={i} type="button" role="radio" aria-checked={intent === i} onClick={() => setIntent(i)}
            className={cx("rounded-md border px-2 py-1 text-left text-xs transition-colors max-lg:min-h-9", intent === i ? "border-strong bg-elevated text-primary" : "text-secondary hover:text-primary")}>
            {t.copilot.ask[i]}
          </button>
        ))}
      </div>
      <div className="space-y-3 p-3" aria-live="polite">
        {failed && <p className="text-xs text-[#F0A23B]">{t.copilot.remoteFailed}</p>}
        {applied && applied.discipline === discipline && (
          <div className="rounded-md bg-teal-dim p-2.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold">{t.copilot.applied}</span>
              <button type="button" onClick={undoFix} className="inline-flex items-center gap-1 text-xs text-secondary hover:text-primary max-lg:min-h-9"><Undo2 size={12} aria-hidden="true" />{t.copilot.undo}</button>
            </div>
            <Delta before={applied.before} after={applied.after} />
          </div>
        )}
        {first ? <Card insight={first} primary /> : <p className="text-sm text-secondary">{t.copilot.waiting}</p>}
        {rest.length > 0 && !open && <button type="button" className="text-xs text-secondary underline decoration-strong underline-offset-2 hover:text-primary max-lg:min-h-9" onClick={() => setOpen(true)}>{t.copilot.more(rest.length)}</button>}
        {open && rest.map((i) => <Card key={i.id} insight={i} primary={false} />)}
      </div>
    </Panel>
  );
}
