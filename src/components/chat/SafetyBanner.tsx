import { ExternalLink, Phone, TriangleAlert } from "lucide-react";
import { COUNTRIES } from "../../data/redFlags";
import { useI18n } from "../../i18n";
import { flagById } from "../../services/chat/safety";
import { useChat } from "../../store/chat";
import { cx } from "../ui";

const dial = (n: string) => `tel:${n.replace(/[^\d*+]/g, "")}`;

function Number({ label, number, strong }: { label: string; number: string; strong?: boolean }) {
  return (
    <a href={dial(number)} className={cx("flex min-h-12 items-center gap-3 rounded-md border px-3 py-2 transition-colors", strong ? "border-transparent bg-primary text-canvas hover:bg-primary/88" : "border-strong bg-elevated hover:border-primary")}>
      <Phone size={16} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0"><span className="num block text-base leading-tight font-medium">{number}</span><span className={cx("block text-xs", strong ? "text-canvas/80" : "text-secondary")}>{label}</span></span>
    </a>
  );
}

/** Ambulance and support lines of the person's country. */
export function EmergencyNumbers({ crisis = false }: { crisis?: boolean }) {
  const { t, pick } = useI18n();
  const s = t.chat.safety;
  const country = COUNTRIES.find((c) => c.id === useChat((x) => x.country));
  const setCountry = useChat((x) => x.setCountry);
  return (
    <>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {crisis && country?.crisis.map((l) => <Number key={l.number} number={l.number} label={pick(l.label)} strong />)}
        {country?.ambulance.split(" / ").map((n) => <Number key={n} number={n} label={s.ambulance} strong={!crisis} />)}
        {!country && <p className="self-center text-[0.9375rem] font-medium">{s.otherAmbulance}</p>}
        {crisis && !country && (
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer noopener" className="flex min-h-12 items-center gap-3 rounded-md bg-primary px-3 py-2 text-sm font-medium text-canvas hover:bg-primary/88"><ExternalLink size={16} aria-hidden="true" />{s.find}</a>
        )}
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs text-secondary">
        {s.country}
        <select value={country?.id ?? ""} onChange={(e) => setCountry(e.target.value)} className="h-8 rounded-md border bg-input px-2 text-xs text-primary max-md:h-10 max-md:text-base">
          {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{pick(c.name)}</option>)}
          <option value="">{s.other}</option>
        </select>
      </label>
    </>
  );
}

/** Shown by fixed rules, before and independently of any model. */
export function SafetyBanner({ flags }: { flags: string[] }) {
  const { t, pick } = useI18n();
  const s = t.chat.safety;
  const list = flags.flatMap((id) => flagById(id) ?? []);
  if (!list.length) return null;
  const urgency = list[0].urgency;
  const metal = list.every((f) => f.id === "mri-metal");
  const copy = metal ? s.metal : s[urgency];
  const calls = urgency !== "today";
  const crisis = list.some((f) => f.urgency === "crisis");
  return (
    <section role="alert" className="rounded-lg border border-amber bg-panel p-4 sm:p-5">
      <h3 className="flex items-start gap-2.5 text-lg leading-snug font-semibold"><TriangleAlert size={20} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />{copy.title}</h3>
      <p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed">{copy.body}</p>
      {list.map((f) => f.doNow && (
        <div key={f.id} className="mt-3 max-w-[60ch] border-t pt-3 text-[0.9375rem] leading-relaxed">
          <p><strong className="font-semibold">{s.meanwhile}</strong> {pick(f.doNow.text)}</p>
          <a href={f.doNow.source.url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm text-secondary underline underline-offset-4">{f.doNow.source.label}<ExternalLink size={12} aria-hidden="true" /></a>
        </div>
      ))}
      {calls && <EmergencyNumbers crisis={crisis} />}
      <p className="mt-3 border-t pt-3 text-xs text-secondary">{s.detected}: {list.map((f) => pick(f.label)).join(" · ")}</p>
    </section>
  );
}

/** Stays in view while the conversation goes on. */
export function SafetyBar({ flags }: { flags: string[] }) {
  const { t } = useI18n();
  const country = COUNTRIES.find((c) => c.id === useChat((x) => x.country));
  const urgent = flags.flatMap((id) => flagById(id) ?? []).filter((f) => f.urgency !== "today");
  if (!urgent.length || !country) return null;
  const numbers = [...(urgent.some((f) => f.urgency === "crisis") ? country.crisis.map((c) => c.number) : []), ...country.ambulance.split(" / ")];
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-amber bg-amber-dim px-4 py-2 text-sm">
      <span className="flex items-center gap-2"><Phone size={14} aria-hidden="true" />{t.chat.safety.call}</span>
      {numbers.map((n) => <a key={n} href={dial(n)} className="num font-medium underline underline-offset-4">{n}</a>)}
    </div>
  );
}
