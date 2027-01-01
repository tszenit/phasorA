import type { Attachment } from "../../services/chat/types";
import { keepFor } from "../../services/kept";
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
