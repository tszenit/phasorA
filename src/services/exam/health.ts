import { openZip } from "./zip";

/** Daily figures from a watch or a phone. Kept as printed by the device: nothing is corrected. */
export const HEALTH = ["resting", "hrv", "steps", "sleep", "oxygen", "breaths", "heart", "systolic", "diastolic", "weight"] as const;
export type HealthId = (typeof HEALTH)[number];
export interface HealthDay { date: string; v: Partial<Record<HealthId, number>> }
export interface HealthData { days: HealthDay[]; source: "apple" | "table" | "sample"; imported: number }

export const HEALTH_UNIT: Record<HealthId, { unit: string; digits: number }> = {
  resting: { unit: "/min", digits: 0 }, hrv: { unit: "ms", digits: 0 }, steps: { unit: "", digits: 0 }, sleep: { unit: "h", digits: 1 }, oxygen: { unit: "%", digits: 0 }, breaths: { unit: "/min", digits: 1 },
  heart: { unit: "/min", digits: 0 }, systolic: { unit: "mmHg", digits: 0 }, diastolic: { unit: "mmHg", digits: 0 }, weight: { unit: "kg", digits: 1 },
};
/** What a body can show. Anything outside is an error of the device or of the file. */
const POSSIBLE: Record<HealthId, [number, number]> = { resting: [25, 150], hrv: [1, 300], steps: [0, 120_000], sleep: [0.2, 20], oxygen: [50, 100], breaths: [4, 60], heart: [25, 230], systolic: [60, 260], diastolic: [30, 160], weight: [2, 400] };

const APPLE: Record<string, HealthId> = {
  RestingHeartRate: "resting", HeartRateVariabilitySDNN: "hrv", StepCount: "steps", OxygenSaturation: "oxygen", RespiratoryRate: "breaths", HeartRate: "heart", BloodPressureSystolic: "systolic", BloodPressureDiastolic: "diastolic", BodyMass: "weight",
};

interface Bin { sum: number; n: number; by: Map<string, number> }

/** Collects records and closes them into days. */
export class DayBook {
  private bins = new Map<string, Partial<Record<HealthId, Bin>>>();
  private nights = new Map<string, [number, number][]>();
  add(date: string, id: HealthId, value: number, source = ""): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(value)) return;
    const day = this.bins.get(date) ?? {};
    const b = (day[id] ??= { sum: 0, n: 0, by: new Map() });
    b.sum += value; b.n++;
    if (id === "steps") b.by.set(source, (b.by.get(source) ?? 0) + value);
    this.bins.set(date, day);
  }
  /** Minutes since 1970 in the clock of that place. The night belongs to the day the person woke up. */
  asleep(from: number, to: number): void {
    if (!(to > from) || to - from > 1440) return;
    const date = new Date(to * 60_000).toISOString().slice(0, 10);
    this.nights.set(date, [...(this.nights.get(date) ?? []), [from, to]]);
  }
  close(): HealthDay[] {
    for (const [date, spans] of this.nights) {
      let total = 0, end = -Infinity;
      for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) { total += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); }
      this.add(date, "sleep", total / 60);
    }
    this.nights.clear();
    return [...this.bins].map(([date, day]) => ({
      date, v: Object.fromEntries((Object.entries(day) as [HealthId, Bin][]).flatMap(([id, b]) => {
        // Phone and watch count the same steps: the device that saw most of the day counts, not the sum
        const value = id === "steps" ? Math.max(...b.by.values()) : b.sum / b.n;
        const [lo, hi] = POSSIBLE[id];
        return value >= lo && value <= hi ? [[id, Number(value.toFixed(2))]] : [];
      })),
    })).filter((d) => Object.keys(d.v).length).sort((a, b) => a.date.localeCompare(b.date));
  }
}

const clock = (s: string) => Date.parse(`${s.slice(0, 10)}T${s.slice(11, 19)}Z`) / 60_000;

