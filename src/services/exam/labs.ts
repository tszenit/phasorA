export type Flag = "low" | "high" | "in" | "unknown";
export interface LabRow {
  name: string;
  /** As printed. A dot can mean thousands or decimals, so the text is what gets shown. */
  value: string;
  unit: string;
  range: string;
  flag: Flag;
}

const NUM = String.raw`\d+(?:[.,]\d+)*`;
const RANGES = [
  { re: new RegExp(String.raw`[\[(]?\s*(${NUM})\s*(?:-|–|—|a|to|bis)\s*(${NUM})\s*[\])]?`, "giu"), read: (m: RegExpMatchArray) => ({ low: m[1], high: m[2] }) },
  { re: new RegExp(String.raw`(?:<|≤|<=|\bhasta|\bmenor (?:a|de|que)|\bup to|\bless than|\bbis)\s*=?\s*(${NUM})`, "giu"), read: (m: RegExpMatchArray) => ({ low: null, high: m[1] }) },
  { re: new RegExp(String.raw`(?:>|≥|>=|\bmayor (?:a|de|que)|\bmore than|\bat least|\bdesde|\bab)\s*=?\s*(${NUM})`, "giu"), read: (m: RegExpMatchArray) => ({ low: m[1], high: null }) },
] as const;
const NOT_A_TEST = /^(edad|age|alter|fecha|date|datum|hora|time|p[aá]g|page|seite|folio|orden|tel|fono|sexo|sex|rut|toma|recep|muestra|impres|valid|informe n)/i;

/** Both readings of a printed number: "4.500" is four and a half or four thousand five hundred. */
export function readings(raw: string): number[] {
  const thousands = /^\d{1,3}(?:[.,]\d{3})+$/.test(raw);
  const both = /[.,].*[.,]/.test(raw);
  const last = Math.max(raw.lastIndexOf("."), raw.lastIndexOf(","));
  const decimal = both && thousands ? Number(raw.replace(/[.,]/g, "")) : last < 0 ? Number(raw) : Number(`${raw.slice(0, last).replace(/[.,]/g, "")}.${raw.slice(last + 1)}`);
  return thousands && !both ? [decimal, Number(raw.replace(/[.,]/g, ""))] : [decimal];
}

/** Compares with the printed range. When the two readings of a number disagree it says so instead of guessing. */
export function flagOf(value: string, low: string | null, high: string | null): Flag {
  if (low === null && high === null) return "unknown";
  const seen = new Set<Flag>();
  // One report writes numbers one way, so value and limits are read alike
  for (const way of [0, 1]) {
    const at = (s: string | null) => { if (s === null) return null; const r = readings(s); return r[way] ?? r[0]; };
    const v = at(value)!, lo = at(low), hi = at(high);
    if (![v, lo ?? 0, hi ?? 0].every(Number.isFinite) || (lo !== null && hi !== null && lo >= hi)) return "unknown";
    seen.add(lo !== null && v < lo ? "low" : hi !== null && v > hi ? "high" : "in");
  }
  return seen.size === 1 ? [...seen][0] : "unknown";
}

function readLine(line: string): LabRow | null {
  const hits = RANGES.flatMap(({ re, read }) => {
    for (const m of line.matchAll(re)) {
      // The range comes after the value: a name such as "Omega 3-6" is not one
      if (!new RegExp(NUM).test(line.slice(0, m.index).replace(/\p{L}[\p{L}\d]*/gu, " "))) continue;
      return [{ at: m.index, end: m.index + m[0].length, ...read(m), text: m[0].trim() }];
    }
    return [];
  });
  const found = hits[0]; // two-sided ranges come first in the list
  if (!found) return null;
  const before = line.slice(0, found.at);
  const values = [...before.matchAll(new RegExp(String.raw`(?<![\p{L}\d.,/^-])(${NUM})(?![\p{L}\d]|[.,/]\d)`, "gu"))];
  const v = values.find((m) => /\p{L}{2,}|^\p{L}{1,3}\d?\s/u.test(before.slice(0, m.index)));
  if (!v) return null;
  const name = before.slice(0, v.index).replace(/[.:_\s*]+$/u, "").replace(/\s{2,}/g, " ").trim();
  if (name.length > 60 || NOT_A_TEST.test(name) || !/\p{L}/u.test(name)) return null;
  const clean = (s: string) => s.replace(/[*[\]()↑↓]/g, " ").replace(/(^|\s)(H|L|A|B|N|alto|bajo|high|low|normal|valor|ref\S*|rango|deseable\S*|[oó]ptimo\S*|v\.?r\.?)(?=\s|:|$)/giu, " ").replace(/:/g, " ").trim().split(/\s+/)[0] ?? "";
  const unit = clean(before.slice(v.index + v[0].length)) || clean(line.slice(found.end));
  return { name, value: v[1], unit: /^[\p{L}%µμ/°^\d.×x*]+$/u.test(unit) ? unit : "", range: found.text.replace(/^[[(]\s*|\s*[\])]$/g, ""), flag: flagOf(v[1], found.low, found.high) };
}

/** Finds results with a printed reference range, line by line. Nothing is estimated: without a range there is no verdict. */
export function readLabs(text: string): LabRow[] {
  const out: LabRow[] = [];
  for (const line of text.split("\n")) {
    if (line.length > 220) continue;
    const row = readLine(line);
    if (row && !out.some((r) => r.name === row.name && r.value === row.value)) out.push(row);
  }
  return out.slice(0, 120);
}

/** Is this number really printed in the document? */
export function printed(value: string, document: string): boolean {
  const wanted = readings(value.replace(/[^\d.,]/g, ""));
  if (!wanted.length || wanted.some(Number.isNaN)) return false;
  return (document.match(new RegExp(NUM, "g")) ?? []).some((n) => readings(n).some((r) => wanted.includes(r)));
}
