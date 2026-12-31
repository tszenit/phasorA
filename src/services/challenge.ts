import bench from "../data/bench.json";
import { FAULTS, type BenchCase, type Diagnosis } from "../engines/mri/bench";
import { Rng } from "../engines/shared/rng";

export interface Challenge { item: BenchCase; options: Diagnosis[] }

const CASES = bench.cases as unknown as BenchCase[];
/** Same faults seen from two sides would make two answers defensible, so they are never offered together. */
const TWINS: Partial<Record<Diagnosis, Diagnosis[]>> = { noise: ["lambda_low"], lambda_low: ["noise", "aliasing"], aliasing: ["lambda_low"], flip: ["te"], te: ["flip"], lambda_high: ["matrix"], matrix: ["lambda_high"] };

export const dayNumber = (now = Date.now()): number => Math.floor(now / 86_400_000);

/** Everyone gets the same sequence on the same day. */
export function challenge(day: number, turn: number): Challenge {
  const seeded = new Rng(day * 131 + turn);
  const r = () => seeded.next();
  // A stride coprime with the number of cases visits all of them before repeating
  const item = CASES[(day * 37 + turn * 17) % CASES.length];
  const pool = FAULTS.filter((f) => f !== item.diagnosis && !TWINS[item.diagnosis]?.includes(f));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const options: Diagnosis[] = item.diagnosis === "none" ? ["none", ...pool.slice(0, 3)] : r() < 0.5 ? [item.diagnosis, "none", ...pool.slice(0, 2)] : [item.diagnosis, ...pool.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return { item, options };
}
