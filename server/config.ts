/** Everything the server can be told, read once from the environment. Secrets never reach the browser. */
export interface Config {
  port: number;
  host: string;
  /** "claude" uses the official SDK; "compatible" talks to any /chat/completions server, such as your own model */
  provider: "claude" | "compatible";
  model: string;
  baseUrl: string;
  apiKey: string;
  maxTokens: number;
  /** reasoning_effort for your own model: none, low, medium or high. Empty leaves it to the model server. */
  reasoning: string;
  /** Lets the API retry a declined request on another Claude model. Turn off for models without it. */
  fallback: boolean;
  accessCode: string;
  perMinute: number;
  maxParallel: number;
  trustProxy: boolean;
  allowedOrigins: string[];
  /** Web search. Needs PROVIDER=claude, or OpenRouter, which offers it for any model. Health questions stay on trusted sites. */
  web: boolean;
  literature: boolean;
  literatureUrl: string;
  dist: string;
}

const int = (v: string | undefined, d: number) => (v && /^\d+$/.test(v) ? Number(v) : d);
const on = (v: string | undefined, d: boolean) => (v === undefined || v === "" ? d : !/^(0|false|off|no)$/i.test(v));

/** OpenRouter runs open models and searches the web for them with the same key. */
export const isOpenRouter = (url: string): boolean => { try { return new URL(url).hostname === "openrouter.ai"; } catch { return false; } };

export function readConfig(env: Record<string, string | undefined>, dist: string): Config {
  // An address of your own model is enough to use it
  const provider = env.PROVIDER === "claude" ? "claude" : env.PROVIDER === "compatible" || env.MODEL_BASE_URL ? "compatible" : "claude";
  return {
    port: int(env.PORT, 8787), host: env.HOST || "127.0.0.1", provider,
    model: (env.MODEL ?? "").trim(), baseUrl: (env.MODEL_BASE_URL ?? "").replace(/\/+$/, ""), apiKey: env.MODEL_API_KEY ?? "",
    maxTokens: int(env.MAX_TOKENS, 32_000), fallback: on(env.MODEL_FALLBACK, true), reasoning: /^(none|low|medium|high)$/.test(env.MODEL_REASONING ?? "") ? env.MODEL_REASONING! : "",
    accessCode: env.ACCESS_CODE ?? "", perMinute: int(env.RATE_LIMIT_PER_MINUTE, 30), maxParallel: int(env.MAX_PARALLEL, 8),
    trustProxy: on(env.TRUST_PROXY, false), allowedOrigins: (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    web: (provider === "claude" || isOpenRouter(env.MODEL_BASE_URL ?? "")) && on(env.WEB_SEARCH, true),
    literature: on(env.LITERATURE, true), literatureUrl: env.LITERATURE_URL || "https://www.ebi.ac.uk/europepmc/webservices/rest/search", dist,
  };
}

/** The chat works without a model; this says why the server would report none. */
export function modelProblem(c: Config): string | null {
  if (!c.model) return "MODEL is not set, so the chat uses the local engine";
  if (c.provider === "compatible" && !c.baseUrl) return "PROVIDER=compatible needs MODEL_BASE_URL";
  return null;
}
