// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp, limiter } from "../server/app";
import { claude, toMessages } from "../server/claude";
import { compatible } from "../server/compatible";
import { readConfig, type Config } from "../server/config";
import { parseAsk, type Provider } from "../server/protocol";
import { withoutThinking } from "../server/thinking";
import { events, type ServerEvent } from "../src/services/chat/providers";

const open: Server[] = [];
const listen = async (h: RequestListener) => {
  const s = createServer(h);
  open.push(s);
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
};
afterAll(() => open.forEach((s) => s.closeAllConnections?.() ?? s.close()));

let dist = "";
beforeAll(async () => {
  const root = await mkdtemp(join(tmpdir(), "phasora-"));
  dist = join(root, "dist");
  await mkdir(dist);
  await writeFile(join(dist, "index.html"), "<!doctype html><title>x</title>");
  await writeFile(join(root, "secret.txt"), "secret");
});
const config = (env: Record<string, string> = {}): Config => readConfig({ MODEL: "test-model", ...env }, dist);
const body = (extra: object = {}) => JSON.stringify({ profile: "student", lang: "en", turns: [{ role: "user", text: "hi" }], ...extra });
const post = (base: string, b = body(), headers: Record<string, string> = {}) => fetch(`${base}/api/chat`, { method: "POST", body: b, headers: { "Content-Type": "application/json", ...headers } });
const collect = async (r: Response) => { const out: ServerEvent[] = []; for await (const e of events(r.body!)) out.push(e); return out; };
const echo: Provider = async (_, emit) => { emit({ type: "text", text: "ok" }); emit({ type: "end", stop: "done", text: "ok", calls: [] }); };

describe("server", () => {
  it("serves the app with security headers and nothing outside it", async () => {
    const base = await listen(createApp(config(), () => undefined, echo));
    const r = await fetch(base);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-security-policy")).toMatch(/default-src 'self'/);
    for (const p of ["/..%2fsecret.txt", "/%2e%2e/secret.txt", "/%2e%2e%2fsecret.txt"]) expect((await fetch(base + p)).status).toBe(404);
    expect((await fetch(`${base}/%E0%A4%A`)).status).toBe(400);
  });
  it("reports whether a model is connected", async () => {
    const base = await listen(createApp(readConfig({}, dist), () => undefined));
    expect(await (await fetch(`${base}/api/status`)).json()).toMatchObject({ app: "phasora", model: false });
    expect((await post(base)).status).toBe(503);
  });
  it("asks for the access code", async () => {
    const base = await listen(createApp(config({ ACCESS_CODE: "abc" }), () => undefined, echo));
    expect(await (await fetch(`${base}/api/status`)).json()).toMatchObject({ code: true });
    expect((await post(base)).status).toBe(401);
    expect((await post(base, body(), { "X-Access-Code": "abd" })).status).toBe(401);
    expect((await collect(await post(base, body(), { "X-Access-Code": "abc" }))).at(-1)).toMatchObject({ type: "end", text: "ok" });
  });
  it("rejects other origins, malformed conversations and floods", async () => {
    const base = await listen(createApp(config({ RATE_LIMIT_PER_MINUTE: "4" }), () => undefined, echo));
    expect((await post(base, body(), { Origin: "https://evil.example" })).status).toBe(403);
    expect((await post(base, "{")).status).toBe(400);
    expect((await post(base, body({ profile: "admin" }))).status).toBe(400);
    expect((await post(base, body({ turns: [{ role: "system", text: "x" }] }))).status).toBe(400);
    expect((await post(base)).status).toBe(200);
    expect((await post(base)).status).toBe(429);
  });
  it("limits by minute and recovers", () => {
    let t = 0;
    const allow = limiter(2, () => t);
    expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
    t = 61_000;
    expect(allow("a")).toBe(true);
  });
  it("needs matching tool calls and results", () => {
    const call = { role: "assistant", text: "", calls: [{ id: "t1", name: "simulate", input: {} }] };
    expect(() => parseAsk({ profile: "student", turns: [{ role: "user", text: "a" }, call] })).toThrow();
    expect(() => parseAsk({ profile: "student", turns: [{ role: "user", text: "a" }, call, { role: "tool", results: [{ id: "t2", output: "" }] }] })).toThrow();
    expect(parseAsk({ profile: "student", turns: [{ role: "user", text: "a" }, call, { role: "tool", results: [{ id: "t1", output: "x" }] }] }).turns).toHaveLength(3);
  });
  it("does not leak details of a failure", async () => {
    const lines: string[] = [];
    const base = await listen(createApp(config(), (l) => lines.push(l), async () => { throw new Error("patient secret"); }));
    expect(await collect(await post(base))).toEqual([{ type: "error", code: "failed" }]);
    expect(lines.join()).not.toMatch(/secret/);
  });
});

