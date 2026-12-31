import { ArrowUp } from "lucide-react";
import { useI18n } from "../../i18n";
import type { Attachment } from "../../services/chat/types";
import { keepFor, useKept } from "../../services/kept";
import { useAccount } from "../../store/account";
import { useChat } from "../../store/chat";

/** Opens the chat with a question. Without a plan for this space it waits until the person has one. */
export function useAsk(): (text: string, sent?: () => void, files?: Attachment[]) => void {
  const go = useAccount((s) => s.go);
  return (text, sent, files = []) => go("chat", () => {
    if (!text.trim()) return;
    sent?.();
    const chat = useChat.getState();
    // One answer at a time: the new question waits in the box while another is being written
    chat.open(null);
    if (chat.busy) { keepFor(`attach/${chat.profile}`, files); return keepFor(`draft/${chat.profile}`, text); }
    void chat.connect().then(() => chat.send(text, files));
  });
}

/** The way from an activity into the chat. */
export function AskBar({ placeholder }: { placeholder: string }) {
  const { t } = useI18n();
  const ask = useAsk();
  const profile = useChat((s) => s.profile);
  const [text, setText] = useKept(`ask/${profile}`, "");
  return (
    <form onSubmit={(e) => { e.preventDefault(); ask(text, () => setText("")); }} className="flex items-center gap-2 rounded-xl border border-strong bg-panel p-1.5 pl-4 transition-colors focus-within:border-primary">
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={t.spaces.ask.label} maxLength={4000} className="h-11 min-w-0 flex-1 bg-transparent text-base placeholder:text-secondary focus:outline-none" />
      <button type="submit" aria-label={t.spaces.ask.send} title={t.spaces.ask.send} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-canvas hover:bg-primary/88"><ArrowUp size={18} aria-hidden="true" /></button>
    </form>
  );
}