/** Reads the records of an Apple Health export as they stream by, since the file can pass one gigabyte. */
export async function readApple(stream: ReadableStream<Uint8Array>, onProgress?: (bytes: number) => void): Promise<HealthDay[]> {
  const book = new DayBook();
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let rest = "", bytes = 0;
  const attr = (tag: string, name: string) => { const at = tag.indexOf(` ${name}="`); if (at < 0) return ""; const from = at + name.length + 3; return tag.slice(from, tag.indexOf('"', from)); };
  for (;;) {
    const { done, value } = await reader.read();
    if (value) bytes += value.length;
    rest += decoder.decode(value, { stream: !done });
    let at = 0;
    for (;;) {
      const from = rest.indexOf("<Record ", at);
      if (from < 0) { at = Math.max(at, rest.length - 8); break; }
      const to = rest.indexOf(">", from);
      if (to < 0) { at = from; break; }
      const tag = rest.slice(from, to);
      at = to;
      const type = attr(tag, "type"), start = attr(tag, "startDate");
      if (type === "HKCategoryTypeIdentifierSleepAnalysis") {
        if (/Asleep/.test(attr(tag, "value"))) book.asleep(clock(start), clock(attr(tag, "endDate")));
        continue;
      }
      const id = APPLE[type.replace("HKQuantityTypeIdentifier", "")];
      if (!id) continue;
      let v = Number(attr(tag, "value"));
      const unit = attr(tag, "unit");
      if (id === "oxygen" && v <= 1) v *= 100;
      if (id === "weight" && unit === "lb") v *= 0.45359237;
      book.add(start.slice(0, 10), id, v, attr(tag, "sourceName"));
    }
    rest = rest.slice(at);
    onProgress?.(bytes);
    if (done) return book.close();
  }
}

const COLUMN: [HealthId, RegExp][] = [
  ["resting", /resting|reposo|ruhe/i], ["hrv", /hrv|variab|rmssd|sdnn/i], ["steps", /step|paso|schritt/i], ["sleep", /sleep|sue[nñ]o|schlaf/i], ["oxygen", /oxyg|ox[ií]g|spo2|sauerstoff/i], ["breaths", /respir|atem/i],
  ["systolic", /syst|sist/i], ["diastolic", /diast/i], ["weight", /weight|peso|gewicht/i], ["heart", /(average|avg|mean|promedio|media|mittel).*(heart|card|puls|herz)|^(heart rate|frecuencia card|puls|herzfrequenz)/i],
];
const DATE = /^(date|day|fecha|d[ií]a|datum|tag|start.?date|start.?time)\b/i;

function isoDate(s: string, dayFirst: boolean): string {
  const iso = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const m = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s);
  return m ? `${m[3]}-${(dayFirst ? m[2] : m[1]).padStart(2, "0")}-${(dayFirst ? m[1] : m[2]).padStart(2, "0")}` : "";
}

