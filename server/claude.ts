import Anthropic from "@anthropic-ai/sdk";
import { PROFILE_RULES } from "../src/data/profiles";
import { systemPrompt } from "../src/services/chat/prompt";
import { toolSpecs } from "../src/services/chat/toolSpecs";
import type { ToolCall, Turn, WebSource } from "../src/services/chat/types";
import type { Config } from "./config";
import type { Provider } from "./protocol";

type Param = Anthropic.Beta.Messages.BetaMessageParam;
type Block = Anthropic.Beta.Messages.BetaContentBlockParam;

/** Only blocks this app can have received; anything else a browser sends is dropped. */
const REPLAY = new Set(["text", "thinking", "redacted_thinking", "tool_use", "fallback", "server_tool_use", "web_search_tool_result"]);

/** Where a medical answer may look things up. Hospitals, public agencies, societies and databases; no shops, no forums. */
export const TRUSTED = [
  "who.int", "paho.org", "ncbi.nlm.nih.gov", "medlineplus.gov", "nih.gov", "cdc.gov", "fda.gov", "ema.europa.eu", "ecdc.europa.eu", "cochranelibrary.com", "cochrane.org", "nice.org.uk", "sign.ac.uk",
  "minsal.cl", "ispch.cl", "supersalud.gob.cl", "awmf.org", "escardio.org", "acc.org", "heart.org", "rsna.org", "radiologyinfo.org", "acr.org", "esr.org", "radiopaedia.org", "idsociety.org", "diabetesjournals.org", "kdigo.org", "goldcopd.org", "ginasthma.org",
];

/** Pages the search returned, for the list of sources under the answer. */
export function sourcesOf(content: Anthropic.Beta.Messages.BetaContentBlock[]): WebSource[] {
  const cited = new Map<string, WebSource>(), seen = new Map<string, WebSource>();
  for (const b of content) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) seen.set(r.url, { title: r.title, url: r.url });
    if (b.type === "text") for (const c of b.citations ?? []) if (c.type === "web_search_result_location") cited.set(c.url, { title: c.title ?? c.url, url: c.url });
  }
  return [...(cited.size ? cited : seen).values()].slice(0, 12);
}

/** Turns saved in the browser become messages again. Raw blocks go back unchanged, so reasoning stays valid. */
export function toMessages(turns: Turn[]): Param[] {
  return turns.flatMap((t): Param[] => {
    if (t.role === "user") return [{ role: "user", content: t.images?.length ? [...t.images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.media, data: i.data } })), { type: "text" as const, text: t.text }] : t.text }];
    if (t.role === "tool") return [{ role: "user", content: t.results.map((r) => ({ type: "tool_result" as const, tool_use_id: r.id, content: r.output, ...(r.failed ? { is_error: true } : {}) })) }];
    const raw = (Array.isArray(t.raw) ? t.raw : []).filter((b: { type?: string }) => REPLAY.has(b.type ?? "")) as Block[];
    const ids = raw.flatMap((b) => (b.type === "tool_use" ? [b.id] : [])).sort().join();
    if (raw.length && ids === t.calls.map((c) => c.id).sort().join()) return [{ role: "assistant", content: raw }];
    const content: Block[] = [...(t.text.trim() ? [{ type: "text" as const, text: t.text }] : []), ...t.calls.map((c) => ({ type: "tool_use" as const, id: c.id, name: c.name, input: c.input }))];
    return content.length ? [{ role: "assistant", content }] : [];
  });
}

export function claude(config: Config, client = new Anthropic({ maxRetries: 2 })): Provider {
  return async (ask, emit, signal) => {
    const demanding = ask.profile === "clinician" || ask.profile === "researcher";
    const messages = toMessages(ask.turns);
    const content: Anthropic.Beta.Messages.BetaContentBlock[] = [];
    let message: Anthropic.Beta.Messages.BetaMessage;
    for (let round = 0; ; round++) {
      const stream = client.beta.messages.stream({
        model: config.model,
        max_tokens: config.maxTokens,
        system: systemPrompt(ask.profile, ask.lang),
        tools: [
          ...toolSpecs(ask.profile, config.literature).map((s) => ({ name: s.name, description: s.description, input_schema: s.inputSchema, eager_input_streaming: true })),
          ...(ask.web && config.web ? [{ type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 5, allowed_domains: TRUSTED, allowed_callers: ["direct" as const] }] : []),
        ],
        ...(ask.last ? { tool_choice: { type: "none" as const } } : {}),
        messages: content.length ? [...messages, { role: "assistant", content: content as Block[] }] : messages,
        // If a saved conversation no longer matches, its old reasoning is dropped instead of failing the request
        thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
        output_config: { effort: demanding ? "high" : "medium" },
        cache_control: { type: "ephemeral" },
        betas: ["thinking-binding-controls-2026-08-01", ...(config.fallback ? ["server-side-fallback-2026-07-01" as const] : [])],
        ...(config.fallback ? { fallbacks: "default" as const } : {}),
      }, { signal });
      stream.on("text", (delta) => emit({ type: "text", text: delta }));
      message = await stream.finalMessage();
      content.push(...message.content);
      // A long search pauses the turn: sending it back unchanged lets the model go on
      if (message.stop_reason !== "pause_turn" || round >= 4) break;
    }
    const sources = sourcesOf(content);
    const found = sources.length ? { sources } : {};
    const text = content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const allowed = PROFILE_RULES[ask.profile].tools as readonly string[];
    switch (message.stop_reason) {
      case "refusal":
        return emit({ type: "end", stop: "refused", text: "", calls: [] });
      case "schema_enforcement_failed":
      case "server_timeout":
        return emit({ type: "error", code: "failed" });
      case "max_tokens":
      case "model_context_window_exceeded":
        // A tool call cut in half must not run, so only the text is kept
        return emit({ type: "end", stop: "length", text, calls: [], ...found });
      case "tool_use": {
        const calls: ToolCall[] = content.flatMap((b) => (b.type === "tool_use" ? [{ id: b.id, name: allowed.includes(b.name) ? b.name : "unknown", input: b.input }] : []));
        return emit({ type: "end", stop: "tools", text, calls, raw: content, ...found });
      }
      default:
        return emit({ type: "end", stop: "done", text, calls: [], raw: content, ...found });
    }
  };
}

export const claudeError = (e: unknown): "limited" | "failed" =>
  e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503)) ? "limited" : "failed";
