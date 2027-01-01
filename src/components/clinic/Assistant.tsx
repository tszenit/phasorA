import { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import type { Attachment } from "../../services/chat/types";
import { scrub } from "../../services/exam/scrub";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import { useChat } from "../../store/chat";
import { AttachButton, AttachList, useAttach } from "../exam/attach";
import { useAsk } from "../chat/useAsk";
import { Button } from "../ui";

const TASKS = ["order", "differential", "soap", "patient", "referral", "evidence"] as const;

/** The case is written once; each task sends it to the chat with one instruction. */
export function Assistant() {
  const { t } = useI18n();
  const x = t.clinic.assistant;
  const [text, setText] = useKept("assistant.case", "");
  const [files, setFiles] = useKept<Attachment[]>("assistant.files", []);
  const [empty, setEmpty] = useState(false);
  const { reading, add } = useAttach(files, setFiles);
  const { connection, connect } = useChat();
  const notify = useStore((s) => s.notify);
  const ask = useAsk();
  useEffect(() => { void connect(); }, [connect]);
  const local = connection.mode === "local";
  const run = (task: (typeof TASKS)[number]) => {
    if (!text.trim() && !files.length) return setEmpty(true);
    const clean = scrub(text.trim());
    ask([x.tasks[task][1], clean.text].filter(Boolean).join("\n\n"), () => { if (clean.removed) notify(x.scrubbed(clean.removed)); }, files);
  };
  return (
    <section aria-labelledby="assistant-title" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...e.dataTransfer.files]); }}>
      <h1 id="assistant-title" className="title-lg">{x.title}</h1>
      <p className="mt-1.5 max-w-[62ch] text-base text-secondary">{x.body}</p>
      <div className="mt-4 overflow-hidden rounded-xl border border-strong bg-panel focus-within:border-primary">
        <textarea value={text} onChange={(e) => { setText(e.target.value); setEmpty(false); }} rows={5} maxLength={18000} placeholder={x.placeholder} aria-label={x.label} className="block w-full resize-y bg-transparent p-4 text-base leading-relaxed placeholder:text-secondary focus:outline-none" />
        {files.length > 0 && <div className="space-y-2 px-4 pb-3"><AttachList files={files} onRemove={(id) => setFiles((old) => old.filter((f) => f.id !== id))} /><p className="text-sm text-secondary">{t.clinic.attach.notice}</p></div>}
        <div className="border-t p-2"><AttachButton label busy={reading} onFiles={(f) => void add(f)} /></div>
      </div>
      {empty && <p role="alert" className="mt-2 text-base">{x.empty}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={x.need}>
        {TASKS.map((k) => <Button key={k} size="md" disabled={local || reading} onClick={() => run(k)} className="h-12 min-w-0 text-base whitespace-normal">{x.tasks[k][0]}</Button>)}
      </div>
      {local && <p className="mt-3 max-w-[70ch] text-sm text-secondary">{x.noModel}</p>}
    </section>
  );
}
