import type { Job, Part } from "../engines/execute";
import { createRunner } from "./simulation";
import type { Parts } from "./sandbox";

/**
 * Queue with memory for the chat: tools and cards ask for the same deterministic jobs,
 * so a card shown after its tool ran, or after reopening a conversation, costs one run at most.
 */
const runner = createRunner();
const cache = new Map<string, Promise<Parts>>();
const KEEP = 24;
let tail: Promise<unknown> = Promise.resolve();

const solve = (job: Job): Promise<Parts> => new Promise((resolve, reject) => {
  const out: Parts = { images: [] };
  runner.run(job, (part) => {
    if (part.type === "image") out.images.push(part);
    else (out as unknown as Record<string, Part>)[part.type] = part;
    if (part.type === "done") resolve(out);
  }, (message) => reject(new Error(message)));
});

export function runJob(job: Job): Promise<Parts> {
  const key = JSON.stringify(job);
  const known = cache.get(key);
  if (known) {
    cache.delete(key);
    cache.set(key, known);
    return known;
  }
  const next = tail.catch(() => undefined).then(() => solve(job));
  tail = next;
  cache.set(key, next);
  next.catch(() => cache.delete(key));
  if (cache.size > KEEP) cache.delete(cache.keys().next().value as string);
  return next;
}
