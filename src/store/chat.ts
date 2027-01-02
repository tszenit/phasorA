import { create } from "zustand";
import { COUNTRIES, type RedFlag } from "../data/redFlags";
import { isProfile, PROFILE_RULES, type Profile, type ToolName } from "../data/profiles";
import { uncheckedReferences } from "../services/chat/audit";
import { contextNote } from "../services/chat/context";
import { clockNow, needsFresh, readIntent } from "../services/chat/everyday";
import { exactAnswer, isSmallTalk, visible } from "../services/chat/exact";
import { localPlan, type LocalStep } from "../services/chat/local";
import { SERVER_PICTURES, askPreview, askServer, findPreview, findServer, literature, ProviderError, setAccessCode, type Execute, type Exchange, type Preview } from "../services/chat/providers";
import { flagById, guessCountry, screen, screenNote } from "../services/chat/safety";
import { route, skillNote } from "../services/chat/skills";
import { safetyNotes } from "../services/chat/triage";
import { runTool, type ToolContext } from "../services/chat/tools";
import { textOf, type Attachment, type Block, type Card, type ChatError, type Conversation, type Message, type Source, type Turn } from "../services/chat/types";
import { describeAttachment, forgetPictures, pictureOf } from "../services/exam/attach";
import { DEMO, store } from "../services/demo";
import type { Lang } from "./types";
import { useStore } from "./index";
import { useMemory } from "./memory";

export interface Connection { mode: "checking" | Source; literature: boolean; web: boolean; needsCode: boolean; /** The server was asleep and is starting */ waking?: boolean; /** How many pictures the model takes at once */ pictures: number }

interface ChatStore {
  conversations: Conversation[];
  active: string | null;
  profile: Profile;
  country: string | null;
  /** Conversations of the patient profile the person chose to keep */
  kept: string[];
  connection: Connection;
  web: boolean;
  busy: string | null;
  connect(): Promise<void>;
  unlock(code: string, remember?: boolean): Promise<boolean>;
  setProfile(p: Profile): void;
  setCountry(id: string): void;
  setWeb(on: boolean): void;
  keep(id: string, on: boolean): void;
  open(id: string | null): void;
  /** Returns the way to undo it */
  remove(id: string): () => void;
  clear(): void;
  /** Starts again from storage, after the account changed */
  reload(): void;
  send(text: string, attachments?: Attachment[]): Promise<void>;
  retry(): Promise<void>;
  /** Sends one question outside any conversation. Fails when no model is connected. */
  askOnce(text: string, signal: AbortSignal): Promise<string>;
  stop(): void;
  editVisit(message: string, block: number, card: Card): void;
}

const KEY = "phasora.chat.1";
const LIMIT = 40;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

interface Saved { conversations: Conversation[]; profile: Profile; country: string | null; kept: string[] }
function load(): Partial<Saved> {
  const s = store.get<Partial<Saved>>(KEY, {});
  return {
    conversations: Array.isArray(s.conversations) ? s.conversations.filter((c) => c && typeof c.id === "string" && isProfile(c.profile) && Array.isArray(c.messages)) : [],
    profile: isProfile(s.profile) ? s.profile : undefined,
    country: COUNTRIES.some((c) => c.id === s.country) ? s.country : undefined,
    kept: Array.isArray(s.kept) ? s.kept.filter((k) => typeof k === "string") : [],
  };
}

/** Health data of a person: everything in the patient space, and any conversation with an exam in it. */
export const isSensitive = (c: Conversation): boolean => PROFILE_RULES[c.profile].sensitive || c.messages.some((m) => m.attachments?.length);
/** Those conversations stay in memory unless the person asked to keep them. */
export const isSaved = (c: Conversation, kept: string[]): boolean => !isSensitive(c) || kept.includes(c.id);

function persist(s: ChatStore): void {
  let list = s.conversations.filter((c) => isSaved(c, s.kept)).slice(0, LIMIT);
  for (;;) {
    const data: Saved = { conversations: list, profile: s.profile, country: s.country, kept: s.kept.filter((k) => list.some((c) => c.id === k)) };
    if (store.set(KEY, data) || !list.length) return; // with no room at all the chat still works in memory
    list = list.slice(0, -1);
  }
}

const flagsOf = (m: Message): RedFlag[] => (m.flags ?? []).flatMap((id) => flagById(id) ?? []);

/**
 * The history a model receives. Built from saved messages only, so replaying it gives the same bytes.
 * What the person asked to remember goes with the last message alone: once deleted, no earlier message still holds it.
 */