/** A table with a date column and named measures, as Google and several brands export it. */
export function readTable(text: string): HealthDay[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const mark = [";", "\t", ","].map((c) => [c, (lines.find((l) => DATE.test(l.replace(/"/g, ""))) ?? lines[0] ?? "").split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const cells = (l: string) => [...l.matchAll(new RegExp(`(?:^|\\${mark})(?:"((?:[^"]|"")*)"|([^\\${mark}]*))`, "g"))].map((m) => (m[1] ?? m[2] ?? "").trim());
  const at = lines.findIndex((l) => cells(l).some((c) => DATE.test(c)));
  if (at < 0) return [];
  const head = cells(lines[at]);
  const date = head.findIndex((c) => DATE.test(c));
  const map = head.map((h, i) => (i === date ? null : COLUMN.find(([, re]) => re.test(h))?.[0] ?? null));
  const rows = lines.slice(at + 1).map(cells);
  const dates = rows.map((r) => /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}/.exec(r[date] ?? "")).filter(Boolean) as RegExpExecArray[];
  const dayFirst = !dates.some((m) => Number(m[2]) > 12);
  const book = new DayBook();
  for (const r of rows) {
    const d = isoDate(r[date] ?? "", dayFirst);
    map.forEach((id, i) => {
      const raw = r[i];
      if (!id || !raw) return;
      let v = Number(mark === ";" || /^\d+,\d{1,2}$/.test(raw) ? raw.replace(/\.(?=\d{3}\b)/g, "").replace(",", ".") : raw.replace(/,(?=\d{3}\b)/g, ""));
      if (id === "sleep") {
        const h = /^(\d{1,2}):(\d{2})/.exec(raw);
        if (h) v = Number(h[1]) + Number(h[2]) / 60;
        else if (/min/i.test(head[i])) v /= 60;
        else if (/\(ms\)|milli/i.test(head[i])) v /= 3_600_000;
      }
      if (id === "oxygen" && v <= 1) v *= 100;
      book.add(d, id, v);
    });
  }
  return book.close();
}

export async function readHealth(file: File, onProgress?: (bytes: number) => void): Promise<HealthData> {
  const start = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  let days: HealthDay[] = [], source: HealthData["source"] = "apple";
  if (start[0] === 0x50 && start[1] === 0x4b) {
    const entries = await openZip(file);
    // The big file is the export; its companion with "cda" holds the same in another form
    const xml = entries.filter((e) => /\.xml$/i.test(e.name) && !/cda/i.test(e.name)).sort((a, b) => b.size - a.size)[0];
    if (xml) days = await readApple(xml.stream(), onProgress);
    else {
      source = "table";
      const all = new Map<string, HealthDay>();
      for (const e of entries.filter((x) => /\.csv$/i.test(x.name) && x.size < 20_000_000).slice(0, 400)) {
        for (const d of readTable(new TextDecoder().decode(await e.bytes()))) all.set(d.date, { date: d.date, v: { ...all.get(d.date)?.v, ...d.v } });
      }
      days = [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
    }
  } else if (/\.xml$/i.test(file.name)) days = await readApple(file.stream() as ReadableStream<Uint8Array>, onProgress);
  else { source = "table"; days = readTable(await file.text()); }
  if (!days.length) throw new Error("no records");
  return { days: days.slice(-1100), source, imported: Date.now() };
}

export interface Trend { id: HealthId; last: number; usual: number | null; spread: number; change: "up" | "down" | "usual" | "unknown"; days: number }

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const back = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** The last seven days against this same person's previous eight weeks. Never against other people. */
export function trends(days: HealthDay[]): Trend[] {
  const end = days.at(-1)?.date;
  if (!end) return [];
  return HEALTH.flatMap((id): Trend[] => {
    const of = (from: string, to: string) => days.filter((d) => d.date > from && d.date <= to && d.v[id] !== undefined).map((d) => d.v[id]!);
    const week = of(back(end, 7), end), before = of(back(end, 63), back(end, 7));
    if (!week.length) return [];
    const last = mean(week);
    if (before.length < 14 || week.length < 3) return [{ id, last, usual: before.length ? mean(before) : null, spread: 0, change: "unknown", days: week.length }];
    const usual = mean(before);
    const spread = Math.sqrt(mean(before.map((v) => (v - usual) ** 2)));
    // Weekly means vary less than days; one daily spread is already an unusual week. Small steps are noise of the watch.
    const least = Math.max(spread, Math.abs(usual) * 0.05, id === "oxygen" ? 1.5 : 0);
    return [{ id, last, usual, spread, change: last - usual > least ? "up" : usual - last > least ? "down" : "usual", days: week.length }];
  });
}

/** Text for the chat or the visit sheet: the weekly comparison and the last two weeks day by day. */
export function healthText(data: HealthData): string {
  const f = (id: HealthId, v: number) => `${Number(v.toFixed(HEALTH_UNIT[id].digits))}${HEALTH_UNIT[id].unit ? ` ${HEALTH_UNIT[id].unit}` : ""}`;
  const list = trends(data.days);
  const rows = data.days.slice(-14).map((d) => `${d.date}: ${list.filter((t) => d.v[t.id] !== undefined).map((t) => `${t.id} ${f(t.id, d.v[t.id]!)}`).join(", ")}`);
  return [
    `Data from a consumer watch or phone${data.source === "sample" ? " (SIMULATED EXAMPLE, not a real person)" : ""}, ${data.days.length} days until ${data.days.at(-1)?.date}. Not a medical measurement.`,
    "Mean of the last 7 days against this person's previous 8 weeks:",
    ...list.map((t) => `- ${t.id}: ${f(t.id, t.last)}${t.usual === null ? "" : `, usual ${f(t.id, t.usual)}`} (${t.change === "unknown" ? "not enough days to compare" : t.change === "usual" ? "as usual" : t.change})`),
    "Last 14 days:", ...rows,
  ].join("\n");
}

/** Ninety invented days with a feverish last week, to try the screen without a watch. */
export function sampleHealth(end = new Date()): HealthData {
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const last = end.toISOString().slice(0, 10);
  const days = Array.from({ length: 90 }, (_, i): HealthDay => {
    const ill = i >= 85 ? 1 : i === 84 ? 0.5 : 0, weekend = i % 7 > 4 ? 1 : 0;
    return { date: back(last, 89 - i), v: {
      resting: Math.round(61 + 4 * r() + 11 * ill), hrv: Math.round(48 + 16 * r() - 18 * ill), steps: Math.round(8200 + 4200 * r() - 1500 * weekend - 5200 * ill), sleep: Number((7.1 + 1.6 * r() + 0.6 * weekend - 0.7 * ill).toFixed(1)),
      oxygen: Math.round(97 + 1.6 * r() - 0.8 * ill), breaths: Number((14.6 + 1.2 * r() + 2.6 * ill).toFixed(1)),
    } };
  });
  return { days, source: "sample", imported: Date.now() };
}
