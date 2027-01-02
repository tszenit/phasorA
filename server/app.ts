import { createHash, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import type { ServerEvent } from "../src/services/chat/providers";
import { claude, claudeError } from "./claude";
import { compatible, UpstreamError } from "./compatible";
import { modelProblem, type Config } from "./config";
import { searchLiterature } from "./literature";
import { BadRequest, parseAsk, type Provider } from "./protocol";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
};
const SECURITY = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
const MAX_BODY = 24_000_000;

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** Requests per client in the last minute, kept in memory. */
export function limiter(perMinute: number, now = () => Date.now()) {
  const seen = new Map<string, number[]>();
  return (key: string): boolean => {
    const t = now();
    const recent = (seen.get(key) ?? []).filter((x) => t - x < 60_000);
    if (recent.length >= perMinute) return false;
    recent.push(t);
    seen.set(key, recent);
    if (seen.size > 5000) for (const [k, v] of seen) if (t - v[v.length - 1] > 60_000) seen.delete(k);
    return true;
  };
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const p of req as AsyncIterable<Buffer>) {
    size += p.length;
    if (size > MAX_BODY) throw new BadRequest("the conversation is too long", 413);
    parts.push(p);
  }
  try { return JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { throw new BadRequest("invalid JSON"); }
}

export function createApp(config: Config, log: (line: string) => void = console.error, provider?: Provider): RequestListener {
  const problem = provider ? null : modelProblem(config);
  const ask = provider ?? (problem ? null : config.provider === "claude" ? claude(config) : compatible(config));
  const allow = limiter(config.perMinute);
  let running = 0;

  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(body));
  };
  const client = (req: IncomingMessage) => (config.trustProxy && String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1)?.trim()) || req.socket.remoteAddress || "unknown";
  const authorised = (req: IncomingMessage) => !config.accessCode || same(String(req.headers["x-access-code"] ?? ""), config.accessCode);

  /** Browsers may only call from this site or from the origins named in the configuration, such as the phone app. */
  const originAllowed = (req: IncomingMessage, res: ServerResponse): boolean => {
    const origin = req.headers.origin;
    if (!origin) return true;
    if (config.allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Access-Code");
      res.setHeader("Vary", "Origin");
      return true;
    }
    try { return new URL(origin).host === req.headers.host; } catch { return false; }
  };

  async function chat(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!ask) return json(res, 503, { error: "no model" });
    const body = parseAsk(await readBody(req));
    if (running >= config.maxParallel) return json(res, 429, { error: "busy" });
    running++;
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    const emit = (e: ServerEvent) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(e)}\n\n`); };
    // Comments keep proxies from closing the connection while the model thinks
    const beat = setInterval(() => !res.writableEnded && res.write(": wait\n\n"), 15_000);
    try {
      await ask(body, emit, abort.signal);
    } catch (e) {
      if (!abort.signal.aborted) {
        // The message of an API error can quote the request, so only its kind is logged
        log(`chat failed: ${e instanceof Error ? e.name : "unknown"}${e instanceof UpstreamError ? ` ${e.status}` : ""}${typeof (e as { status?: unknown }).status === "number" ? ` status ${(e as { status: number }).status}` : ""}`);
        emit({ type: "error", code: e instanceof UpstreamError && e.status === 429 ? "limited" : claudeError(e) });
      }
    } finally {
      clearInterval(beat);
      running--;
      res.end();
    }
  }

  async function file(path: string, res: ServerResponse, head: boolean): Promise<void> {
    const safe = normalize(decodeURIComponent(path)).replace(/^[/\\]+/, "") || "index.html";
    const full = join(config.dist, safe);
    const info = full.startsWith(config.dist + sep) ? await stat(full).catch(() => null) : null;
    if (!info?.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return void res.end("Not found");
    }
    res.writeHead(200, { ...SECURITY, ...(config.accessCode ? { "X-Robots-Tag": "noindex" } : {}), "Content-Type": TYPES[extname(full)] ?? "application/octet-stream", "Content-Length": info.size, "Cache-Control": safe.startsWith("assets") ? "public, max-age=31536000, immutable" : "no-cache" });
    if (head) return void res.end();
    createReadStream(full).pipe(res);
  }

  return (req, res) => {
    void (async () => {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (!url.pathname.startsWith("/api/")) return req.method === "GET" || req.method === "HEAD" ? file(url.pathname, res, req.method === "HEAD") : json(res, 405, { error: "method" });
      if (!originAllowed(req, res)) return json(res, 403, { error: "origin" });
      if (req.method === "OPTIONS") { res.writeHead(204); return void res.end(); }
      if (url.pathname === "/api/status" && req.method === "GET") {
        // Trying codes counts against the same limit as using the model
        if (req.headers["x-access-code"] && !allow(client(req))) return json(res, 429, { error: "rate" });
        return json(res, 200, { app: "phasora", model: !!ask, code: !!config.accessCode && !authorised(req), literature: config.literature, web: config.web });
      }
      if (!allow(client(req))) return json(res, 429, { error: "rate" });
      if (!authorised(req)) return json(res, 401, { error: "code" });
      if (url.pathname === "/api/chat" && req.method === "POST") return chat(req, res);
      if (url.pathname === "/api/literature" && req.method === "GET" && config.literature) {
        const q = (url.searchParams.get("q") ?? "").trim().slice(0, 300);
        return q ? json(res, 200, await searchLiterature(config, q, url.searchParams.get("recent") === "1")) : json(res, 400, { error: "query" });
      }
      return json(res, 404, { error: "not found" });
    })().catch((e) => {
      const bad = e instanceof BadRequest || e instanceof URIError;
      if (!bad) log(`request failed: ${e instanceof Error ? e.name : "unknown"}`);
      if (!res.headersSent) json(res, e instanceof BadRequest ? e.status : bad ? 400 : 502, { error: bad ? (e as Error).message : "upstream" });
      else res.end();
    });
  };
}
