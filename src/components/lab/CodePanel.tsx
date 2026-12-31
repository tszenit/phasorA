import { Copy, Download, FileCode, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseConstants, writeConstants } from "../../engines/codegen";
import { useI18n } from "../../i18n";
import { copyText, download } from "../../services/download";
import { scriptsFor } from "../../services/scripts";
import { useStore } from "../../store";
import { cx } from "../ui";
import { Highlighted } from "../ui/highlight";

/** The script and the simulator share one parameter block: editing either side updates the other. */
export function CodePanel({ className }: { className?: string }) {
  const { t } = useI18n();
  const discipline = useStore((s) => s.discipline);
  const params = useStore((s) => s.params);
  const level = useStore((s) => s.level);
  const patch = useStore((s) => s.patch);
  const notify = useStore((s) => s.notify);
  const tab = useStore((s) => s.codeTab);
  const setTab = useStore((s) => s.setCodeTab);
  const [draft, setDraft] = useState<{ file: string; text: string } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLPreElement>(null);
  const typing = useRef(false);

  const scripts = useMemo(() => scriptsFor(discipline, params), [discipline, params]);
  const script = scripts[Math.min(tab, scripts.length - 1)];
  const values = params[discipline];
  const slot = `${discipline}/${script.label}`;

  // Slider changes flow into a locally edited script without discarding the edits
  useEffect(() => {
    if (typing.current) {
      typing.current = false;
      return;
    }
    setDraft((d) => (d && d.file === slot ? { ...d, text: writeConstants(d.text, script.constants, values) } : null));
  }, [values, slot]);

  const text = draft?.file === slot ? draft.text : script.text;
  const edited = text !== script.text;
  const editable = level > 1;
  const edit = (next: string) => {
    setDraft({ file: slot, text: next });
    const change = parseConstants(next, script.constants, values);
    if (Object.keys(change).length) {
      typing.current = true;
      patch(discipline, change as never);
    }
  };
  const icon = "grid size-7 shrink-0 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-lg:size-9";
  return (
    <section className={cx("panel flex min-h-0 min-w-0 flex-col overflow-hidden", className)} aria-label={t.panels.code}>
      <header className="flex min-h-10 shrink-0 items-stretch border-b">
        <div role="tablist" aria-label={t.panels.code} className="flex min-w-0 flex-1 overflow-x-auto">
          {scripts.map((s, i) => {
            const on = s === script;
            return (
              <button key={s.label} role="tab" type="button" aria-selected={on} title={s.file} onClick={() => setTab(i as 0 | 1)}
                className={cx("flex shrink-0 items-center gap-1.5 border-r px-3 text-xs font-medium", on ? "bg-elevated text-primary shadow-[inset_0_-1px_0_var(--text-primary)]" : "text-secondary hover:text-primary")}>
                <FileCode size={13} aria-hidden="true" />{s.label}
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center px-1.5">
          <button type="button" className={icon} title={t.actions.copy} aria-label={t.actions.copy} onClick={async () => (await copyText(text)) && notify(t.toast.codeCopied)}><Copy size={13} /></button>
          <button type="button" className={icon} title={t.actions.download} aria-label={t.actions.download} onClick={async () => { const saved = await download(script.file, text, "text/plain"); notify(saved ? t.toast.exported(saved) : t.toast.exportBlocked); }}><Download size={13} /></button>
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-input max-lg:h-[420px] max-lg:flex-none">
        <pre ref={layer} aria-hidden="true" className="num pointer-events-none absolute inset-0 m-0 overflow-hidden p-3 text-[11px] leading-[1.6] whitespace-pre text-[#C3C9D2]"><Highlighted text={`${text}\n`} language={script.language} /></pre>
        <textarea
          ref={area} value={text} readOnly={!editable} spellCheck={false} wrap="off" aria-label={`${t.code.editor}, ${script.file}`}
          onChange={(e) => edit(e.target.value)}
          onScroll={(e) => { if (layer.current) { layer.current.scrollTop = e.currentTarget.scrollTop; layer.current.scrollLeft = e.currentTarget.scrollLeft; } }}
          onKeyDown={(e) => {
            // Tab indents; Escape first releases it so the keyboard can leave the editor
            if (e.key === "Escape") e.currentTarget.blur();
            if (e.key === "Tab" && !e.shiftKey && editable) {
              e.preventDefault();
              const { selectionStart: a, selectionEnd: b } = e.currentTarget;
              edit(`${text.slice(0, a)}    ${text.slice(b)}`);
              requestAnimationFrame(() => area.current?.setSelectionRange(a + 4, a + 4));
            }
          }}
          className="num absolute inset-0 size-full resize-none overflow-auto bg-transparent p-3 text-[11px] leading-[1.6] whitespace-pre text-transparent focus:outline-none focus-visible:shadow-[inset_0_0_0_1px_var(--accent-teal)]"
        />
      </div>
      <footer className="flex min-h-8 shrink-0 items-center gap-2 border-t px-3 text-2xs text-secondary">
        <span className={cx("size-1.5 rounded-full", edited ? "bg-amber" : "bg-ok")} />
        <span className="truncate" title={editable ? t.code.hint : undefined}>{!editable ? t.code.readOnly : edited ? t.code.edited : t.code.synced}</span>
        {edited && <button type="button" onClick={() => setDraft(null)} className="ml-auto inline-flex items-center gap-1 text-primary hover:underline max-lg:min-h-9"><RotateCcw size={11} aria-hidden="true" />{t.actions.reset}</button>}
      </footer>
    </section>
  );
}
