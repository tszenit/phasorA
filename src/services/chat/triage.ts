import { CHILD, SIGNS, SYMPTOMS, UNWELL, symptomById, type SignId, type Symptom } from "../../data/symptoms";
import type { RedFlag } from "../../data/redFlags";
import { mentions, plain, screenNote } from "./safety";
import type { Triage } from "./types";
import type { Lang } from "../../store/types";

const found = (text: string): Symptom[] => {
  const list = SYMPTOMS.filter((s) => mentions(text, s.match));
  return list.length || !mentions(text, UNWELL.match) ? list : [UNWELL];
};

/** A request to write or pass on a text: "email my professor that I'm sick". Being ill is what the text says, not the question. */
const ERRAND = /^(?:(?:hola|hey|oye|por favor|porfa|please|bitte|can you|could you|puedes|podrias|me puedes|kannst du|konnen sie)[,\s]+)*(?:escrib\w*|redact\w*|mand\w+|envi\w+|avis(?:a|ale|ales)|dile|diles|(?:haz|hazme|prepara|preparame) un (?:correo|mail|mensaje|texto|aviso)|e-?mail|write|draft|text|message|send|tell (?:my|him|her|them)|let my|schreib\w*|verfass\w*|schick\w*|sag(?:en sie)? (?:mein\w*|ihm|ihr|ihnen))\b/;
export const isErrand = (message: string): boolean => ERRAND.test(plain(message).trim());

/** A question about an illness in general: "why do antibiotics cure the flu?". Nobody says they are ill. */
const GENERAL = /^\W*(?:(?:hola|oye|hey|hi|hallo)[,\s]+)?(?:por que|que (?:es|son|significa|diferencia\w*|causa\w*)|cual es la diferencia|como (?:funciona\w*|se (?:contagia|transmite|produce|diagnostica))|why (?:do|does|are|is)|what (?:is|are|causes|does)|how (?:do|does|is|are)|warum|was (?:ist|sind|bedeutet)|wie (?:funktionier\w+|entsteht|ubertragt))\b(?! (?:bueno|recomendable|good|best|gut)\b)/;
const SOMEONE = /\b(me|mi|mis|yo|tengo|estoy|siento|llevo|ando|le|les|su|tiene|nos|hij[oa]s?|bebe|guagua|mama|papa|abuel\w+|espos\w+|i|i'?m|my|he|she|his|her|we|our|son|daughter|baby|ich|mir|mich|mein\w*|er|wir|uns|unser\w*|kind|habe)\b/;
export const isGeneral = (message: string): boolean => { const m = plain(message).trim(); return GENERAL.test(m) && !SOMEONE.test(m) && !temperatureIn(m); };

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
  if (isGeneral(message) && !told(message, fresh.map((s) => s.id)).some((s) => SIGNS[s].when === "now")) return null;
  if (isErrand(message) && (!fresh.length || fresh[0] === UNWELL)) return null;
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

/**
 * What a model is told when a patient names a symptom: the same signs the card asks about. Small open models ask,
 * but tend to forget the sign that matters. Built from the message alone, so replaying history gives the same text.
 */
export function symptomNote(message: string, lang: Lang): string {
  const found = readSymptoms(message);
  if (!found) return "";
  const { now, today } = signsFor(found.symptoms);
  const list = (ids: SignId[]) => ids.filter((s) => !found.signs.includes(s)).map((s) => SIGNS[s].label[lang]).join("; ");
  const told = found.signs.map((s) => `${SIGNS[s].label[lang]} (${SIGNS[s].when === "now" ? "emergency" : "see someone today"})`).join("; ");
  // They asked for a text: it comes first, unless what they tell already is an emergency
  const first = isErrand(message) && !found.signs.some((s) => SIGNS[s].when === "now")
    ? " They asked you for a text, so write it first and complete. Then, if it is about themselves, go through the list below." : "";
  return `\n\n<symptom_check>From the app's list of warning signs, taken from public health pages.${first}${told ? ` The message already points to: ${told}. Start with what to do about it.` : ""} Ask about all of these in this answer, in plain words and as one short list, before causes or care. Any of them means an emergency department now: ${list(now)}. These mean a professional today: ${list(today)}.</symptom_check>`;
}

/** What goes with a patient's message. With an emergency already found there is nothing to ask first: the person has to go. */
export const safetyNotes = (message: string, flags: RedFlag[], lang: Lang): string =>
  screenNote(flags) + (flags.some((f) => f.urgency !== "today") ? "" : symptomNote(message, lang));
