import Anthropic from "@anthropic-ai/sdk";
import { PROFILE_RULES } from "../src/data/profiles";
import { systemPrompt } from "../src/services/chat/prompt";
import { toolSpecs } from "../src/services/chat/toolSpecs";
import type { ToolCall, Turn } from "../src/services/chat/types";
import type { Config } from "./config";
import type { Provider } from "./protocol";

type Param = Anthropic.Beta.Messages.BetaMessageParam;
type Block = Anthropic.Beta.Messages.BetaContentBlockParam;

/** Only blocks this app can have received; anything else a browser sends is dropped. */
const REPLAY = new Set(["text", "thinking", "redacted_thinking", "tool_use", "fallback"]);

/** Turns saved in the browser become messages again. Raw blocks go back unchanged, so reasoning stays valid. */
export function toMessages(turns: Turn[]): Param[] {
  return turns.flatMap((t): Param[] => {
    if (t.role === "user") return [{ role: "user", content: t.text }];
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
    const stream = client.beta.messages.stream({
      model: config.model,
      max_tokens: config.maxTokens,
      system: systemPrompt(ask.profile, ask.lang),
      tools: toolSpecs(ask.profile, config.literature).map((s) => ({ name: s.name, description: s.description, input_schema: s.inputSchema, eager_input_streaming: true })),
      ...(ask.last ? { tool_choice: { type: "none" as const } } : {}),
      messages: toMessages(ask.turns),
      // If a saved conversation no longer matches, its old reasoning is dropped instead of failing the request
      thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
      output_config: { effort: demanding ? "high" : "medium" },
      cache_control: { type: "ephemeral" },
      betas: ["thinking-binding-controls-2026-08-01", ...(config.fallback ? ["server-side-fallback-2026-07-01" as const] : [])],
      ...(config.fallback ? { fallbacks: "default" as const } : {}),
    }, { signal });
    stream.on("text", (delta) => emit({ type: "text", text: delta }));
    const message = await stream.finalMessage();
    const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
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
        return emit({ type: "end", stop: "length", text, calls: [] });
      case "tool_use": {
        const calls: ToolCall[] = message.content.flatMap((b) => (b.type === "tool_use" ? [{ id: b.id, name: allowed.includes(b.name) ? b.name : "unknown", input: b.input }] : []));
        return emit({ type: "end", stop: "tools", text, calls, raw: message.content });
      }
      default:
        return emit({ type: "end", stop: "done", text, calls: [], raw: message.content });
    }
  };
}

export const claudeError = (e: unknown): "limited" | "failed" =>
  e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503)) ? "limited" : "failed";
