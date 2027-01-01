import { systemPrompt } from "../src/services/chat/prompt";
import { toolSpecs } from "../src/services/chat/toolSpecs";
import { references } from "../src/services/chat/audit";
import { isMedical } from "../src/services/chat/skills";
import type { ToolCall, Turn, WebSource } from "../src/services/chat/types";
import { isOpenRouter, type Config } from "./config";
import type { Provider } from "./protocol";
import { withoutThinking } from "./thinking";
import { TRUSTED } from "./trusted";

export class UpstreamError extends Error {
  constructor(readonly status: number) { super(`The model server answered ${status}`); }
}

interface Annotation { type?: string; url_citation?: { url?: string; title?: string; content?: string } }
interface Delta { annotations?: Annotation[]; content?: string | null; tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[] }

const toMessages = (turns: Turn[]) => turns.flatMap((t): object[] => {
  if (t.role === "user") return [{ role: "user", content: t.images?.length ? [...t.images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.media};base64,${i.data}` } })), { type: "text", text: t.text }] : t.text }];
  if (t.role === "tool") return t.results.map((r) => ({ role: "tool", tool_call_id: r.id, content: r.output }));
  return [{ role: "assistant", content: t.text || null, ...(t.calls.length ? { tool_calls: t.calls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: JSON.stringify(c.input) } })) } : {}) }];
});

/** Health questions, and anything asked about an attached exam, are searched on trusted sites only. The notes the app adds do not count. */
export function staysMedical(turns: Turn[]): boolean {
  const t = turns.findLast((x) => x.role === "user");
  if (t?.role !== "user") return false;
  return !!t.images?.length || t.text.includes("<attached_") || isMedical(t.text.split(/\n\n<(?:speciality|app_context|safety_screen|symptom_check)\b/)[0]);
}

/** OpenRouter runs this search itself. Its cost is per search, so the number of searches is capped. */
const webSearch = (medical: boolean) => ({
  type: "openrouter:web_search",
  parameters: { engine: "exa", max_results: 5, max_total_results: 10, ...(medical ? { allowed_domains: TRUSTED } : {}) },
});

/** Any server with a /chat/completions endpoint: the way to plug in an open or self-trained medical model. */
export const compatible = (config: Config, send: typeof fetch = fetch): Provider => async (ask, emit, signal) => {
  const router = isOpenRouter(config.baseUrl);
  const r = await send(`${config.baseUrl}/chat/completions`, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
    body: JSON.stringify({
      model: config.model, stream: true, max_tokens: config.maxTokens,
      messages: [{ role: "system", content: systemPrompt(ask.profile, ask.lang) }, ...toMessages(ask.turns)],
      tools: [
        ...toolSpecs(ask.profile, config.literature).map((s) => ({ type: "function", function: { name: s.name, description: s.description, parameters: s.inputSchema } })),
        ...(router && config.web && ask.web && !ask.last ? [webSearch(staysMedical(ask.turns))] : []),
      ],
      // Only hosts that neither keep nor train on what people write
      ...(router ? { provider: { zdr: true, data_collection: "deny" } } : {}),
      ...(ask.last ? { tool_choice: "none" } : {}),
      ...(config.reasoning ? { reasoning_effort: config.reasoning } : {}),
    }),
  });
  if (!r.ok || !r.body) throw new UpstreamError(r.status);
  let text = "", buffer = "", finish = "";
  const calls: { id: string; name: string; args: string }[] = [];
  const sources = new Map<string, WebSource>();
  const decoder = new TextDecoder();
  const clean = withoutThinking();
  const say = (piece: string) => { if (piece) { text += piece; emit({ type: "text", text: piece }); } };
  for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const data = line.startsWith("data:") ? line.slice(5).trim() : "";
      if (!data || data === "[DONE]") continue;
      const choice = (JSON.parse(data) as { choices?: { delta?: Delta; finish_reason?: string | null }[] }).choices?.[0];
      if (choice?.finish_reason) finish = choice.finish_reason;
      if (choice?.delta?.content) say(clean.push(choice.delta.content));
      for (const a of choice?.delta?.annotations ?? []) { const s = a.url_citation; if (s?.url && /^https?:\/\//.test(s.url)) { const ids = references(s.content ?? "").filter((id) => !id.startsWith("http")).slice(0, 5); sources.set(s.url, { url: s.url, title: s.title || s.url, ...(ids.length ? { ids } : {}) }); } }
      for (const c of choice?.delta?.tool_calls ?? []) {
        const at = (calls[c.index] ??= { id: "", name: "", args: "" });
        if (c.id) at.id = c.id;
        if (c.function?.name) at.name += c.function.name;
        at.args += c.function?.arguments ?? "";
      }
    }
  }
  if (!finish) throw new UpstreamError(502);
  say(clean.end());
  const found = sources.size ? { sources: [...sources.values()] } : {};
  if (finish === "length") return emit({ type: "end", stop: "length", text, calls: [], ...found });
  if (finish === "content_filter") return emit({ type: "end", stop: "refused", text: "", calls: [] });
  const list = calls.filter(Boolean).map((c, i): ToolCall => {
    let input: unknown = {};
    try { input = JSON.parse(c.args || "{}"); } catch { /* the tool reports what is missing and the model tries again */ }
    return { id: /^[\w-]{1,128}$/.test(c.id) ? c.id : `call-${Date.now()}-${i}`, name: c.name, input };
  });
  emit({ type: "end", stop: list.length ? "tools" : "done", text, calls: list, ...found });
};
