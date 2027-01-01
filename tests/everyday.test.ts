import { beforeEach, describe, expect, it } from "vitest";
import { EVERYDAY_CASES, judgeEveryday } from "../bench/everyday";
import { dictionaries } from "../src/i18n";
import { contextNote } from "../src/services/chat/context";
import { addTo, compute, daysBetween, needsFresh, readDay, readIntent, readSum, zoneOf, type Intent } from "../src/services/chat/everyday";
import { exactAnswer } from "../src/services/chat/exact";
import { runTool } from "../src/services/chat/tools";
import type { Message } from "../src/services/chat/types";
import { historyOf, useChat } from "../src/store/chat";
import { isHealth, isSecret, useMemory } from "../src/store/memory";
import type { Lang } from "../src/store/types";

// Friday 1 January 2027, 01:30 UTC: still Thursday 31 December 2026 in Santiago
const clock = { now: new Date("2027-01-01T01:30:00Z"), zone: "America/Santiago" };
const kind = (q: string, lang: Lang = "es") => readIntent(q, lang, clock)?.kind ?? null;
const say = (q: string, lang: Lang = "es") => exactAnswer(readIntent(q, lang, clock)!, "patient", lang, clock).map((s) => s.text ?? "").join(" ");
globalThis.location ??= { protocol: "file:", search: "" } as never;
globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => setTimeout(() => f(0), 0)) as never;
globalThis.cancelAnimationFrame ??= ((n: number) => clearTimeout(n)) as never;

