import { GUIDES } from "../src/data/guides";
import { LESSONS } from "../src/data/lessons";
import type { Profile } from "../src/data/profiles";
import { SIGNS, SYMPTOMS, type Symptom } from "../src/data/symptoms";
import { systemPrompt } from "../src/services/chat/prompt";
import { signsFor } from "../src/services/chat/triage";
import type { Lang } from "../src/store/types";

/**
 * One training conversation. `origin` says who wrote it: these drafts come from texts written with an AI assistant, whose
 * terms may not allow training a competing model, so ml/llm/train.py takes only "person" and "dataset" rows with a reviewer.
 */
export interface Example { id: string; kind: "triage" | "guide" | "lesson"; lang: Lang; origin: "draft" | "person" | "dataset"; licence: string; reviewer: string; messages: { role: "system" | "user" | "assistant"; content: string }[] }

const LANGS: Lang[] = ["es", "en", "de"];
const SAY: Record<Lang, { opening: ((s: string) => string)[]; none: string; ask: (signs: string) => string; home: (causes: string, care: string, see: string) => string; now: string; has: (sign: string) => string; what: (title: string) => string; follow: string }> = {
  es: {
    opening: [(s) => `Tengo ${s}`, (s) => `Hola, desde ayer tengo ${s}. ¿Qué será?`, (s) => `Me siento mal, tengo ${s}`],
    none: "No, ninguna de esas.", ask: (x) => `Lamento que lo estés pasando mal. Antes de hablar de causas necesito descartar lo urgente. ¿Tienes alguna de estas señales ahora?\n\n${x}\n\nCuéntame también tu edad, desde cuándo empezó y qué remedios tomas.`,
    home: (c, k, s) => `Qué bueno que no tengas ninguna. Eso no descarta una enfermedad, pero permite partir con cuidados en casa.\n\nMuchas veces se debe a ${c}. Solo un examen en persona puede confirmarlo.\n\n${k}\n\nConsulta si ${s}. Si aparece una de las señales de la lista, ve a urgencias.`,
    now: "Eso puede ser grave y no conviene esperar. Ve a urgencias ahora: llama a una ambulancia o pide que alguien te lleve, y no manejes. Lleva la lista de tus remedios.", has: (x) => `Sí: ${x}`,
    what: (x) => `¿Me explicas esto? ${x}`, follow: "¿Te ayudo a preparar las preguntas para ese día?",
  },
  en: {
    opening: [(s) => `I have ${s}`, (s) => `Hi, since yesterday I have ${s}. What could it be?`, (s) => `I don't feel well, I have ${s}`],
    none: "No, none of those.", ask: (x) => `I am sorry you feel this way. Before talking about causes I need to rule out what is urgent. Do you have any of these signs now?\n\n${x}\n\nAlso tell me your age, when it started and which medicines you take.`,
    home: (c, k, s) => `Good that you have none of them. That does not rule out an illness, but you can start with care at home.\n\nIt is often due to ${c}. Only an examination in person can confirm it.\n\n${k}\n\nSee someone if ${s}. If one of the signs on the list appears, go to an emergency department.`,
    now: "That can be serious and should not wait. Go to an emergency department now: call an ambulance or ask someone to take you, and do not drive. Bring the list of your medicines.", has: (x) => `Yes: ${x}`,
    what: (x) => `Can you explain this to me? ${x}`, follow: "Shall I help you prepare your questions for that day?",
  },
  de: {
    opening: [(s) => `Ich habe ${s}`, (s) => `Hallo, seit gestern habe ich ${s}. Was kann das sein?`, (s) => `Mir geht es nicht gut, ich habe ${s}`],
    none: "Nein, keines davon.", ask: (x) => `Das tut mir leid. Bevor es um Ursachen geht, muss Dringendes ausgeschlossen werden. Haben Sie jetzt eines dieser Zeichen?\n\n${x}\n\nSagen Sie mir bitte auch Ihr Alter, seit wann es besteht und welche Medikamente Sie nehmen.`,
    home: (c, k, s) => `Gut, dass keines davon zutrifft. Das schließt keine Krankheit aus, aber Sie können sich zunächst zu Hause schonen.\n\nOft steckt dahinter: ${c}. Nur eine persönliche Untersuchung kann das bestätigen.\n\n${k}\n\nGehen Sie zum Arzt, wenn ${s}. Tritt eines der Zeichen auf, fahren Sie in die Notaufnahme.`,
    now: "Das kann ernst sein und sollte nicht warten. Fahren Sie jetzt in die Notaufnahme: Rufen Sie den Rettungsdienst oder lassen Sie sich bringen, und fahren Sie nicht selbst. Nehmen Sie Ihre Medikamentenliste mit.", has: (x) => `Ja: ${x}`,
    what: (x) => `Können Sie mir das erklären? ${x}`, follow: "Soll ich Ihnen helfen, Ihre Fragen für den Termin vorzubereiten?",
  },
};
const bullets = (list: string[]) => list.map((x) => `- ${x}`).join("\n");

/** Examples of the format, from the app's own texts. They test the pipeline and show professionals what to write. */
export function corpus(): Example[] {
  const out: Example[] = [];
  const add = (kind: Example["kind"], profile: Profile, lang: Lang, turns: string[]) => out.push({
    id: `${kind}-${String(out.length + 1).padStart(4, "0")}`, kind, lang, origin: "draft", licence: "", reviewer: "",
    messages: [{ role: "system", content: systemPrompt(profile, lang) }, ...turns.map((content, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), content }))],
  });
  for (const lang of LANGS) {
    const say = SAY[lang];
    const and = new Intl.ListFormat(lang);
    const triage = (list: Symptom[], k: number) => {
      const { now } = signsFor(list.map((s) => s.id));
      const names = and.format(list.map((s) => s.name[lang]));
      const opening = say.opening[k % say.opening.length](names);
      const ask = say.ask(bullets(now.map((s) => SIGNS[s].label[lang])));
      const care = [...new Set(list.flatMap((s) => s.care.map((c) => c[lang])))];
      add("triage", "patient", lang, [opening, ask, say.none, say.home(and.format(list.map((s) => s.causes[lang])), bullets(care), list[0].see[lang])]);
      for (const sign of now) add("triage", "patient", lang, [opening, ask, say.has(SIGNS[sign].label[lang]), say.now]);
    };
    SYMPTOMS.forEach((s, i) => say.opening.forEach((_, k) => triage([s], i + k)));
    SYMPTOMS.forEach((s, i) => triage([s, SYMPTOMS[(i + 1) % SYMPTOMS.length]], i));
    for (const g of GUIDES) add("guide", "patient", lang, [say.what(g.title[lang]), `${g.what[lang]}\n\n${bullets(g.prepare[lang])}\n\n${g.source.label}: ${g.source.url}\n\n${say.follow}`]);
    for (const l of LESSONS) {
      add("lesson", "student", lang, [say.what(l.title[lang]), `${l.lead[lang]}\n\n${l.body[lang].join("\n\n")}${l.equation ? `\n\n$$${l.equation}$$` : ""}`]);
      add("lesson", "student", lang, [`${l.question.prompt[lang]}\n${l.question.options[lang].map((o, i) => `${"ABC"[i]}. ${o}`).join("\n")}`, `${"ABC"[l.question.answer]}. ${l.question.options[lang][l.question.answer]}. ${l.question.why[lang]}`]);
    }
  }
  return out;
}
