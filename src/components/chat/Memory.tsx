import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../../i18n";
import { visible } from "../../services/chat/exact";
import type { Card } from "../../services/chat/types";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { useChat } from "../../store/chat";
import { useMemory } from "../../store/memory";
import { Button } from "../ui";

/** One thing worth remembering. Nothing is kept until the person says so. */
export function MemoryCard({ card, onChange }: { card: Extract<Card, { kind: "memory" }>; onChange?: (c: Card) => void }) {
  const { t } = useI18n();
  const m = t.chat.memory;
  const { items, add, remove } = useMemory();
  const kept = card.state === "saved" && items.some((i) => i.id === card.id);
  if (card.state === "secret" || card.state === "patient") return <p className="text-sm text-secondary">{t.chat.exact[card.state]}</p>;
  return (
    <section className="panel px-4 py-3.5" aria-label={m.title}>
      <p className="text-base">{card.text}</p>
      {card.state === "ask"
        ? <div className="mt-3 flex flex-wrap gap-2"><Button size="md" variant="primary" onClick={() => { const item = add(card.text); if (item) onChange?.({ ...card, state: "saved", id: item.id }); }}>{m.save}</Button><Button size="md" onClick={() => onChange?.({ ...card, state: "no" })}>{m.no}</Button></div>
        : <div className="mt-1.5 flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm text-secondary"><span role="status" className="flex items-center gap-1.5">{kept && <Check size={15} className="text-ok" aria-hidden="true" />}{kept ? m.saved : card.state === "saved" ? m.removed : m.notSaved}</span>{kept && <button type="button" onClick={() => remove([card.id!])} className="min-h-8 underline underline-offset-4 hover:text-primary max-md:min-h-11">{m.remove}</button>}</div>}
    </section>
  );
}

/** What is saved, as it is now and not as it was when the card was written. */
export function MemoriesCard() {
  const { t } = useI18n();
  const m = t.chat.memory;
  const { items, remove } = useMemory();
  const list = visible(items, useChat((s) => s.profile));
  const go = useAccount((s) => s.go);
  const notify = useStore((s) => s.notify);
  const [asking, setAsking] = useState(false);
  const drop = (ids: string[]) => { const undo = remove(ids); setAsking(false); notify(m.removed, undefined, { label: t.spaces.undo, run: undo }); };
  return (
    <section className="panel overflow-hidden" aria-label={m.title}>
      {list.length ? <ul>{list.map((i) => <li key={i.id} className="flex items-center gap-3 border-b py-1.5 pr-2 pl-4"><span className="min-w-0 flex-1 text-base [overflow-wrap:anywhere]">{i.text}</span><button type="button" aria-label={`${m.remove}: ${i.text}`} title={m.remove} onClick={() => drop([i.id])} className="grid size-10 shrink-0 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-md:size-11"><Trash2 size={16} /></button></li>)}</ul> : <p className="px-4 py-3.5 text-base text-secondary">{t.chat.exact.noMemories}</p>}
      <div className="flex flex-wrap items-center gap-2 p-3">
        {asking ? <><span className="text-sm">{m.removeAllAsk}</span><Button variant="primary" onClick={() => drop(list.map((i) => i.id))}>{m.removeAll}</Button><Button onClick={() => setAsking(false)}>{m.cancel}</Button></>
          : <><Button onClick={() => go("memory")}>{m.open}</Button>{list.length > 1 && <Button variant="ghost" onClick={() => setAsking(true)}>{m.removeAll}</Button>}</>}
      </div>
    </section>
  );
}
