import { CHILD, SIGNS, SYMPTOMS, UNWELL, symptomById, type SignId, type Symptom } from "../../data/symptoms";
import { mentions, plain } from "./safety";
import type { Triage } from "./types";

const found = (text: string): Symptom[] => {
  const list = SYMPTOMS.filter((s) => mentions(text, s.match));
  return list.length || !mentions(text, UNWELL.match) ? list : [UNWELL];
};

/** "38 de fiebre", "39,5 °C". An age or a date is not a temperature. */
export function temperatureIn(text: string): number | undefined {
  const m = /\b(3[5-9]|4[0-2])(?:[.,](\d))?(?![\d.,]*\d)(?!\s*(?:anos?|years?|jahre?|semanas?|weeks?|wochen|dias?|days?|tage|kg|kilos?|mg|%))/.exec(plain(text));
  return m ? Number(`${m[1]}.${m[2] ?? 0}`) : undefined;
}

/** Signs to ask about, without repeats. Emergencies first; none of them is ever left out. */
export function signsFor(symptoms: string[]): { now: SignId[]; today: SignId[] } {
  const all = [...new Set(symptoms.flatMap((id) => symptomById(id)?.signs ?? []))];
  return { now: all.filter((s) => SIGNS[s].when === "now"), today: all.filter((s) => SIGNS[s].when === "today") };
}

/** Signs the person has already told us, so the list starts with them marked. */
function told(text: string, symptoms: string[], temperature?: number): SignId[] {
  const { now, today } = signsFor(symptoms);
  const asked = [...now, ...today];
  const fever = symptoms.includes("fever");
  const days = /\b(\d+) (dias|days|tagen?)\b/.exec(plain(text));
  const long = /\b(semanas?|weeks?|wochen?)\b/.test(plain(text)) || (!!days && Number(days[1]) >= 3);
  const implied: SignId[] = [
    ...(fever ? (["flank", "feverback", "hot"] as const) : []),
    ...(fever && ((temperature ?? 0) >= 39.4 || long) ? (["highfever"] as const) : []),
    ...(symptoms.includes("headache") && symptoms.includes("gastro") ? (["vomiting"] as const) : []),
  ];
  return asked.filter((s) => implied.includes(s) || mentions(text, SIGNS[s].match));
}

/**
 * Reads the symptoms in a message. When it names none, the earlier messages count,
 * so "since yesterday" or "no, none of those" still belongs to what was said before.
 */
export function readSymptoms(message: string, earlier: string[] = []): Triage | null {
  const fresh = found(message);
  const before = fresh.length && fresh[0] !== UNWELL ? [] : found(earlier.join("\n"));
  const symptoms = [...new Set([...fresh.filter((s) => s !== UNWELL || !before.length), ...before].map((s) => s.id))];
  if (!symptoms.length) return null;
  const all = before.length ? [...earlier, message].join("\n") : message;
  const temperature = symptoms.includes("fever") ? temperatureIn(all) : undefined;
  const denied = !fresh.length && /^(no|ningun\w*|nada|none|nothing|nein|kein\w*|nichts)\b/.test(plain(message).trim());
  const signs = told(all, symptoms, temperature);
  return { symptoms, ...(temperature ? { temperature } : {}), child: CHILD.test(plain(all)), said: all.slice(0, 300), signs, done: denied || signs.some((s) => SIGNS[s].when === "now") };
}

/** What the marked signs mean: emergency, a professional today, or care at home for now. */
export const levelOf = (t: Triage): "now" | "today" | "home" =>
  t.signs.some((s) => SIGNS[s].when === "now") ? "now" : t.signs.length || t.child ? "today" : "home";