export function historyOf(messages: Message[], symptoms?: Lang, now?: { lang: Lang; memory: string[] }): Turn[] {
  const out: Turn[] = [];
  const last = messages.findLastIndex((m) => m.role === "user");
  for (const [i, m] of messages.entries()) {
    if (m.role === "user") {
      const files = m.attachments ?? [];
      const images = files.flatMap((a) => (a.kind === "image" ? pictureOf(a.id) ?? [] : []));
      const text = [...files.map(describeAttachment), textOf(m) + (symptoms ? safetyNotes(textOf(m), flagsOf(m), symptoms) : screenNote(flagsOf(m)))
        + skillNote(m.opened ?? []) + (now && m.at ? contextNote({ at: m.at, zone: m.zone ?? "UTC", web: m.fresh, memory: i === last ? now.memory : [] }, now.lang) : "")].join("\n\n");
      out.push({ role: "user", text, ...(images.length ? { images } : {}) });
    }
    else if (m.turns?.length) out.push(...m.turns);
    else if (textOf(m)) out.push({ role: "assistant", text: textOf(m), calls: [] });
  }
  return out;
}

/** The tool each card of the fixed rules stands for */
const TOOL_OF: Partial<Record<Card["kind"], ToolName>> = { visit: "prepare_visit", triage: "prepare_visit", exam: "review_exam", memory: "remember", memories: "remember" };

/** Conversations that began as the empty chat on screen, not as a place someone went to */
export const born = new Set<string>();

let preview: Preview | null = null;
let control: AbortController | null = null;
let ready: Promise<void> | null = null;
const saved = load(); // never throws: sandboxed frames refuse even to name the storage

