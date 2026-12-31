import { Lock, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { canExtra } from "../../data/plans";
import { useI18n } from "../../i18n";
import { useKept } from "../../services/kept";
import type { VisitSheet } from "../../services/chat/types";
import { useStore } from "../../store";
import { useAccount, type Person } from "../../store/account";
import { Visit } from "../chat/Visit";
import { Button, cx } from "../ui";

const ME = "me";

/** One sheet per person. Without the paid plan there is one, kept in memory only. */
export function VisitView() {
  const { t } = useI18n();
  const { account, people, setPeople, needExtra } = useAccount();
  const [open, setOpen] = useKept("visit.person", ME);
  const [name, setName] = useState<string | null>(null);
  const notify = useStore((s) => s.notify);
  const x = t.spaces.visit;
  const paid = canExtra(account) === "ok";
  const blank: VisitSheet = { reason: "", since: "", details: [], history: [], medicines: [], questions: [...t.chat.visit.defaultQuestions] };
  const list: Person[] = [people.find((p) => p.id === ME) ?? { id: ME, name: "", sheet: null }, ...people.filter((p) => p.id !== ME)];
  const person = list.find((p) => p.id === open) ?? list[0];
  const save = (p: Person) => setPeople([...people.filter((q) => q.id !== p.id), p]);
  const add = () => {
    const clean = name?.trim().slice(0, 40);
    if (!clean) return;
    const id = `p${Date.now().toString(36)}`;
    save({ id, name: clean, sheet: null });
    setOpen(id);
    setName(null);
  };
  const remove = (gone: Person) => {
    setPeople(people.filter((p) => p.id !== gone.id));
    setOpen(ME);
    notify(x.removed(gone.name), undefined, { label: t.spaces.undo, run: () => { setPeople([...useAccount.getState().people, gone]); setOpen(gone.id); } });
  };
  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="title-lg">{x.title}</h1>
      <p className="mt-1.5 text-base text-secondary">{x.body}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {list.map((p) => <button key={p.id} type="button" aria-pressed={p.id === person.id} onClick={() => setOpen(p.id)} className={cx("min-h-11 rounded-full border px-4 text-base", p.id === person.id ? "border-transparent bg-primary font-medium text-canvas" : "border-strong bg-panel hover:border-primary")}>{p.name || x.me}</button>)}
        {name === null
          ? <Button size="md" variant="ghost" onClick={() => { if (!needExtra()) setName(""); }}>{paid ? <Plus size={16} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}{x.add}</Button>
          : (
            <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex min-w-0 items-center gap-2">
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setName(null)} placeholder={x.name} aria-label={x.name} maxLength={40} className="h-11 w-52 min-w-0 rounded-lg border border-strong bg-input px-3 text-base placeholder:text-secondary" />
              <Button type="submit" size="md" variant="primary" disabled={!name.trim()}>{x.save}</Button>
            </form>
          )}
      </div>
      <div className="panel mt-4"><Visit key={person.id} sheet={person.sheet ?? blank} onChange={(sheet) => save({ ...person, sheet })} /></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-secondary">
        <p>{paid ? x.kept : x.memory}</p>
        {!paid && <button type="button" onClick={() => needExtra()} className="min-h-11 font-medium text-teal underline underline-offset-4">{x.unlock}</button>}
        {person.id !== ME && <Button variant="ghost" onClick={() => remove(person)}><Trash2 size={15} aria-hidden="true" />{x.remove}</Button>}
      </div>
    </div>
  );
}
