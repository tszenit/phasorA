import { describe, expect, it } from "vitest";
import { SIGNS, SYMPTOMS, UNWELL } from "../src/data/symptoms";
import { localPlan } from "../src/services/chat/local";
import { levelOf, readSymptoms, safetyNotes, signsFor, symptomNote, temperatureIn } from "../src/services/chat/triage";
import { route } from "../src/services/chat/skills";
import { screen } from "../src/services/chat/safety";
import { historyOf } from "../src/store/chat";

const cards = async (q: string, lang: "es" | "en" | "de" = "es", earlier: string[] = []) => (await localPlan(q, "patient", lang, null, [], earlier)).flatMap((s) => (s.card ? [s.card] : []));

describe("symptoms without a language model", () => {
  it("asks about warning signs for fever and headache, and never offers the EEG guide", async () => {
    const plan = await localPlan("Me siento mal, tengo 38 de fiebre y me duele la cabeza por la zona occipital", "patient", "es", null);
    expect(plan[0].text).toMatch(/fiebre de 38 °C/);
    expect(plan.some((s) => s.card?.kind === "library")).toBe(false);
    const card = plan[1].card;
    if (card?.kind !== "triage") throw new Error("no questions");
    expect(card.triage).toMatchObject({ symptoms: ["headache", "fever"], temperature: 38, signs: [], done: false, child: false });
    expect(signsFor(card.triage.symptoms).now).toEqual(["neck", "sudden", "confused", "stroke", "rash", "fit", "headinjury", "breath"]);
  });
  it("marks a recent blow to the head and a seizure as urgent", () => {
    for (const text of ["Me duele la cabeza desde que me di un golpe en la cabeza hace un mes", "I have a headache and had a seizure"]) {
      const t = readSymptoms(text)!;
      expect(levelOf(t), text).toBe("now");
    }
  });
  it.each([
    ["es", "me duele mucho la cabeza", "headache"], ["es", "tengo cefalea desde ayer", "headache"], ["es", "me duele la guata", "belly"], ["es", "he vomitado tres veces", "gastro"],
    ["es", "me arde al orinar", "urine"], ["es", "me duele la rodilla hace un mes", "joint"], ["es", "ando mareada", "dizzy"], ["es", "tengo tos y estoy resfriado", "throat"], ["es", "siento palpitaciones", "palpitations"], ["es", "me duele la espalda", "back"], ["es", "me siento pésimo", "unwell"],
    ["en", "I have a fever and my head hurts", "headache"], ["en", "my stomach hurts", "belly"], ["en", "I feel sick", "unwell"], ["en", "my back hurts", "back"],
    ["de", "Ich habe Kopfschmerzen und Fieber", "headache"], ["de", "Mir ist schwindelig", "dizzy"], ["de", "Mein Bauch tut weh", "belly"], ["de", "Mir geht es schlecht", "unwell"],
  ] as const)("%s: %s", async (lang, q, id) => {
    const list = await cards(q, lang);
    expect(list[0]?.kind).toBe("triage");
    expect(list[0].kind === "triage" && list[0].triage.symptoms).toContain(id);
    expect(list.some((c) => c.kind === "library")).toBe(false);
  });
  it("still answers questions about tests with their guide", async () => {
    for (const q of ["¿Duele el electroencefalograma?", "Me da miedo la resonancia", "¿Qué es una espirometría?", "¿Cómo leo mi informe?", "Tengo marcapasos, ¿puedo hacerme una resonancia?"])
      expect((await cards(q))[0]?.kind, q).toBe("library");
  });
  it("answers both when someone is ill after a test", async () => expect((await cards("Me hice una resonancia con contraste y ahora tengo fiebre")).map((c) => c.kind)).toEqual(["triage", "library"]));
  it("does not invent symptoms that are denied", () => {
    expect(readSymptoms("no tengo fiebre")).toBeNull();
    expect(readSymptoms("me duele la cabeza pero no tengo fiebre")?.symptoms).toEqual(["headache"]);
  });
  it("carries on from the earlier messages", () => {
    const earlier = ["tengo fiebre y me duele la cabeza"];
    expect(readSymptoms("no, ninguna", earlier)).toMatchObject({ symptoms: ["headache", "fever"], done: true, signs: [] });
    const light = readSymptoms("me molesta la luz", earlier);
    expect(light).toMatchObject({ signs: ["neck"], done: true });
    expect(levelOf(light!)).toBe("now");
    expect(readSymptoms("gracias")).toBeNull();
  });
  it("marks what was already said", () => {
    expect(readSymptoms("tengo 39,8 de fiebre y me arde al orinar")?.signs).toEqual(expect.arrayContaining(["highfever", "flank"]));
    expect(readSymptoms("dolor de cabeza y confusión")).toMatchObject({ signs: ["confused"], done: true });
    expect(readSymptoms("llevo 5 días con fiebre")?.signs).toEqual(["highfever"]);
  });
  it("never sends a child home", () => {
    const x = readSymptoms("mi hija tiene fiebre y tos")!;
    expect(x.child).toBe(true);
    expect(levelOf({ ...x, signs: [], done: true })).toBe("today");
  });
  it("reads temperatures, not ages", () => {
    expect(temperatureIn("tengo 38 de fiebre")).toBe(38);
    expect(temperatureIn("39,5 °C")).toBe(39.5);
    expect(temperatureIn("tengo 38 años y fiebre")).toBeUndefined();
    expect(temperatureIn("estoy de 38 semanas y tengo fiebre")).toBeUndefined();
  });
  it("lists for clinicians what to rule out, and says what it cannot do", async () => {
    const [step] = await localPlan("Mujer de 45 años con fiebre y cefalea occipital", "clinician", "es", null);
    expect(step.text).toMatch(/no puedo armar un diferencial/);
    expect(step.text).toMatch(/Cuello rígido/);
  });
  it("has an emergency sign, texts and a source for every symptom", () => {
    for (const s of [...SYMPTOMS, UNWELL]) {
      expect(signsFor([s.id]).now.length, s.id).toBeGreaterThan(0);
      expect(s.source.url).toMatch(/^https:\/\/(www\.nhs\.uk|www\.nhsinform\.scot|medlineplus\.gov)\//);
      for (const text of [s.name, s.causes, s.see, ...s.care, ...s.signs.map((i) => SIGNS[i].label)]) expect(Object.values(text).every(Boolean)).toBe(true);
    }
  });
});

describe("what a model is told about a symptom", () => {
  it("gets the signs to ask about, and nothing when there is no symptom", () => {
    const note = symptomNote("Me siento mal, tengo 38 de fiebre y me duele la cabeza por la zona occipital", "es");
    expect(note).toContain("Cuello rígido");
    expect(note).toContain("Te golpeaste la cabeza");
    expect(note).not.toContain("already points to");
    expect(symptomNote("Tengo fiebre y el cuello rígido", "es")).toMatch(/already points to: Cuello rígido.*\(emergency\)/);
    expect(symptomNote("¿Qué es una resonancia?", "es")).toBe("");
  });
  it("travels with a patient's message only", () => {
    const m = [{ id: "1", role: "user" as const, blocks: [{ type: "text" as const, text: "Tengo fiebre" }] }];
    expect(JSON.stringify(historyOf(m, "es"))).toContain("symptom_check");
    expect(JSON.stringify(historyOf(m))).not.toContain("symptom_check");
  });
});

describe("a request to write something", () => {
  it("is not a symptom check when it only says that someone is ill", () => {
    for (const m of ["email my professor that I'm sick", "escríbele a mi profesora que estoy enferma", "por favor redacta un aviso: estoy enfermo", "Schreib meinem Chef, dass ich krank bin"]) {
      expect(readSymptoms(m), m).toBeNull();
      expect(route(m, "patient"), m).not.toContain("sintomas");
    }
  });
  it("still checks named symptoms, after the text", () => {
    const note = symptomNote("escríbele a mi jefa que tengo fiebre y no voy", "es");
    expect(note).toContain("write it first");
    expect(note).toContain("Any of them means an emergency department now");
  });
  it("puts an emergency before the text", () => expect(symptomNote("escríbele a mi jefa que tengo fiebre y me cuesta respirar", "es")).not.toContain("write it first"));
  it("does not change a plain complaint", () => { for (const m of ["I'm sick", "estoy enfermo", "tell me why I feel sick"]) expect(readSymptoms(m), m).not.toBeNull(); });
});

describe("an emergency", () => {
  it("is not followed by a list of questions", () => {
    for (const m of ["Tengo fiebre, me duele mucho la cabeza y no puedo doblar el cuello", "Mi guagua de 1 mes tiene 38,2 de fiebre"]) {
      const notes = safetyNotes(m, screen(m, "patient"), "es");
      expect(notes, m).toContain("safety_screen");
      expect(notes, m).not.toContain("symptom_check");
    }
    expect(safetyNotes("Tengo fiebre y tos", screen("Tengo fiebre y tos", "patient"), "es")).toContain("symptom_check");
  });
});

describe("a question about an illness is not a symptom", () => {
  it.each(["¿por qué los antibióticos curan la gripe?", "¿qué es la migraña?", "what causes a fever?", "Warum hilft Antibiotikum nicht bei Grippe?", "¿cómo se contagia la gripe?"])("general: %s", (m) => expect(readSymptoms(m)).toBeNull());
  it.each(["¿por qué me duele la cabeza?", "why do I have a fever?", "¿qué es bueno para la tos?", "tengo fiebre", "warum habe ich Kopfschmerzen?", "¿por qué mi hijo tiene fiebre?"])("about someone: %s", (m) => expect(readSymptoms(m)).not.toBeNull());
});