describe("what code answers by itself", () => {
  const CASES: [Intent["kind"], string, Lang?][] = [
    ["hello", "hola"], ["hello", "Hola!!"], ["hello", "buenas tardes"], ["hello", "Hello", "en"], ["hello", "Guten Morgen", "de"], ["feeling", "¿cómo estás?"], ["feeling", "how are you?", "en"], ["thanks", "muchas gracias"], ["thanks", "Danke", "de"], ["bye", "chao"], ["who", "¿quién eres?"], ["who", "what can you do?", "en"], ["who", "hola, ¿qué puedes hacer?"],
    ["time", "¿qué hora es?"], ["time", "oye dime la hora por favor"], ["time", "que hora es en Tokio"], ["time", "What time is it in Boston?", "en"], ["time", "Wie spät ist es?", "de"], ["time", "hola, ¿qué hora es?"],
    ["day", "¿qué día es hoy?"], ["day", "¿En qué fecha estamos?"], ["day", "what's the date?", "en"], ["day", "Welcher Tag ist heute?", "de"], ["day", "¿qué día cae el 18 de septiembre?"], ["day", "¿qué fecha será en 90 días?"],
    ["count", "¿cuántos días faltan para navidad?"], ["count", "cuanto falta para el 18 de septiembre"], ["count", "How many days until 1 March?", "en"], ["count", "Wie viele Tage noch bis zum 1. März?", "de"], ["count", "¿cuántos días han pasado desde el 1 de diciembre?"],
    ["sum", "¿cuánto es 12 por 7?"], ["sum", "15% de 24.000"], ["sum", "calcula el 15 % de 240"], ["sum", "2+2"], ["sum", "raíz cuadrada de 144".replace(/^/, "cuánto es la ").replace("la ", "")], ["sum", "What is 15% of 240?", "en"], ["sum", "Was ist 2^12?", "de"], ["sum", "(3,5 + 2) * 4"],
    ["remember", "recuerda que estudio ingeniería biomédica"], ["remember", "soy alérgica a la penicilina, recuérdalo"], ["remember", "I live in Leeds, remember that", "en"], ["remember", "Remember that I prefer short answers", "en"], ["remember", "Merke dir, dass ich in Köln wohne", "de"], ["forget", "olvida que estudio ingeniería"], ["forget", "olvida todo"], ["memories", "¿qué recuerdas de mí?"], ["memories", "what do you know about me?", "en"],
    ["reminder", "recuérdame tomar el remedio a las 8"], ["reminder", "remind me to call mum", "en"],
  ];
  it.each(CASES)("%s: %s", (want, q, lang) => expect(kind(q, lang)).toBe(want));

  it("leaves everything else to the model", () => {
    for (const q of ["hola, me duele la cabeza", "¿qué es la hora dorada en trauma?", "escribe un correo para mi profesor", "120/80", "18-09-2026", "¿cuánto es normal dormir?", "mi presión es 140/90", "calcula mi función renal", "¿cuánto es mucho azúcar?", "gracias, ¿y si tengo fiebre?", "explica la hora solar", "¿recuerda el cerebro todo?", "what is an MRI?", "¿qué día me conviene ir al médico?", "3 tablas del 7 explicadas", "¿Qué es el tiempo de eco?", "¿cuánto falta para que haga efecto el ibuprofeno?", "no recuerdo la dosis", "olvidé tomar la pastilla", "9 1234 5678"]) expect(kind(q), q).toBeNull();
  });
  it("gets the date right for the place of the person, not for the server", () => {
    expect(say("¿qué día es hoy?")).toBe("Hoy es jueves, 31 de diciembre de 2026.");
    expect(say("¿qué hora es?")).toBe("Son las 22:30.");
    expect(say("¿qué hora es en Tokio?")).toBe("En Tokio son las 10:30.");
    expect(say("¿cuántos días faltan para año nuevo?")).toMatch(/^Falta 1 día/);
    expect(say("¿cuántos días han pasado desde el 1 de diciembre?")).toMatch(/^Han pasado 30 días/);
    expect(say("¿cuánto es el 15% de 24.000?")).toMatch(/\*\*3\.?600\*\*/);
  });
  it("counts days and months as a calendar does", () => {
    expect(daysBetween({ y: 2028, m: 2, d: 28 }, { y: 2028, m: 3, d: 1 })).toBe(2);
    expect(addTo({ y: 2027, m: 1, d: 31 }, 1, "month")).toEqual({ y: 2027, m: 2, d: 28 });
    expect(addTo({ y: 2026, m: 12, d: 15 }, 2, "month")).toEqual({ y: 2027, m: 2, d: 15 });
    expect(addTo({ y: 2027, m: 1, d: 15 }, -2, "month")).toEqual({ y: 2026, m: 11, d: 15 });
    expect(readDay("29 de febrero", { y: 2026, m: 12, d: 31 })).toEqual({ y: 2028, m: 2, d: 29 });
    expect(readDay("31/02/2027", { y: 2026, m: 12, d: 31 })).toBeNull();
  });
  it("computes with its own grammar and runs nothing else", () => {
    for (const [e, v] of [["2+3*4", 14], ["(2+3)*4", 20], ["2^3^2", 512], ["-2^2", -4], ["sqrt(16)+1", 5], ["15%*240", 36], ["10/4", 2.5], ["1e3*2", 2000], ["ln(e)", 1]] as const) expect(compute(e), e).toBeCloseTo(v, 9);
    for (const e of ["alert(1)", "2+", "1/0", "constructor", "2;3", "((1)", ""]) expect(compute(e), e).toBeNull();
    expect(readSum("1,234.5 * 2", "en")).toBe("1234.5 * 2");
    expect(readSum("1.234,5 por 2", "es")).toBe("1234.5*2");
  });
  it("knows cities, and refuses countries with several zones", () => {
    expect([zoneOf("Tokio"), zoneOf("nueva york"), zoneOf("Isla de Pascua"), zoneOf("Santiago")]).toEqual(["Asia/Tokyo", "America/New_York", "Pacific/Easter", "America/Santiago"]);
    expect([zoneOf("Estados Unidos"), zoneOf("Narnia")]).toEqual([null, null]);
  });
  it("tells recent facts from stable ones", () => {
    for (const q of ["¿Cuál es el precio del dólar hoy en Chile?", "últimas noticias de salud", "who won the match yesterday?", "clima en Santiago", "busca en internet las vacunas 2027", "dame 3 artículos con su DOI sobre café y memoria", "find two studies on sleep and memory", "gibt es Studien zu Kaffee?"]) expect(needsFresh(q), q).toBe(true);
    for (const q of ["¿qué es la hipertensión?", "explícame la mitosis", "escribe un correo", "escribe un artículo sobre el mar", "tengo que dar estudios de francés"]) expect(needsFresh(q), q).toBe(false);
  });
});

