import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../../i18n";
import { useAccount } from "../../store/account";
import { useStore } from "../../store";
import { useChat } from "../../store/chat";

export function useAsk(): (text: string) => void {
  const go = useAccount((s) => s.go);
  return (text) => {
    go("chat");
    // Without a plan for this space, `go` opened the step that unlocks it instead
    if (useStore.getState().view !== "chat" || useAccount.getState().flow || !text.trim()) return;
    const chat = useChat.getState();
    chat.open(null);
    void chat.connect().then(() => chat.send(text));
  };
}

/** The way from an activity into the chat. */
export function AskBar({ placeholder }: { placeholder: string }) {
  const { t } = useI18n();
  const ask = useAsk();
  const [text, setText] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex items-center gap-2 rounded-xl border border-strong bg-panel p-1.5 pl-4 transition-colors focus-within:border-primary">
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={t.spaces.ask.label} maxLength={4000} className="h-11 min-w-0 flex-1 bg-transparent text-base placeholder:text-secondary focus:outline-none" />
      <button type="submit" aria-label={t.spaces.ask.send} title={t.spaces.ask.send} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-canvas hover:bg-primary/88"><ArrowUp size={18} aria-hidden="true" /></button>
    </form>
  );
}
