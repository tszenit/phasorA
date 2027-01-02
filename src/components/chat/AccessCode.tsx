import { useState } from "react";
import { useI18n } from "../../i18n";
import { useChat } from "../../store/chat";
import { Button, cx } from "../ui";

/** The code of a private server. It sits above the message box, where a phone shows it without opening the menu. */
export function AccessCode() {
  const { t } = useI18n();
  const unlock = useChat((s) => s.unlock);
  const c = t.chat.connection;
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [remember, setRemember] = useState(false);
  const enter = async () => setWrong(!(await unlock(code, remember)));
  return (
    <form className="mb-3 rounded-xl border bg-panel p-4" onSubmit={(e) => { e.preventDefault(); void enter(); }}>
      <label className="block text-sm">{c.codeHint}
        <input type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }} aria-invalid={wrong} aria-label={c.code} placeholder={c.code} className={cx("mt-2 block h-11 w-full rounded-md border bg-input px-2.5 text-base text-primary placeholder:text-secondary", wrong && "border-amber")} />
      </label>
      {wrong && <p role="alert" className="mt-2 text-sm text-amber">{c.wrong}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm text-secondary"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 shrink-0 accent-[var(--accent-teal)]" />{c.remember}</label>
        <Button variant="primary" size="md" type="submit" disabled={!code.trim()}>{c.unlock}</Button>
      </div>
    </form>
  );
}
