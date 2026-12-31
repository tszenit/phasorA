import type { Job, Part } from "../engines/execute";

export interface Runner {
  /** Starts a job and drops whatever this runner was doing before. */
  run(job: Job, onPart: (part: Part) => void, onError: (message: string) => void): void;
  readonly threaded: () => boolean;
}

type Reply = { id: number; part?: Part; error?: string };

/** One runner per surface: the lab and the lesson sandbox never cancel each other. */
export function createRunner(): Runner {
  let worker: Worker | null | undefined;
  let id = 0;
  let current: { onPart: (p: Part) => void; onError: (m: string) => void; job: Job } | null = null;

  const inline = (mine: number, job: Job) => {
    const stale = async () => {
      await new Promise((r) => setTimeout(r, 0));
      return mine !== id;
    };
    setTimeout(async () => {
      if (mine !== id) return;
      try {
        const { execute } = await import("../engines/execute");
        await execute(job, (p) => mine === id && current?.onPart(p), stale);
      } catch (e) {
        if (mine === id) current?.onError(e instanceof Error ? e.message : String(e));
      }
    }, 0);
  };

  const start = (): Worker | null => {
    try {
      const w = new Worker(new URL("../workers/sim.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Reply>) => {
        if (e.data.id !== id || !current) return;
        if (e.data.part) current.onPart(e.data.part);
        else if (e.data.error) current.onError(e.data.error);
      };
      // Some hosts block workers: fall back to the main thread and replay the pending job
      w.onerror = () => {
        w.terminate();
        worker = null;
        if (current) inline(id, current.job);
      };
      return w;
    } catch {
      return null;
    }
  };

  return {
    threaded: () => worker !== null,
    run(job, onPart, onError) {
      id++;
      current = { onPart, onError, job };
      if (worker === undefined) worker = start();
      if (worker) worker.postMessage({ id, job });
      else inline(id, job);
    },
  };
}