export const useChat = create<ChatStore>()((set, get) => {
  const change = (id: string, f: (c: Conversation) => Conversation) => set({ conversations: get().conversations.map((c) => (c.id === id ? f(c) : c)) });
  const patchLast = (id: string, f: (m: Message) => Message) => change(id, (c) => ({ ...c, messages: c.messages.map((m, i) => (i === c.messages.length - 1 ? f(m) : m)) }));

  const answer = async (id: string) => {
    const conversation = get().conversations.find((c) => c.id === id);
    const question = conversation?.messages.at(-1);
    if (!conversation || question?.role !== "user" || get().busy) return;
    const abort = new AbortController();
    control = abort;
    set({ busy: id });
    change(id, (c) => ({ ...c, messages: [...c.messages, { id: uid(), role: "assistant", blocks: [] }] }));
    if (get().connection.mode === "checking") await Promise.race([get().connect(), new Promise((r) => setTimeout(r, 6000))]);

    const { mode, literature: papers } = get().connection;
    const source: Source = mode === "checking" ? "local" : mode;
    const { profile, lang } = conversation;
    const files = conversation.messages.flatMap((m) => m.attachments ?? []);
    const documents = files.filter((a) => a.kind === "text").map((a) => a.text).join("\n");
    const pictures = files.some((a) => a.kind === "image" && pictureOf(a.id));
    const context: ToolContext = { profile, lang, documents, pictures, ...(source === "server" && papers ? { literature } : {}) };
    let blocks: Block[] = [];
    let frame = 0;
    const show = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => patchLast(id, (m) => ({ ...m, blocks })));
    };
    const setText = (text: string) => {
      if (!text) return;
      blocks = blocks.at(-1)?.type === "text" ? [...blocks.slice(0, -1), { type: "text", text }] : [...blocks, { type: "text", text }];
      show();
    };
    const execute: Execute = async (call) => {
      const at = blocks.length;
      const put = (b: Partial<Extract<Block, { type: "tool" }>>) => {
        blocks = blocks.map((old, i) => (i === at ? ({ ...old, ...b } as Block) : old));
        show();
      };
      blocks = [...blocks, { type: "tool", id: call.id, name: call.name as never, status: "running" }];
      show();
      try {
        const r = await runTool(call.name, call.input, context);
        const output = JSON.stringify(r.output);
        put({ status: "done", output, ...(r.card ? { card: r.card } : {}) });
        return { output };
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e);
        put({ status: "error", error });
        return { output: JSON.stringify({ error }), failed: true };
      }
    };

    const play = async (steps: LocalStep[]) => {
      for (const step of steps) {
        if (abort.signal.aborted) throw new ProviderError("stopped");
        if (step.text) { blocks = [...blocks, { type: "text", text: step.text }]; show(); }
        if (step.card) { blocks = [...blocks, { type: "tool", id: uid(), name: TOOL_OF[step.card.kind] ?? "search_library", status: "done", card: step.card }]; show(); }
        if (step.tool) await execute({ id: uid(), ...step.tool });
      }
    };
    /** Guides, rules and questions about warning signs, with no model */
    const byRules = async () => {
      const flags = question.flags ?? [];
      const top = flags.map((f) => flagById(f)?.urgency).find((u) => u !== "today");
      await play(await localPlan(textOf(question), profile, lang, top === "crisis" || top === "emergency" ? top : null, question.attachments, conversation.messages.slice(0, -1).filter((m) => m.role === "user").map(textOf)));
    };

    const clock = clockNow();
    // The time, a date, a sum and the memory have one right answer: code gives it, with or without a model
    const intent = question.flags?.length || question.attachments?.length ? null : readIntent(textOf(question), lang, clock);
    let end: Partial<Message> = { source };
    try {
      if (intent && (source === "local" || !isSmallTalk(intent))) {
        await play(exactAnswer(intent, profile, lang, clock));
        end.exact = true;
      } else if (source === "local") {
        await byRules();
      } else {
        const exchange: Exchange = { profile, lang, turns: historyOf(conversation.messages, profile === "patient" ? lang : undefined, { lang, memory: useMemory.getState().on ? visible(useMemory.getState().items, profile).map((m) => m.text) : [] }), execute, onText: setText, signal: abort.signal, web: get().connection.web && (get().web || question.fresh === "on") };
        const out = source === "preview" && preview ? await askPreview(preview, exchange) : await askServer(exchange);
        const answerText = blocks.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
        // Small models sometimes return nothing at all. Then the fixed rules answer, as when the model is down
        if (!answerText.trim() && !blocks.some((b) => b.type === "tool")) { blocks = []; throw new ProviderError("failed"); }
        const evidence = [
          documents, ...conversation.messages.flatMap((m) => [...m.blocks.map((b) => (b.type === "text" ? (m.role === "user" ? b.text : "") : b.output ?? "")), ...(m.sources ?? []).flatMap((s) => [s.url, ...(s.ids ?? [])])]),
          ...blocks.map((b) => (b.type === "tool" ? b.output ?? "" : "")), ...(out.sources ?? []).flatMap((s) => [s.url, ...(s.ids ?? [])]),
        ];
        const unchecked = uncheckedReferences(answerText, evidence);
        end = { source, turns: out.turns, ...(out.truncated ? { truncated: true } : {}), ...(out.sources ? { sources: out.sources } : {}), ...(unchecked.length ? { unchecked } : {}) };
      }
    } catch (e) {
      const error: ChatError = e instanceof ProviderError ? e.code : "failed";
      if (error === "access" && source === "server") set({ connection: { ...get().connection, needsCode: true } });
      end = { source, error };
      // The model is down or not allowed: the fixed rules still answer, and the notice stays with "Try again"
      if (source !== "local" && !blocks.length && (error === "network" || error === "limited" || error === "access" || error === "failed" || error === "session")) {
        try { await byRules(); if (blocks.length) end.rules = true; } catch { /* stopped, or nothing to say */ }
      }
      blocks = blocks.map((b) => (b.type === "tool" && b.status === "running" ? { ...b, status: "error", error: "" } : b));
    }
    cancelAnimationFrame(frame);
    patchLast(id, (m) => ({ ...m, blocks, ...end }));
    change(id, (c) => ({ ...c, updated: Date.now() }));
    if (control === abort) control = null;
    set({ busy: null });
    persist(get());
  };

  return {
    conversations: saved.conversations ?? [],
    active: null,
    profile: DEMO?.space ?? saved.profile ?? "patient",
    country: DEMO ? "CL" : saved.country ?? guessCountry(),
    kept: saved.kept ?? [],
    connection: { mode: "checking", literature: false, web: false, needsCode: false, pictures: 0 },
    web: false,
    busy: null,

    connect: () => (ready ??= (async () => {
      preview = await findPreview();
      if (preview) return set({ connection: { mode: "preview", literature: false, web: preview.web, needsCode: false, pictures: preview.pictures } });
      if (DEMO) return set({ connection: { mode: "local", literature: false, web: false, needsCode: false, pictures: 0 } });
      try { setAccessCode(sessionStorage.getItem("phasora.code") ?? localStorage.getItem("phasora.code") ?? ""); } catch { /* storage blocked */ }
      const server = await findServer(() => set({ connection: { ...get().connection, waking: true } }));
      set({ connection: server?.model ? { mode: "server", literature: server.literature, web: server.web, needsCode: server.code, pictures: SERVER_PICTURES } : { mode: "local", literature: false, web: false, needsCode: false, pictures: 0 } });
    })()),
    unlock: async (code, remember = false) => {
      setAccessCode(code.trim());
      const server = await findServer();
      const ok = !!server?.model && !server.code;
      if (ok) {
        try {
          sessionStorage.setItem("phasora.code", code.trim());
          if (remember) localStorage.setItem("phasora.code", code.trim());
          else localStorage.removeItem("phasora.code");
        } catch { /* storage blocked */ }
        set({ connection: { ...get().connection, needsCode: false, literature: server.literature, web: server.web } });
      }
      return ok;
    },

    setProfile: (profile) => {
      set({ profile, active: null, web: false });
      persist(get());
    },
    setCountry: (country) => { set({ country }); persist(get()); },
    setWeb: (web) => set({ web }),
    keep: (id, on) => { set({ kept: on ? [...get().kept, id] : get().kept.filter((k) => k !== id) }); persist(get()); },
    open: (id) => {
      const c = get().conversations.find((x) => x.id === id);
      set({ active: c?.id ?? null, ...(c ? { profile: c.profile } : {}) });
    },
    remove: (id) => {
      if (get().busy === id) get().stop();
      const gone = get().conversations.find((c) => c.id === id);
      const saved = get().kept.includes(id);
      set({ conversations: get().conversations.filter((c) => c.id !== id), active: get().active === id ? null : get().active, kept: get().kept.filter((k) => k !== id) });
      persist(get());
      return () => {
        if (!gone || get().conversations.some((c) => c.id === id)) return;
        set({ conversations: [...get().conversations, gone].sort((a, b) => b.created - a.created), kept: saved ? [...get().kept, id] : get().kept });
        persist(get());
      };
    },
    clear: () => {
      get().stop();
      set({ conversations: [], active: null, kept: [] });
      persist(get());
    },

    reload: () => {
      get().stop();
      forgetPictures();
      const s = load();
      set({ conversations: s.conversations ?? [], active: null, kept: s.kept ?? [], profile: s.profile ?? "patient", country: s.country ?? guessCountry(), web: false });
    },

    send: async (raw, attachments = []) => {
      const text = raw.trim().slice(0, 20_000);
      if (!text || get().busy) return;
      const now = Date.now();
      let c = get().conversations.find((x) => x.id === get().active);
      if (!c) {
        c = { id: uid(), title: text.replace(/\s+/g, " ").slice(0, 70), profile: get().profile, lang: useStore.getState().lang, created: now, updated: now, messages: [] };
        born.add(c.id);
        set({ conversations: [c, ...get().conversations], active: c.id });
      }
      const flags = screen(text, c.profile, c.messages.filter((m) => m.role === "user").map(textOf)).map((f) => f.id);
      // Each speciality enters the conversation once, with the message that opened it
      const known = new Set(c.messages.flatMap((m) => m.opened ?? []));
      const opened = route(text, c.profile, attachments).filter((s) => !known.has(s));
      const { zone } = clockNow();
      const fresh = needsFresh(text) ? (get().connection.web ? ("on" as const) : ("off" as const)) : undefined;
      const message: Message = { id: uid(), role: "user", blocks: [{ type: "text", text }], at: now, zone, ...(opened.length ? { opened } : {}), ...(fresh ? { fresh } : {}), ...(attachments.length ? { attachments } : {}), ...(flags.length ? { flags } : {}) };
      change(c.id, (x) => ({ ...x, updated: now, messages: [...x.messages, message] }));
      await answer(c.id);
    },
    askOnce: async (text, signal) => {
      const { mode } = get().connection;
      const exchange: Exchange = { profile: "researcher", lang: "en", turns: [{ role: "user", text }], execute: async () => ({ output: "Tools are off", failed: true }), onText: () => undefined, signal, web: false, bare: true };
      if (mode !== "server" && !(mode === "preview" && preview)) throw new ProviderError("access");
      const outcome = mode === "server" ? await askServer(exchange) : await askPreview(preview!, exchange);
      const last = outcome.turns.at(-1);
      return last?.role === "assistant" ? last.text : "";
    },
    retry: async () => {
      const c = get().conversations.find((x) => x.id === get().active);
      if (!c || get().busy || c.messages.at(-1)?.role !== "assistant") return;
      change(c.id, (x) => ({ ...x, messages: x.messages.slice(0, -1) }));
      await answer(c.id);
    },
    stop: () => control?.abort(),
    editVisit: (message, block, card) => {
      const id = get().active;
      if (!id) return;
      change(id, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === message ? { ...m, blocks: m.blocks.map((b, i) => (i === block && b.type === "tool" ? { ...b, card } : b)) } : m)) }));
      persist(get());
    },
  };
});
