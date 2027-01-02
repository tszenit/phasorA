import type { Profile } from "../../data/profiles";
import type { Lang } from "../../store/types";
import { borrow, EMBEDDED } from "../download";
import { systemPrompt } from "./prompt";
import { toolSpecs } from "./toolSpecs";
import type { ChatError, Paper, ToolCall, Turn, TurnImage, WebSource } from "./types";

export class ProviderError extends Error {
  constructor(readonly code: ChatError, message: string = code) { super(message); }
}

/** Runs one tool call and returns what the model should read. Failures become text, never exceptions. */
export type Execute = (call: ToolCall) => Promise<{ output: string; failed?: boolean }>;
export interface Exchange {
  profile: Profile;
  lang: Lang;
  turns: Turn[];
  execute: Execute;
  /** Whole text of the current stretch, between two tool calls */
  onText: (text: string) => void;
  signal: AbortSignal;
  web: boolean;
  /** One answer without tools, for the benchmark */
  bare?: boolean;
}
export interface Outcome { turns: Turn[]; sources?: WebSource[]; truncated?: boolean }

/* ── Private preview on claude.ai: the page asks Claude with the viewer's own plan ─────────────── */

interface SampleTool { name: string; description: string; inputSchema: unknown; execute: (input: unknown) => Promise<string> }
interface SampleOptions { onText?: (p: { text: string }) => void; signal?: AbortSignal; tools?: SampleTool[]; webSearch?: boolean; images?: Blob[]; cache?: false; modelTier?: "default" | "complex" }
type Sample = ((input: { role: "user" | "assistant"; content: string }[], o: SampleOptions) => Promise<{ text: string; truncated?: boolean; sources?: { url: string; title: string }[] }>) & {
  limits(): Promise<{ images?: { maxCount?: number; maxInputBytes?: number }; webSearch?: boolean; tools?: unknown; maxPromptBytes?: number }>;
};
export interface Preview { sample: Sample; web: boolean; maxBytes: number; /** How many pictures fit in one question */ pictures: number }

export async function findPreview(): Promise<Preview | null> {
  const sample = await borrow<Sample>("sample");
  if (!sample) return null;
  const limits = await sample.limits().catch(() => ({}) as Awaited<ReturnType<Sample["limits"]>>);
  return { sample, web: !!limits.webSearch, maxBytes: limits.maxPromptBytes ?? 200_000, pictures: limits.images ? limits.images.maxCount ?? 4 : 0 };
}

/** The preview has no system role and keeps no memory, so instructions and history travel as text. */
export function previewTurns(system: string, turns: Turn[], maxBytes: number): { role: "user" | "assistant"; content: string }[] {
  const out: { role: "user" | "assistant"; content: string }[] = [];
  let notes = "";
  for (const t of turns) {
    if (t.role === "tool") notes += t.results.map((r) => `\n<earlier_tool_result>${r.output.slice(0, 1200)}</earlier_tool_result>`).join("");
    else if (t.role === "assistant") {
      if (!t.text) continue;
      if (out.at(-1)?.role === "assistant") out[out.length - 1].content += `\n\n${t.text}`;
      else out.push({ role: "assistant", content: t.text });
    } else {
      const content = notes ? `${t.text}\n${notes}` : t.text;
      notes = "";
      if (out.at(-1)?.role === "user") out[out.length - 1].content += `\n\n${content}`;
      else out.push({ role: "user", content });
    }
  }
  const size = (list: typeof out) => new TextEncoder().encode(system + JSON.stringify(list)).length;
  while (out.length > 2 && size(out) > maxBytes * 0.8) out.splice(0, 2);
  if (out[0]?.role === "assistant") out.shift();
  if (out[0]) out[0] = { role: "user", content: `<instructions>\n${system}\n</instructions>\n\n${out[0].content}` };
  return out;
}

