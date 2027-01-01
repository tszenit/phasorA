import { ArrowDown, ArrowUp, Copy, FileText, Globe, PanelLeft, Plus, RotateCw, Square, Trash2, X } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PROFILE_RULES } from "../../data/profiles";
import { BRAND } from "../../data/brand";
import { useI18n } from "../../i18n";
import { textOf, type Attachment, type Block, type Conversation, type Message } from "../../services/chat/types";
import { copyText } from "../../services/download";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { isSaved, isSensitive, useChat } from "../../store/chat";
import { AttachButton, AttachList, useAttach } from "../exam/attach";
import { useLayer } from "../layout/Header";
import { Button, cx, Mark, useReducedMotion } from "../ui";
import { CardView } from "./Cards";
import { SafetyBanner, SafetyBar } from "./SafetyBanner";

const Markdown = lazy(() => import("./Markdown"));

function ConnectionNote() {
  const { t } = useI18n();
  const { connection, unlock } = useChat();
  const c = t.chat.connection;
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  if (connection.mode === "server" && connection.needsCode)
    return (
      <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); setWrong(!(await unlock(code))); }}>
        <label className="block text-xs text-secondary">{c.codeHint}
          <input type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }} aria-invalid={wrong} aria-label={c.code} placeholder={c.code} className={cx("mt-1.5 block h-9 w-full rounded-md border bg-input px-2.5 text-sm text-primary placeholder:text-secondary max-md:h-10 max-md:text-base", wrong && "border-amber")} />
        </label>
        <Button className="w-full" onClick={async () => setWrong(!(await unlock(code)))}>{c.unlock}</Button>
      </form>
    );
  if (connection.mode === "checking") return <p className="text-xs text-secondary">{c.checking}</p>;
  return (
    <div>
      <p className="flex items-center gap-2 text-sm"><span className={cx("size-1.5 rounded-full", connection.mode === "local" ? "bg-secondary" : "bg-ok")} aria-hidden="true" />{c[connection.mode]}</p>
      <p className="mt-1 text-xs text-secondary">{c[`${connection.mode}Hint`]}</p>
    </div>
  );
}

