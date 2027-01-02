import { afterEach, describe, expect, it, vi } from "vitest";
import { findServer } from "../src/services/chat/providers";

const up = () => new Response(JSON.stringify({ app: "phasora", model: true, code: true, literature: true, web: true }), { headers: { "Content-Type": "application/json" } });
const timeout = () => Promise.reject(new DOMException("slow", "TimeoutError"));

describe("a server that was asleep", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answers = (...list: (() => Response | Promise<Response>)[]) => {
    const fetch = vi.fn(async () => (list.length > 1 ? list.shift()! : list[0])());
    vi.stubGlobal("location", { protocol: "https:" });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  it("waits for it and says so", async () => {
    answers(timeout, () => new Response("", { status: 502 }), up);
    const waking = vi.fn();
    expect(await findServer(waking, 1000, 1)).toMatchObject({ model: true, code: true });
    expect(waking).toHaveBeenCalledTimes(2);
  });
  it("gives up when its time is over", async () => {
    answers(timeout);
    expect(await findServer(undefined, 30, 5)).toBeNull();
  });
  it("does not wait where there is no server or no network", async () => {
    const missing = answers(() => new Response("", { status: 404 }));
    expect(await findServer()).toBeNull();
    expect(missing).toHaveBeenCalledTimes(1);
    const offline = answers(() => Promise.reject(new TypeError("offline")));
    expect(await findServer()).toBeNull();
    expect(offline).toHaveBeenCalledTimes(1);
  });
});