const toBlob = (i: TurnImage) => new Blob([Uint8Array.from(atob(i.data), (c) => c.charCodeAt(0))], { type: i.media });
/** Pictures travel with the last question only, so the latest ones of the conversation go again each time. */
export const recentImages = (turns: Turn[], most: number): TurnImage[] => (most > 0 ? turns.flatMap((t) => (t.role === "user" ? t.images ?? [] : [])).slice(-most) : []);

const SAMPLE_ERRORS: Record<string, ChatError> = { cancelled: "stopped", not_granted: "access", rate_limited: "limited", refused: "refused", session_expired: "session", aborted: "stopped" };

export async function askPreview(p: Preview, x: Exchange): Promise<Outcome> {
  const system = systemPrompt(x.profile, x.lang);
  const produced: Turn[] = [];
  let committed = "", latest = "", stretch = 0;
  const rest = (whole: string) => (whole.startsWith(committed) ? whole.slice(committed.length).trimStart() : whole);
  const images = recentImages(x.turns, p.pictures).map(toBlob);
  const tools: SampleTool[] = x.web || x.bare ? [] : toolSpecs(x.profile, false).map((s) => ({
    name: s.name, description: s.description, inputSchema: s.inputSchema,
    execute: async (input) => {
      const call: ToolCall = { id: `p${Date.now()}-${++stretch}`, name: s.name, input };
      produced.push({ role: "assistant", text: rest(latest), calls: [call] });
      committed = latest;
      const r = await x.execute(call);
      produced.push({ role: "tool", results: [{ id: call.id, ...r }] });
      return r.output;
    },
  }));
  try {
    const answer = await p.sample(previewTurns(x.web ? `${system}\n\nSearch the web for current sources. The simulators are off for this answer.` : system, x.turns, p.maxBytes), {
      onText: ({ text }) => { latest = text; x.onText(rest(text)); },
      signal: x.signal, cache: false, ...(images.length ? { images } : {}), modelTier: x.profile === "researcher" || x.profile === "clinician" ? "complex" : "default",
      ...(x.web ? { webSearch: true } : tools.length ? { tools } : {}),
    });
    const text = rest(answer.text);
    x.onText(text);
    produced.push({ role: "assistant", text, calls: [] });
    const sources = (answer.sources ?? []).filter((s) => /^https?:\/\//.test(s.url));
    return { turns: produced, truncated: answer.truncated, ...(sources.length ? { sources } : {}) };
  } catch (e) {
    if (x.signal.aborted) throw new ProviderError("stopped");
    const code = (e as { code?: string })?.code ?? "";
    throw new ProviderError(SAMPLE_ERRORS[code] ?? "failed", code);
  }
}

/* ── Own server: holds the key, builds the prompt, streams the answer ──────────────────────────── */

export interface ServerStatus { model: boolean; code: boolean; literature: boolean; web: boolean }
const base = import.meta.env?.VITE_CHAT_URL ?? "";
let accessCode = "";
export const setAccessCode = (code: string) => { accessCode = code; };
const headers = (): Record<string, string> => ({ "Content-Type": "application/json", ...(accessCode ? { "X-Access-Code": accessCode } : {}) });

/** Hosts that stop an idle server take about a minute to start it again. Until then the request hangs or the host answers 502 to 504. */
const WAKE_MS = 100_000;

export async function findServer(waking: () => void = () => undefined, patience = WAKE_MS, pause = 3000): Promise<ServerStatus | null> {
  if (EMBEDDED || !location.protocol.startsWith("http")) return null;
  const until = Date.now() + patience;
  const asleep = async (): Promise<ServerStatus | null> => {
    const left = until - Date.now();
    if (left <= 0) return null;
    waking();
    await new Promise((done) => setTimeout(done, Math.min(pause, left)));
    return findServer(waking, until - Date.now(), pause);
  };
  if (patience <= 0) return null;
  try {
    const r = await fetch(`${base}/api/status`, { signal: AbortSignal.timeout(4000), headers: headers() });
    if (r.status >= 502 && r.status <= 504) return asleep();
    if (!r.ok || !r.headers.get("content-type")?.includes("json")) return null;
    const s = (await r.json()) as Partial<ServerStatus> & { app?: string };
    return s.app === "phasora" ? { model: !!s.model, code: !!s.code, literature: !!s.literature, web: !!s.web } : null;
  } catch (e) {
    // No network, or no server at this address, fails at once and is final
    return (e as { name?: string }).name === "TimeoutError" ? asleep() : null;
  }
}

export type ServerEvent =
  | { type: "text"; text: string }
  | { type: "end"; stop: "done" | "tools" | "length" | "refused"; text: string; calls: ToolCall[]; raw?: unknown; sources?: WebSource[] }
  | { type: "error"; code: ChatError };

/** Reads server-sent events, whatever the chunk boundaries. */
export async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        const data = part.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
        if (data) yield JSON.parse(data) as ServerEvent;
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }
}