function Sidebar({ close }: { close: () => void }) {
  const { t, lang } = useI18n();
  const { conversations: all, profile, active, open, remove, clear, kept } = useChat();
  // Each space keeps its own list: a patient question never shows up among clinical work
  const conversations = all.filter((x) => x.profile === profile);
  const [ask, setAsk] = useState(false);
  const notify = useStore((s) => s.notify);
  const c = t.chat;
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 p-3">
        <Button className="flex-1" onClick={() => { open(null); close(); }}><Plus size={14} aria-hidden="true" />{c.newChat}</Button>
        <Button variant="ghost" className="w-10 px-0 lg:hidden" aria-label={c.closeList} onClick={close}><X size={16} /></Button>
      </div>
      <nav aria-label={c.conversations} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {!conversations.length && <p className="px-2 py-3 text-sm text-secondary">{c.empty}</p>}
        <ul className="space-y-px">
          {conversations.map((x) => (
            <li key={x.id} className={cx("group flex items-center rounded-md", x.id === active ? "bg-elevated" : "hover:bg-panel")}>
              <button type="button" aria-current={x.id === active ? "true" : undefined} onClick={() => { open(x.id); close(); }} className="min-w-0 flex-1 px-2.5 py-2 text-left">
                <span className={cx("block truncate text-sm", x.id !== active && "text-secondary group-hover:text-primary")}>{x.title}</span>
                <span className="block truncate text-2xs text-secondary">{isSaved(x, kept) ? new Date(x.updated).toLocaleDateString(lang) : c.privacy.unsaved.split(".")[0]}</span>
              </button>
              <button type="button" aria-label={`${c.remove}: ${x.title}`} onClick={() => { const undo = remove(x.id); notify(c.removed, x.title, { label: t.spaces.undo, run: undo }); }} className="mr-1 grid size-8 shrink-0 place-items-center rounded-md text-secondary opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-primary max-lg:size-10 max-lg:opacity-100"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
        {conversations.length > 1 && (ask ? (
          <div className="mt-3 space-y-2 px-2.5"><p className="text-xs">{c.removeAllAsk}</p><div className="flex gap-2"><Button onClick={() => { clear(); setAsk(false); }}>{c.removeAll}</Button><Button variant="ghost" onClick={() => setAsk(false)}>{c.cancel}</Button></div></div>
        ) : <button type="button" onClick={() => setAsk(true)} className="mt-2 min-h-8 px-2.5 text-xs text-secondary hover:text-primary">{c.removeAll}</button>)}
      </nav>
      <div className="border-t p-4"><ConnectionNote /></div>
    </div>
  );
}

function Step({ block, onCard }: { block: Extract<Block, { type: "tool" }>; onCard: (b: Extract<Block, { type: "tool" }>["card"]) => void }) {
  const { t } = useI18n();
  const names = t.chat.tools[block.name] ?? [block.name, block.name];
  // What the model got wrong while filling a clinical form is for the model, which corrects it or asks
  const quiet = ["review_exam", "build_differential", "draft_note", "calculate"].includes(block.name);
  if (block.status === "running") return <p role="status" className="flex items-center gap-2 text-sm text-secondary"><span className="chat-pulse size-1.5 rounded-full bg-teal" aria-hidden="true" />{names[0]}…</p>;
  if (block.status === "error") return quiet ? null : <p className="text-sm text-secondary">{names[1]}: {t.chat.toolFailed}{block.error && <span className="num mt-0.5 block text-xs break-words">{block.error}</span>}</p>;
  return block.card ? <CardView card={block.card} onChange={onCard} /> : null;
}

function Answer({ m, live, last, large }: { m: Message; live: boolean; last: boolean; large: boolean }) {
  const { t } = useI18n();
  const { retry, editVisit, busy } = useChat();
  const notify = useStore((s) => s.notify);
  const c = t.chat;
  const tail = m.blocks.at(-1);
  const waiting = live && (!tail || (tail.type === "tool" && tail.status !== "running"));
  return (
    <article aria-label={BRAND.name} aria-busy={live} className="space-y-4">
      {m.blocks.map((b, i) => b.type === "text"
        ? <div key={i} className={large ? "text-[1.0625rem] leading-[1.65]" : "text-[0.9375rem] leading-[1.65]"}><Suspense fallback={<p className="whitespace-pre-wrap">{b.text}</p>}><Markdown text={b.text} /></Suspense></div>
        : <Step key={b.id} block={b} onCard={(card) => card && editVisit(m.id, i, card)} />)}
      {waiting && <p role="status" className="flex items-center gap-2 text-sm text-secondary"><span className="chat-pulse size-1.5 rounded-full bg-teal" aria-hidden="true" />{c.thinking}…</p>}
      {m.error && <p role="alert" className="rounded-md border border-strong px-3 py-2 text-sm">{c.errors[m.error]}</p>}
      {m.truncated && <p className="text-sm text-secondary">{c.truncated}</p>}
      {!!m.unchecked?.length && (
        <div className="rounded-md border border-amber px-3 py-2.5 text-sm">
          <p className="font-medium">{c.unchecked}</p><p className="mt-0.5 text-xs text-secondary">{c.uncheckedHint}</p>
          <ul className="num mt-1.5 space-y-0.5 text-xs break-all">{m.unchecked.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      )}
      {!!m.sources?.length && (
        <div className="text-sm"><p className="font-medium">{c.sources}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 marker:text-secondary">{m.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer noopener nofollow" className="underline decoration-strong underline-offset-4 hover:decoration-primary">{s.title || s.url}</a></li>)}</ol>
        </div>
      )}
      {!live && (
        <div className="flex min-h-8 flex-wrap items-center gap-1 text-xs text-secondary">
          {textOf(m) && <button type="button" onClick={async () => (await copyText(textOf(m))) && notify(t.actions.copied)} aria-label={c.copy} title={c.copy} className="grid size-8 place-items-center rounded-md hover:bg-elevated hover:text-primary max-md:size-10"><Copy size={14} /></button>}
          {last && !busy && m.source !== "local" && <button type="button" onClick={() => void retry()} aria-label={c.retry} title={c.retry} className="grid size-8 place-items-center rounded-md hover:bg-elevated hover:text-primary max-md:size-10"><RotateCw size={14} /></button>}
          {(m.source === "local" || m.rules) && <span className="pl-1">{c.localTag}</span>}
        </div>
      )}
    </article>
  );
}

function Thread({ c }: { c: Conversation }) {
  const { t } = useI18n();
  const busy = useChat((s) => s.busy === c.id);
  const box = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // The last answer reserves empty room below itself, so "the end" is where its content stops
  const end = useRef<HTMLDivElement>(null);
  const below = () => (box.current && end.current ? end.current.getBoundingClientRect().bottom - box.current.getBoundingClientRect().bottom : 0);
  const reduced = useReducedMotion();
  const count = c.messages.length;
  // A new question goes to the top and stays there, so its answer is read from the beginning
  useLayoutEffect(() => {
    const questions = box.current?.querySelectorAll<HTMLElement>("[data-question]");
    const el = questions?.[questions.length - 1];
    if (el && box.current) box.current.scrollTop = el.offsetTop - 20;
    if (!end.current) return;
    const watch = new ResizeObserver(() => setAway(below() > 40));
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [count, c.id]);
  const large = c.profile === "patient";
  const flags = [...new Set(c.messages.flatMap((m) => m.flags ?? []))];
  return (
    <>
      <SafetyBar flags={flags} />
      <div className="relative min-h-0 flex-1">
        <div ref={box} className="relative h-full overflow-y-auto [container-type:size]" onScroll={() => setAway(below() > 40)}>
          <div className="mx-auto flex max-w-[780px] flex-col gap-8 px-4 py-8 sm:px-6">
            {c.messages.map((m, i) => m.role === "user" ? (
              <div key={m.id} data-question className="space-y-4">
                {!!m.attachments?.length && <div className="flex justify-end [&_ul]:justify-end"><AttachList files={m.attachments} /></div>}
                <div className="flex justify-end"><p className={cx("max-w-[85%] rounded-xl border bg-elevated px-4 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere]", large ? "text-[1.0625rem] leading-relaxed" : "text-[0.9375rem] leading-relaxed")}><span className="sr-only">{t.chat.you}: </span>{textOf(m)}</p></div>
                {!!m.flags?.length && <SafetyBanner flags={m.flags} />}
              </div>
            ) : <div key={m.id} className={cx(i === count - 1 && "min-h-[calc(100cqh-150px)]")}><div ref={i === count - 1 ? end : undefined}><Answer m={m} live={busy && i === count - 1} last={i === count - 1} large={large} /></div></div>)}
          </div>
        </div>
        {away && <button type="button" onClick={() => box.current?.scrollBy({ top: below() + 32, behavior: reduced ? "auto" : "smooth" })} aria-label={t.chat.jump} title={t.chat.jump} className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full border border-strong bg-elevated max-md:size-11"><ArrowDown size={16} /></button>}
      </div>
    </>
  );
}

function Composer({ profile, conversation }: { profile: Conversation["profile"]; conversation?: Conversation }) {
  const { t } = useI18n();
  const { send, stop, busy, connection, web, setWeb, kept, keep } = useChat();
  const [text, setText] = useKept(`draft/${conversation?.id ?? profile}`, "");
  const [files, setFiles] = useKept<Attachment[]>(`attach/${conversation?.id ?? profile}`, []);
  const { reading, add } = useAttach(files, setFiles);
  const ref = useRef<HTMLTextAreaElement>(null);
  const c = t.chat;
  const locked = connection.mode === "server" && connection.needsCode;
  const ready = (!!text.trim() || files.length > 0) && !busy && !locked && !reading;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(220, el.scrollHeight)}px`;
  }, [text]);
  const submit = () => {
    if (!ready) return;
    void send(text.trim() || t.clinic.exams.ask[profile === "patient" ? "patient" : "other"], files);
    setText("");
    setFiles(() => []);
  };
  const needExtra = useAccount((s) => s.needExtra);
  const saved = conversation ? isSaved(conversation, kept) : !PROFILE_RULES[profile].sensitive;
  return (
    <div className="mx-auto w-full max-w-[780px] shrink-0 px-4 pb-3 sm:px-6">
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...e.dataTransfer.files]); }} className="rounded-xl border border-strong bg-panel transition-colors focus-within:border-secondary">
        {files.length > 0 && <div className="space-y-2 px-3 pt-3"><AttachList files={files} onRemove={(id) => setFiles((old) => old.filter((f) => f.id !== id))} /><p className="px-1 text-sm text-secondary">{t.clinic.attach.notice}</p></div>}
        <textarea
          ref={ref} rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={c.profiles[profile].placeholder} aria-label={c.profiles[profile].placeholder} maxLength={20000}
          onPaste={(e) => { const got = [...e.clipboardData.files]; if (got.length) { e.preventDefault(); void add(got); } }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
          className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-base leading-relaxed text-primary placeholder:text-secondary focus:outline-none"
        />
        <div className="flex items-center justify-between gap-2 p-2">
          <div className="flex min-w-0 items-center gap-1.5">
          <AttachButton busy={reading} onFiles={(f) => void add(f)} />
          {connection.web && profile !== "patient" ? (
            <button type="button" aria-pressed={web} title={c.composer.webHint} onClick={() => setWeb(!web)} className={cx("flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm max-md:h-10", web ? "border-teal bg-teal-dim text-primary" : "border-transparent text-secondary hover:bg-elevated hover:text-primary")}><Globe size={14} aria-hidden="true" />{c.composer.web}</button>
          ) : <span className="text-xs text-secondary max-sm:invisible">{locked ? c.connection.locked : c.composer.hint}</span>}
          </div>
          {busy
            ? <button type="button" onClick={stop} aria-label={c.composer.stop} title={c.composer.stop} className="grid size-9 place-items-center rounded-lg bg-primary text-canvas hover:bg-primary/88 max-md:size-11"><Square size={13} fill="currentColor" /></button>
            : <button type="submit" disabled={!ready} aria-label={c.composer.send} title={c.composer.send} className="grid size-9 place-items-center rounded-lg bg-primary text-canvas hover:bg-primary/88 disabled:bg-elevated disabled:text-secondary max-md:size-11"><ArrowUp size={17} /></button>}
        </div>
      </form>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-1 text-xs text-secondary">
        <p className="min-w-0">{connection.mode === "local" && <span className="font-medium text-primary">{c.connection.noModel} </span>}{c.profiles[profile].footer}</p>
        {conversation && isSensitive(conversation) && (
          <p title={saved ? c.privacy.saved : c.privacy.unsaved}>
            <button type="button" onClick={() => { if (saved || profile !== "patient" || !needExtra()) keep(conversation.id, !saved); }} className="min-h-6 underline underline-offset-4 hover:text-primary max-md:min-h-10">{saved ? c.privacy.forget : c.privacy.save}</button>
          </p>
        )}
      </div>
    </div>
  );
}

function Welcome({ profile }: { profile: Conversation["profile"] }) {
  const { t } = useI18n();
  const { send, busy, connection } = useChat();
  const setView = useStore((x) => x.setView);
  const p = t.chat.profiles[profile];
  const locked = connection.mode === "server" && connection.needsCode;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[780px] flex-col justify-center px-4 py-8 sm:px-6">
        <span className="text-secondary"><Mark size={34} /></span>
        <h1 className="mt-5 text-[2rem] leading-[1.1] font-semibold tracking-[-0.025em] sm:text-[2.375rem]">{p.title}</h1>
        <p className="mt-3 max-w-[58ch] text-base leading-relaxed text-secondary">{p.intro}</p>
        <ul className="mt-7 border-t">
          {p.starters.map((s) => (
            <li key={s} className="border-b"><button type="button" disabled={!!busy || locked} onClick={() => void send(s)} className="group flex min-h-12 w-full items-center justify-between gap-4 py-3 text-left text-[0.9375rem] hover:text-primary disabled:opacity-60">{s}<ArrowUp size={15} className="shrink-0 rotate-45 text-secondary group-hover:text-primary" aria-hidden="true" /></button></li>
          ))}
        </ul>
        {profile === "patient" && <div className="mt-5"><Button size="md" onClick={() => setView("visit")}><FileText size={15} aria-hidden="true" />{t.chat.visit.open}</Button></div>}
      </div>
    </div>
  );
}

export function ChatView() {
  const { t } = useI18n();
  const { conversations, active, profile, connect } = useChat();
  const [list, setList] = useLayer("chats");
  const conversation = conversations.find((c) => c.id === active);
  const c = t.chat;
  useEffect(() => { void connect(); }, [connect]);
  useEffect(() => {
    if (!list) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setList(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [list, setList]);
  return (
    <div className="flex h-full min-h-0">
      <aside className="w-[264px] shrink-0 border-r max-lg:hidden"><Sidebar close={() => undefined} /></aside>
      {list && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={c.closeList} className="absolute inset-0 bg-black/60" onClick={() => setList(false)} />
          <div role="dialog" aria-modal="true" aria-label={c.conversations} className="absolute inset-y-0 left-0 w-[min(320px,86vw)] border-r bg-canvas"><Sidebar close={() => setList(false)} /></div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2 lg:hidden">
          <Button variant="ghost" className="w-10 px-0 lg:hidden" aria-label={c.openList} onClick={() => setList(true)}><PanelLeft size={16} /></Button>
          <p className="min-w-0 flex-1 truncate text-center text-sm font-medium">{conversation?.title ?? c.newChat}</p>
          <Button variant="ghost" className="w-10 px-0 lg:hidden" aria-label={c.newChat} onClick={() => useChat.getState().open(null)}><Plus size={16} /></Button>
        </div>
        {conversation ? <Thread key={`thread/${conversation.id}`} c={conversation} /> : <Welcome key={`welcome/${profile}`} profile={profile} />}
        <Composer key={`composer/${conversation?.id ?? profile}`} profile={profile} conversation={conversation} />
      </div>
    </div>
  );
}
