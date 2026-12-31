import { useEffect, useMemo, useState } from "react";
import type { Job, Part } from "../engines/execute";
import { createRunner } from "./simulation";

export type PartOf<T extends Part["type"]> = Extract<Part, { type: T }>;
export type Parts = { [K in Exclude<Part["type"], "image">]?: PartOf<K> } & { images: PartOf<"image">[] };

const runner = createRunner();

/** Runs jobs one after another outside the Lab; results stay visible until newer ones replace them. */
export function useSweep(jobs: Job[]): { parts: (Parts | undefined)[]; busy: boolean } {
  const key = JSON.stringify(jobs);
  const stable = useMemo(() => jobs, [key]);
  const [parts, setParts] = useState<(Parts | undefined)[]>([]);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let live = true;
    setBusy(true);
    const run = (i: number) => {
      if (!live) return;
      if (i >= stable.length) return setBusy(false);
      const next: Parts = { images: [] };
      runner.run(
        stable[i],
        (part) => {
          if (!live) return;
          if (part.type === "image") next.images.push(part);
          else (next as unknown as Record<string, Part>)[part.type] = part;
          if (part.type === "done") {
            setParts((old) => stable.map((_, k) => (k === i ? next : old[k])));
            run(i + 1);
          }
        },
        () => live && run(i + 1),
      );
    };
    const wait = setTimeout(() => run(0), 80);
    return () => { live = false; clearTimeout(wait); };
  }, [stable]);
  return { parts, busy };
}

export function useSandbox(job: Job): { parts: Parts | undefined; busy: boolean } {
  const { parts, busy } = useSweep([job]);
  return { parts: parts[0], busy };
}