const HTTP_ERRORS: Record<number, ChatError> = { 413: "large", 401: "access", 403: "access", 429: "limited", 503: "limited" };
const MAX_STEPS = 10;

/** What the server accepts in one request. Older pictures stay behind, with their note. */
export const SERVER_PICTURES = 12;
export function capImages(turns: Turn[], most: number): Turn[] {
  let left = most;
  return [...turns].reverse().map((t): Turn => {
    if (t.role !== "user" || !t.images) return t;
    const { images, ...rest } = t;
    const keep = left > 0 ? images.slice(-left) : [];
    left -= keep.length;
    return keep.length ? { ...rest, images: keep } : rest;
  }).reverse();
}

export async function askServer(x: Exchange): Promise<Outcome> {
  const history = capImages(x.turns, SERVER_PICTURES);
  const produced: Turn[] = [];
  const sources = new Map<string, WebSource>();
  const found = () => (sources.size ? { sources: [...sources.values()] } : {});
  for (let step = 0; step < MAX_STEPS; step++) {
    let text = "";
    let end: Extract<ServerEvent, { type: "end" }> | null = null;
    try {
      const r = await fetch(`${base}/api/chat`, {
        method: "POST", headers: headers(), signal: x.signal,
        // On the last step the server leaves tools out, so the turn always closes with an answer
        body: JSON.stringify({ profile: x.profile, lang: x.lang, turns: [...history, ...produced], web: x.web, last: !!x.bare || step === MAX_STEPS - 1 }),
      });
      if (!r.ok || !r.body) throw new ProviderError(HTTP_ERRORS[r.status] ?? "failed");
      for await (const e of events(r.body)) {
        if (e.type === "text") { text += e.text; x.onText(text); }
        else if (e.type === "end") end = e;
        else throw new ProviderError(e.code);
      }
    } catch (e) {
      if (x.signal.aborted) throw new ProviderError("stopped");
      throw e instanceof ProviderError ? e : new ProviderError("network");
    }
    if (!end) throw new ProviderError("network");
    if (end.stop === "refused") throw new ProviderError("refused");
    produced.push({ role: "assistant", text: end.text, calls: end.calls, ...(end.raw ? { raw: end.raw } : {}) });
    for (const s of end.sources ?? []) if (/^https?:\/\//.test(s.url)) sources.set(s.url, s);
    if (end.stop !== "tools" || !end.calls.length) return { turns: produced, truncated: end.stop === "length", ...found() };
    const results = [];
    for (const call of end.calls) {
      if (x.signal.aborted) throw new ProviderError("stopped");
      results.push({ id: call.id, ...(await x.execute(call)) });
    }
    produced.push({ role: "tool", results });
  }
  return { turns: produced, ...found() };
}

export async function literature(query: string, recent: boolean): Promise<{ papers: Paper[]; abstracts: string[] }> {
  const r = await fetch(`${base}/api/literature?${new URLSearchParams({ q: query, recent: recent ? "1" : "0" })}`, { headers: headers(), signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error("The literature service did not answer");
  return (await r.json()) as { papers: Paper[]; abstracts: string[] };
}
