import { Copy, Download } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../../i18n";
import type { VisitSheet } from "../../services/chat/types";
import { copyText, download } from "../../services/download";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { Button } from "../ui";

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

/** A page to take to the appointment. Edited by hand, so it works without any model. */
export function Visit({ sheet, onChange }: { sheet: VisitSheet; onChange?: (s: VisitSheet) => void }) {
  const { t, lang } = useI18n();
  const v = t.chat.visit;
  const notify = useStore((s) => s.notify);
  const needExtra = useAccount((s) => s.needExtra);
  const [draft, setDraft] = useState(() => ({ reason: sheet.reason, since: sheet.since, details: sheet.details.join("\n"), history: sheet.history.join("\n"), medicines: sheet.medicines.join("\n"), questions: sheet.questions.join("\n") }));
  type Key = keyof typeof draft;
  // Every change is kept at once, so leaving the screen in any way loses nothing
  const set = (key: Key, value: string) => {
    const d = { ...draft, [key]: value };
    setDraft(d);
    onChange?.({ reason: d.reason, since: d.since, details: lines(d.details), history: lines(d.history), medicines: lines(d.medicines), questions: lines(d.questions) });
  };
  const text = () => {
    const part = (title: string, body: string) => `${title}\n${lines(body).map((l) => `  - ${l}`).join("\n") || `  ${v.empty}`}\n`;
    const date = new Date().toLocaleDateString({ en: "en-GB", es: "es-CL", de: "de-DE" }[lang], { dateStyle: "long" });
    return [v.title, date, "", ...(["reason", "since", "details", "history", "medicines", "questions"] as Key[]).map((k) => part(v[k], draft[k])), v.note].join("\n");
  };
  const field = "w-full rounded-md border bg-input px-3 py-2 text-[0.9375rem] leading-relaxed text-primary placeholder:text-secondary focus:border-strong max-md:text-base";
  const area = (key: Key, rows: number, hint = true) => (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{v[key]}</span>{hint && <span className="text-xs text-secondary">{v.perLine}</span>}</span>
      <textarea rows={rows} value={draft[key]} onChange={(e) => set(key, e.target.value)} className={`${field} block resize-y`} />
    </label>
  );
  return (
    <div className="space-y-4 p-4 sm:p-5">
      {area("reason", 2, false)}
      {area("since", 2, false)}
      <div className="grid gap-4 sm:grid-cols-2">{area("details", 4)}{area("history", 4)}</div>
      {area("medicines", 2)}
      {area("questions", Math.max(4, lines(draft.questions).length))}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={async () => { if (needExtra()) return; const ok = await download("phasora-visit.txt", text(), "text/plain"); notify(ok ? t.toast.exported(ok) : t.toast.exportBlocked); }}><Download size={14} aria-hidden="true" />{v.download}</Button>
        <Button onClick={async () => (await copyText(text())) && notify(t.actions.copied)}><Copy size={14} aria-hidden="true" />{v.copy}</Button>
        <p className="text-xs text-secondary">{v.note}</p>
      </div>
    </div>
  );
}
