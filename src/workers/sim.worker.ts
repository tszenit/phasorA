import { execute, type Job } from "../engines/execute";

let latest = 0;
const yieldChannel = new MessageChannel();
/** Lets queued messages arrive so a newer job can supersede the current one. */
const breathe = () =>
  new Promise<void>((resolve) => {
    yieldChannel.port1.onmessage = () => setTimeout(resolve, 0);
    yieldChannel.port2.postMessage(0);
  });

self.onmessage = async (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  latest = id;
  await breathe();
  if (latest !== id) return;
  try {
    await execute(job, (part) => latest === id && self.postMessage({ id, part }), async () => {
      await breathe();
      return latest !== id;
    });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
