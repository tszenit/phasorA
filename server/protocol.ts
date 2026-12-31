import { isProfile, type Profile } from "../src/data/profiles";
import type { ServerEvent } from "../src/services/chat/providers";
import type { ToolCall, Turn, TurnImage } from "../src/services/chat/types";
import type { Lang } from "../src/store/types";

export interface Ask { profile: Profile; lang: Lang; turns: Turn[]; last: boolean; /** Also look on trusted medical sites */ web: boolean }
export type Emit = (e: ServerEvent) => void;
export type Provider = (ask: Ask, emit: Emit, signal: AbortSignal) => Promise<void>;

export class BadRequest extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}
type Dict = Record<string, unknown>;
const isObject = (v: unknown): v is Dict => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string => {
  if (typeof v !== "string") throw new BadRequest("text expected");
  return v;
};
const ID = /^[\w-]{1,128}$/;
const id = (v: unknown): string => {
  if (typeof v !== "string" || !ID.test(v)) throw new BadRequest("invalid id");
  return v;
};

export const MAX_IMAGES = 12;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
function images(v: unknown): TurnImage[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BadRequest("images expected");
  return v.map((i) => {
    // JPEG files start with FF D8 FF
    if (!isObject(i) || i.media !== "image/jpeg" || typeof i.data !== "string" || i.data.length > 4_000_000 || !i.data.startsWith("/9j/") || !BASE64.test(i.data)) throw new BadRequest("invalid image");
    return { media: "image/jpeg", data: i.data };
  });
}

/** The body comes from a browser: check every field before it reaches a model. */
export function parseAsk(body: unknown): Ask {
  if (!isObject(body) || !isProfile(body.profile)) throw new BadRequest("unknown profile");
  const lang = body.lang === "es" || body.lang === "de" ? body.lang : "en";
  if (!Array.isArray(body.turns) || !body.turns.length || body.turns.length > 400) throw new BadRequest("turns expected");
  const turns = body.turns.map((t): Turn => {
    if (!isObject(t)) throw new BadRequest("invalid turn");
    if (t.role === "user") {
      const list = images(t.images);
      return { role: "user", text: text(t.text), ...(list.length ? { images: list } : {}) };
    }
    if (t.role === "assistant") {
      const calls = (Array.isArray(t.calls) ? t.calls : []).map((c): ToolCall => {
        if (!isObject(c)) throw new BadRequest("invalid call");
        return { id: id(c.id), name: id(c.name), input: isObject(c.input) ? c.input : {} };
      });
      return { role: "assistant", text: text(t.text), calls, ...(Array.isArray(t.raw) ? { raw: t.raw.filter(isObject) } : {}) };
    }
    if (t.role === "tool" && Array.isArray(t.results)) return { role: "tool", results: t.results.map((r) => {
      if (!isObject(r)) throw new BadRequest("invalid result");
      return { id: id(r.id), output: text(r.output), ...(r.failed === true ? { failed: true } : {}) };
    }) };
    throw new BadRequest("unknown role");
  });
  if (turns.reduce((n, t) => n + (t.role === "user" ? t.images?.length ?? 0 : 0), 0) > MAX_IMAGES) throw new BadRequest("too many images");
  // Every tool call needs its result right after it, and the model must have something to answer
  turns.forEach((t, i) => {
    const wanted = t.role === "assistant" ? t.calls.map((c) => c.id).sort().join() : "";
    const next = turns[i + 1];
    const given = next?.role === "tool" ? next.results.map((r) => r.id).sort().join() : "";
    if (t.role === "assistant" && wanted !== given) throw new BadRequest("tool calls and results do not match");
    if (t.role === "tool" && turns[i - 1]?.role !== "assistant") throw new BadRequest("result without a call");
  });
  if (turns[0].role !== "user" || turns[turns.length - 1].role === "assistant") throw new BadRequest("the last turn must come from the person or a tool");
  return { profile: body.profile, lang, turns, last: body.last === true, web: body.web === true };
}