describe("Claude adapter", () => {
  const sse = (list: object[]) => list.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
  const message = (blocks: object[], stop: string) => sse([
    { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "test-model", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } },
    ...blocks.flatMap((b, index) => {
      const x = b as { type: string; text?: string; input?: object; thinking?: string; signature?: string };
      const start = x.type === "text" ? { ...x, text: "" } : x.type === "tool_use" ? { ...x, input: {} } : { ...x, thinking: "", signature: "" };
      const delta = x.type === "text" ? { type: "text_delta", text: x.text } : x.type === "tool_use" ? { type: "input_json_delta", partial_json: JSON.stringify(x.input) } : { type: "signature_delta", signature: x.signature };
      return [{ type: "content_block_start", index, content_block: start }, { type: "content_block_delta", index, delta }, { type: "content_block_stop", index }];
    }),
    { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 5 } }, { type: "message_stop" },
  ]);
  const run = async (reply: string, status = 200) => {
    let seen: { headers: Record<string, unknown>; body: Record<string, unknown> } | null = null;
    const upstream = await listen((req, res) => {
      let raw = "";
      req.on("data", (d) => (raw += d)).on("end", () => {
        seen = { headers: req.headers, body: JSON.parse(raw) };
        res.writeHead(status, { "Content-Type": status === 200 ? "text/event-stream" : "application/json" });
        res.end(reply);
      });
    });
    const base = await listen(createApp(config(), () => undefined, claude(config(), new Anthropic({ apiKey: "test", baseURL: upstream, maxRetries: 0 }))));
    return { out: await collect(await post(base)), seen: seen! as { headers: Record<string, unknown>; body: Record<string, unknown> } };
  };
  const tool = { type: "tool_use", id: "toolu_1", name: "simulate", input: { discipline: "mri" } };

  it("passes pictures, searches only trusted sites and goes on after a pause", async () => {
    const bodies: { tools: { type?: string; allowed_domains?: string[] }[]; messages: { role: string; content: { type: string }[] }[] }[] = [];
    const search = [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "x" } }, { type: "web_search_tool_result", tool_use_id: "s1", content: [{ type: "web_search_result", url: "https://www.who.int/a", title: "WHO", encrypted_content: "e" }] }];
    const whole = (blocks: object[], stop: string) => sse([
      { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "test-model", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } },
      ...blocks.flatMap((content_block, index) => [{ type: "content_block_start", index, content_block }, { type: "content_block_stop", index }]),
      { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 5 } }, { type: "message_stop" },
    ]);
    const upstream = await listen((req, res) => {
      let raw = "";
      req.on("data", (d) => (raw += d)).on("end", () => {
        bodies.push(JSON.parse(raw));
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.end(bodies.length === 1 ? whole(search, "pause_turn") : message([{ type: "text", text: "Done." }], "end_turn"));
      });
    });
    const base = await listen(createApp(config(), () => undefined, claude(config(), new Anthropic({ apiKey: "test", baseURL: upstream, maxRetries: 0 }))));
    const out = await collect(await post(base, body({ web: true, turns: [{ role: "user", text: "look", images: [{ media: "image/jpeg", data: Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64") }] }] })));
    expect(bodies).toHaveLength(2);
    expect(bodies[0].tools.find((t) => t.type?.startsWith("web_search"))?.allowed_domains).toContain("who.int");
    expect(bodies[0].messages[0].content.map((b) => b.type)).toEqual(["image", "text"]);
    expect(bodies[1].messages.at(-1)).toMatchObject({ role: "assistant", content: [{ type: "server_tool_use" }, { type: "web_search_tool_result" }] });
    expect(out.at(-1)).toMatchObject({ type: "end", stop: "done", text: "Done.", sources: [{ url: "https://www.who.int/a" }] });
  });
  it("searches the web only when the person and the server allow it", async () => {
    expect(readConfig({ MODEL: "m", WEB_SEARCH: "off" }, dist).web).toBe(false);
    expect(readConfig({ MODEL: "m", PROVIDER: "compatible", MODEL_BASE_URL: "http://127.0.0.1:1" }, dist).web).toBe(false);
    const { seen } = await run(message([{ type: "text", text: "a" }], "end_turn"));
    expect(JSON.stringify(seen.body.tools)).not.toMatch(/web_search/);
  });
  it("rejects anything that is not a JPEG picture, and conversations that are too large", async () => {
    const base = await listen(createApp(config(), () => undefined, echo));
    expect((await post(base, body({ turns: [{ role: "user", text: "x", images: [{ media: "image/jpeg", data: "PHN2Zz4=" }] }] }))).status).toBe(400);
    expect((await post(base, body({ turns: [{ role: "user", text: "x".repeat(25_000_000) }] }))).status).toBe(413);
  });
  it("streams text and returns raw blocks for an exact replay", async () => {
    const thinking = { type: "thinking", thinking: "", signature: "sig" };
    const { out, seen } = await run(message([thinking, { type: "text", text: "Let me check." }, tool], "tool_use"));
    expect(out[0]).toEqual({ type: "text", text: "Let me check." });
    const end = out.at(-1) as Extract<ServerEvent, { type: "end" }>;
    expect(end).toMatchObject({ stop: "tools", calls: [{ id: "toolu_1", name: "simulate", input: { discipline: "mri" } }] });
    const replay = toMessages([{ role: "user", text: "hi" }, { role: "assistant", text: end.text, calls: end.calls, raw: end.raw }, { role: "tool", results: [{ id: "toolu_1", output: "{}" }] }]);
    expect(replay[1].content).toEqual(end.raw);
    expect(seen.body).toMatchObject({ stream: true, thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } }, fallbacks: "default", output_config: { effort: "medium" } });
    expect(String(seen.headers["anthropic-beta"])).toMatch(/server-side-fallback-2026-07-01/);
    expect((seen.body.tools as { name: string }[]).map((t) => t.name)).toContain("simulate");
    expect(seen.body.system).toMatch(/PhasorA/);
  });
  it("never runs a tool from a truncated answer, and reports refusals", async () => {
    expect((await run(message([{ type: "text", text: "Half" }, tool], "max_tokens"))).out.at(-1)).toEqual({ type: "end", stop: "length", text: "Half", calls: [] });
    expect((await run(message([], "refusal"))).out.at(-1)).toMatchObject({ stop: "refused" });
  });
  it("maps rate limits", async () => {
    expect((await run(JSON.stringify({ type: "error", error: { type: "rate_limit_error", message: "x" } }), 429)).out).toEqual([{ type: "error", code: "limited" }]);
  });
  it("drops blocks a browser should not send", () => {
    const m = toMessages([{ role: "assistant", text: "a", calls: [], raw: [{ type: "text", text: "a" }, { type: "document", source: {} }] }]);
    expect(m[0].content).toEqual([{ type: "text", text: "a" }]);
  });
});

describe("compatible adapter and literature", () => {
  it("talks to any chat-completions server", async () => {
    const chunk = (delta: object, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finish }] })}\n\n`;
    let sent: Record<string, unknown> = {};
    const upstream = await listen((req, res) => {
      let raw = "";
      req.on("data", (d) => (raw += d)).on("end", () => {
        sent = JSON.parse(raw);
        res.end(chunk({ content: "Hi" }) + chunk({ tool_calls: [{ index: 0, id: "c1", function: { name: "simulate", arguments: '{"disc' } }] }) + chunk({ tool_calls: [{ index: 0, function: { arguments: 'ipline":"lung"}' } }] }) + chunk({}, "tool_calls") + "data: [DONE]\n\n");
      });
    });
    const c = config({ PROVIDER: "compatible", MODEL_BASE_URL: `${upstream}/v1/` });
    const base = await listen(createApp(c, () => undefined, compatible(c)));
    expect((await collect(await post(base))).at(-1)).toEqual({ type: "end", stop: "tools", text: "Hi", calls: [{ id: "c1", name: "simulate", input: { discipline: "lung" } }] });
    expect((sent.messages as { role: string }[]).map((m) => m.role)).toEqual(["system", "user"]);
  });
  it("searches through OpenRouter for any model, and only on hosts that keep nothing", async () => {
    const c = config({ PROVIDER: "compatible", MODEL_BASE_URL: "https://openrouter.ai/api/v1" });
    expect(c.web).toBe(true);
    expect(readConfig({ MODEL: "m", MODEL_BASE_URL: "https://openrouter.ai.evil.example/v1" }, dist).web).toBe(false);
    interface Sent { tools: { type: string; parameters?: { allowed_domains?: string[] } }[]; provider: object }
    const ask = async (text: string, web: boolean) => {
      let sent: Sent | null = null;
      const reply = [{ content: "It rained." }, { annotations: [{ type: "url_citation", url_citation: { url: "https://example.org/a", title: "A", content: "DOI: https://doi.org/10.1000/abc123 and https://example.org/b" } }, { type: "url_citation", url_citation: { url: "javascript:x", title: "B" } }] }]
        .map((delta) => `data: ${JSON.stringify({ choices: [{ delta, finish_reason: null }] })}\n\n`).join("") + `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`;
      const events: ServerEvent[] = [];
      await compatible(c, (async (_: unknown, init: RequestInit) => { sent = JSON.parse(String(init.body)) as Sent; return new Response(reply); }) as typeof fetch)(parseAsk({ profile: "patient", lang: "es", web, turns: [{ role: "user", text }] }), (e) => events.push(e), new AbortController().signal);
      return { sent: sent! as Sent, end: events.at(-1), search: (sent! as Sent).tools.find((t) => t.type === "openrouter:web_search") };
    };
    const open = await ask("¿Quién ganó el partido de ayer?\n\n<app_context>\nexamen de sangre\n</app_context>", true);
    expect(open.search?.parameters?.allowed_domains).toBeUndefined();
    expect(open.end).toMatchObject({ stop: "done", sources: [{ url: "https://example.org/a", title: "A", ids: ["10.1000/abc123"] }] });
    expect(open.sent.provider).toEqual({ zdr: true, data_collection: "deny" });
    expect((await ask("últimos estudios sobre ibuprofeno", true)).search?.parameters?.allowed_domains).toContain("who.int");
    expect((await ask("hola", false)).search).toBeUndefined();
  });
  it("hides draft reasoning, also when a tag arrives in pieces", () => {
    const read = (pieces: string[]) => { const c = withoutThinking(); return pieces.map(c.push).join("") + c.end(); };
    expect(read(["<th", "ink>maybe flu", "</thi", "nk>\n\nDo you ", "have a stiff neck?"])).toBe("Do you have a stiff neck?");
    expect(read(["a < b and ", "x<", "y"])).toBe("a < b and x<y");
    expect(read(["<think>cut off"])).toBe("");
  });
  it("uses an own model as soon as it has an address", () => {
    expect(readConfig({ MODEL: "m", MODEL_BASE_URL: "http://127.0.0.1:1", MODEL_REASONING: "none" }, dist)).toMatchObject({ provider: "compatible", reasoning: "none", web: false });
    expect(readConfig({ MODEL: "m", MODEL_REASONING: "a lot" }, dist)).toMatchObject({ provider: "claude", reasoning: "" });
  });
  it("cleans literature results", async () => {
    let asked = "";
    const upstream = await listen((req, res) => {
      asked = new URL(req.url!, "http://x").searchParams.get("query") ?? "";
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ resultList: { result: [{ id: "1", source: "MED", title: "<i>Low</i>-field MRI", authorString: "A B", pubYear: "2025", doi: "10.1/x", abstractText: "<p>Text</p>" }, { id: "PPR9", source: "PPR", title: "Draft" }, { title: "no id" }] } }));
    });
    const base = await listen(createApp(config({ LITERATURE_URL: upstream }), () => undefined, echo));
    const r = await (await fetch(`${base}/api/literature?q=low+field&recent=1`)).json();
    expect(asked).toMatch(/PUB_YEAR/);
    expect(r.papers).toEqual([{ title: "Low-field MRI", authors: "A B", year: "2025", journal: "", url: "https://doi.org/10.1/x", preprint: false }, { title: "Draft", authors: "", year: "", journal: "", url: "https://europepmc.org/article/PPR/PPR9", preprint: true }]);
    expect(r.abstracts[0]).toBe("Text");
  });
});
