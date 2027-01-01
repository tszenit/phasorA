import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../../i18n";
import { useStore } from "../../store";
import { isSecret, LONGEST, useMemory, type MemoryItem } from "../../store/memory";
import { Button, cx } from "../ui";

const field = "h-12 min-w-0 flex-1 rounded-xl border border-strong bg-input px-4 text-base placeholder:text-secondary focus:border-primary";
const icon = "grid size-10 shrink-0 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-md:size-11";

function Item({ item, onRemove }: { item: MemoryItem; onRemove: () => void }) {
  const { t } = useI18n();
  const m = t.chat.memory;
  const edit = useMemory((s) => s.edit);
  const [text, setText] = useState<string | null>(null);
  const bad = text !== null && isSecret(text);
  if (text !== null)
    return (
      <li className="border-b py-3">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (bad || !text.trim()) return; edit(item.id, text); setText(null); }}>
          <input autoFocus value={text} maxLength={LONGEST} onChange={(e) => setText(e.target.value)} aria-label={m.edit} aria-invalid={bad} className={cx(field, "basis-60")} />
          <Button type="submit" size="md" variant="primary" className="h-12" disabled={!text.trim() || bad}>{m.save}</Button><Button size="md" className="h-12" onClick={() => setText(null)}>{m.cancel}</Button>
        </form>
        {bad && <p role="alert" className="mt-2 text-[0.9375rem]">{m.secret}</p>}
      </li>
    );
  return (
    <li className="flex items-center gap-1 border-b py-2.5">
      <p className="min-w-0 flex-1 text-base leading-relaxed [overflow-wrap:anywhere]">{item.text}{item.health && <span className="block text-sm text-secondary">{m.health}. {m.healthHint}.</span>}</p>
      <button type="button" className={icon} aria-label={`${m.edit}: ${item.text}`} title={m.edit} onClick={() => setText(item.text)}><Pencil size={17} /></button>
      <button type="button" className={icon} aria-label={`${m.remove}: ${item.text}`} title={m.remove} onClick={onRemove}><Trash2 size={17} /></button>
    </li>
  );
}

/** Everything the app remembers about the person, in their hands. */
export function MemoryView() {
  const { t } = useI18n();
  const m = t.chat.memory;
  const { items, on, setOn, add, remove } = useMemory();
  const notify = useStore((s) => s.notify);
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const bad = isSecret(text);
  const drop = (ids: string[]) => { const undo = remove(ids); setAsking(false); notify(m.removed, undefined, { label: t.spaces.undo, run: undo }); };
  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="title-lg">{m.title}</h1>
      <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-secondary">{m.body}</p>
      <label className="mt-6 flex cursor-pointer items-start gap-4 rounded-xl bg-elevated p-4">
        <input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--accent-teal)]" />
        <span><span className="block text-base font-medium">{m.on}</span><span className="block text-[0.9375rem] text-secondary">{m.onHint}</span></span>
      </label>
      {on && (
        <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!bad && add(text)) setText(""); }}>
          <input value={text} maxLength={LONGEST} onChange={(e) => setText(e.target.value)} placeholder={m.placeholder} aria-label={m.add} aria-invalid={bad} className={field} />
          <Button type="submit" size="md" variant="primary" className="h-12" disabled={!text.trim() || bad}><Plus size={17} aria-hidden="true" />{m.add}</Button>
        </form>
      )}
      {bad && <p role="alert" className="mt-2 text-[0.9375rem]">{m.secret}</p>}
      {items.length ? <ul className={cx("mt-5 border-t", !on && "opacity-60")}>{items.map((i) => <Item key={i.id} item={i} onRemove={() => drop([i.id])} />)}</ul> : <p className="mt-6 text-base text-secondary">{m.empty}</p>}
      {items.length > 1 && (asking
        ? <div role="alert" className="mt-4 rounded-xl border border-amber bg-amber-dim p-4"><p className="text-base font-medium">{m.removeAllAsk}</p><div className="mt-3 flex gap-2"><Button size="md" variant="primary" onClick={() => drop(items.map((i) => i.id))}>{m.removeAll}</Button><Button size="md" onClick={() => setAsking(false)}>{m.cancel}</Button></div></div>
        : <Button size="md" variant="ghost" className="mt-3" onClick={() => setAsking(true)}><Trash2 size={16} aria-hidden="true" />{m.removeAll}</Button>)}
    </div>
  );
}
