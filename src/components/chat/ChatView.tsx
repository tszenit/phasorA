import { ArrowDown, ArrowUp, Copy, Globe, RotateCw, Square } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PROFILE_RULES } from "../../data/profiles";
import { BRAND } from "../../data/brand";
import { useI18n } from "../../i18n";
import { skillById } from "../../services/chat/skills";
import { textOf, type Attachment, type Block, type Conversation, type Message } from "../../services/chat/types";
import { copyText } from "../../services/download";
import { useKept } from "../../services/kept";
import { useStore } from "../../store";
import { useAccount } from "../../store/account";
import { isSaved, isSensitive, useChat } from "../../store/chat";
import { AttachButton, AttachList, useAttach } from "../exam/attach";
import { useAmbulance } from "../patient/CallButton";
import { cx, useReducedMotion } from "../ui";
import { AccessCode } from "./AccessCode";
import { CardView } from "./Cards";
import { SafetyBanner, SafetyBar } from "./SafetyBanner";

const Markdown = lazy(() => import("./Markdown"));

function Step({ block, onCard }: { block: Extract<Block, { type: "tool" }>; onCard: (b: Extract<Block, { type: "tool" }>["card"]) => void }) {
  const { t } = useI18n();
  const names = t.chat.tools[block.name] ?? [block.name, block.name];
  // What the model got wrong while filling a clinical form is for the model, which corrects it or asks
  const quiet = ["review_exam", "build_differential", "draft_note", "calculate"].includes(block.name);
  if (block.status === "running") return <p role="status" className="flex items-center gap-2 text-sm text-secondary"><span className="chat-pulse size-1.5 rounded-full bg-teal" aria-hidden="true" />{names[0]}…</p>;
  if (block.status === "error") return quiet ? null : <p className="text-sm text-secondary">{names[1]}: {t.chat.toolFailed}{block.error && <span className="num mt-0.5 block text-xs break-words">{block.error}</span>}</p>;
  return block.card ? <CardView card={block.card} onChange={onCard} /> : null;
}

function Answer({ m, live, last, large, opened }: { m: Message; live: boolean; last: boolean; large: boolean; opened?: string[] }) {
  const { t, lang } = useI18n();
  const go = useAccount((s) => s.go);
  const { retry, editVisit, busy } = useChat();
  const notify = useStore((s) => s.notify);
  const c = t.chat;
  const tail = m.blocks.at(-1);
  const waiting = live && (!tail || (tail.type === "tool" && tail.status !== "running"));
  return (
    <article aria-label={BRAND.name} aria-busy={live} className="space-y-4">
      {!!opened?.length && <p className="text-sm text-secondary">{t.chat.skills.used}: {opened.map((id, i) => <button key={id} type="button" onClick={() => go("skills")} className="underline decoration-strong underline-offset-4 hover:text-primary">{i > 0 && ", "}{skillById(id)?.name[lang]}</button>)}</p>}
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
          {last && !busy && m.source !== "local" && !m.exact && <button type="button" onClick={() => void retry()} aria-label={c.retry} title={c.retry} className="grid size-8 place-items-center rounded-md hover:bg-elevated hover:text-primary max-md:size-10"><RotateCw size={14} /></button>}
          {(m.source === "local" || m.rules) && !m.exact && <span className="pl-1">{c.localTag}</span>}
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
            ) : <div key={m.id} className={cx(i === count - 1 && "min-h-[calc(100cqh-150px)]")}><div ref={i === count - 1 ? end : undefined}><Answer m={m} live={busy && i === count - 1} last={i === count - 1} large={large} opened={c.messages[i - 1]?.opened} /></div></div>)}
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
    // Anyone can look at the chat. Where the space needs a plan, the question waits until there is one
    go("chat", () => {
      void send(text.trim() || t.clinic.exams.ask[profile === "patient" ? "patient" : "other"], files);
      setText("");
      setFiles(() => []);
    });
  };
  const { go, needExtra } = useAccount();
  const saved = conversation ? isSaved(conversation, kept) : !PROFILE_RULES[profile].sensitive;
  return (
    <div className="mx-auto w-full max-w-[780px] shrink-0 px-4 pb-3 sm:px-6">
      {locked && <AccessCode />}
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
          {connection.web ? (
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
  const go = useAccount((s) => s.go);
  const number = useAmbulance();
  const p = t.chat.profiles[profile];
  const locked = connection.mode === "server" && connection.needsCode;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[780px] flex-col justify-end px-4 pt-8 pb-5 sm:justify-center sm:px-6">
        <h1 className="title-lg text-balance">{p.title}</h1>
        <p className="mt-2.5 max-w-[58ch] text-base leading-relaxed text-secondary">{p.intro}</p>
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {(connection.mode === "local" ? p.offline : p.starters).map((s) => (
            <li key={s}><button type="button" disabled={!!busy || locked} onClick={() => go("chat", () => void send(s))} className="flex size-full min-h-12 items-center rounded-xl border px-4 py-3 text-left text-[0.9375rem] leading-snug transition-colors hover:border-strong hover:bg-elevated disabled:opacity-60">{s}</button></li>
          ))}
        </ul>
        {profile === "patient" && number && <p className="mt-5 text-[0.9375rem] text-secondary">{t.spaces.patient.urgent} {t.spaces.patient.urgentBody} <a href={`tel:${number}`} className="font-semibold text-primary underline underline-offset-4">{t.spaces.welcome.call(number)}</a></p>}
      </div>
    </div>
  );
}

export function ChatView() {
  const { conversations, active, profile, connect } = useChat();
  const conversation = conversations.find((c) => c.id === active);
  useEffect(() => { void connect(); }, [connect]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {conversation ? <Thread key={`thread/${conversation.id}`} c={conversation} /> : <Welcome key={`welcome/${profile}`} profile={profile} />}
      <Composer key={`composer/${conversation?.id ?? profile}`} profile={profile} conversation={conversation} />
    </div>
  );
}