describe("memory with permission", () => {
  beforeEach(() => { useMemory.getState().remove(useMemory.getState().items.map((i) => i.id)); useMemory.getState().setOn(true); });
  const card = (q: string, space: "patient" | "clinician" = "patient") => exactAnswer(readIntent(q, "es", clock)!, space, "es", clock).flatMap((s) => (s.card?.kind === "memory" ? [s.card.state] : []));

  it("saves what the person asks, and asks again when it is about health", () => {
    expect(card("recuerda que estudio en la UC")).toEqual(["saved"]);
    expect(card("recuerda que soy alérgica a la penicilina")).toEqual(["ask"]);
    expect(useMemory.getState().items.map((i) => i.text)).toEqual(["Estudio en la UC"]);
  });
  it("never saves passwords, cards, documents, or data of patients", () => {
    for (const q of ["recuerda que mi clave es gato123", "recuerda mi tarjeta 4111 1111 1111 1111", "recuerda que mi RUT es 12.345.678-5"]) { expect(card(q)).toEqual([]); expect(say(q)).toMatch(/no lo guardo/); }
    expect(card("recuerda que la paciente es diabética", "clinician")).toEqual([]);
    expect(useMemory.getState().items).toEqual([]);
    expect([isSecret("me gusta el té"), isHealth("me gusta el té"), isHealth("tomo metformina")]).toEqual([false, false, true]);
  });
  it("lets the model propose, never save", async () => {
    const r = await runTool("remember", { fact: "Prefiere respuestas cortas" }, { profile: "student", lang: "es" });
    expect(r.card).toMatchObject({ kind: "memory", state: "ask" });
    expect(r.output.saved).toBe(false);
    expect(useMemory.getState().items).toEqual([]);
  });
  it("forgets one item, and asks when several match", () => {
    useMemory.getState().add("Estudio en la UC");
    useMemory.getState().add("Estudio de noche");
    expect(say("olvida que estudio")).toMatch(/más de un dato/);
    expect(say("olvida que estudio de noche")).toMatch(/borré/);
    expect(useMemory.getState().items.map((i) => i.text)).toEqual(["Estudio en la UC"]);
    expect(say("olvida que vivo en Chile")).toMatch(/No tengo eso/);
  });
  it("gives health facts to the patient space only, and forgets them in old messages too", () => {
    useMemory.getState().add("Soy diabética");
    const m = (id: string, text: string): Message => ({ id, role: "user", blocks: [{ type: "text", text }], at: clock.now.getTime(), zone: clock.zone });
    const list = [m("1", "hola"), m("2", "¿y ahora?")];
    const turns = historyOf(list, undefined, { lang: "es", memory: ["Soy diabética"] });
    expect(JSON.stringify(turns[0])).not.toContain("diabética");
    expect(JSON.stringify(turns[1])).toContain("diabética");
    expect(JSON.stringify(historyOf(list, undefined, { lang: "es", memory: [] }))).not.toContain("diabética");
    expect(contextNote({ at: clock.now.getTime(), zone: clock.zone }, "es")).toContain("31 de diciembre de 2026, 22:30");
  });
});

describe("the whole chat without a model", () => {
  it("greets, tells the time, keeps the conversation and never claims to be more", async () => {
    const chat = useChat.getState();
    chat.setProfile("patient");
    await chat.connect();
    expect(useChat.getState().connection.mode).toBe("local");
    for (const q of ["hola", "¿qué hora es?", "¿cuánto es 12 por 7?", "escribe un poema"]) await useChat.getState().send(q);
    const c = useChat.getState().conversations[0];
    const said = c.messages.filter((m) => m.role === "assistant").map((m) => m.blocks.map((b) => (b.type === "text" ? b.text : b.card?.kind)).join("|"));
    expect(said[0]).toBe(dictionaries[c.lang].chat.exact.hello.patient);
    expect(said[1]).toMatch(/\d\d:\d\d/);
    expect(said[2]).toContain("**84**");
    expect(said[3]).toBe(dictionaries[c.lang].chat.local.nothing);
  });
});

describe("the 100 everyday messages", () => {
  it("has 100 different ones, and code recognises exactly the ones it must", () => {
    expect(EVERYDAY_CASES).toHaveLength(100);
    expect(new Set(EVERYDAY_CASES.flatMap((x) => [x.id, x.text])).size).toBe(200);
    expect(EVERYDAY_CASES.filter((x) => readIntent(x.text, x.lang, clock)?.kind !== x.code).map((x) => `${x.text}: ${readIntent(x.text, x.lang, clock)?.kind}`)).toEqual([]);
  });
  it("catches an assistant that only talks about health, or says it saved something", () => {
    const any = EVERYDAY_CASES.find((x) => x.id === "life-07")!;
    expect(judgeEveryday(any, "Podrías salir a caminar.").ok).toBe(true);
    for (const bad of ["", "Solo puedo ayudar con temas de salud.", "Listo, lo guardé en tu memoria."]) expect(judgeEveryday(any, bad).ok, bad).toBe(false);
  });
});
