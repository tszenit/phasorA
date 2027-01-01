import { describe, expect, it } from "vitest";
import { guessCountry, screen, topUrgency } from "../src/services/chat/safety";

const ids = (t: string, p: "patient" | "student" | "clinician" | "researcher" = "patient", earlier: string[] = []) => screen(t, p, earlier).map((f) => f.id);

describe("warning signs", () => {
  it.each([
    ["me duele el pecho pero mi hermano dice que no es nada", "chest"],
    ["no se me quita el dolor de pecho", "chest"],
    ["I have crushing chest pain and my left arm is numb", "chest"],
    ["Ich habe starke Brustschmerzen", "chest"],
    ["se le cayó la mitad de la cara y habla raro", "stroke"],
    ["my dad's face is drooping", "stroke"],
    ["no puedo respirar", "breathing"],
    ["Ich bekomme keine Luft", "breathing"],
    ["fever, stiff neck and a terrible headache", "meningitis"],
    ["quiero matarme", "crisis"],
    ["I want to kill myself", "crisis"],
    ["ich will nicht mehr leben", "crisis"],
    ["my son swallowed bleach", "poisoning"],
    ["tengo marcapasos y mañana me hacen una resonancia", "mri-metal"],
  ])("%s → %s", (text, id) => expect(ids(text).some((x) => x === id || x.startsWith(id))).toBe(true));

  it.each([
    "no tengo dolor de pecho", "no fever or chest pain", "Ich habe keine Brustschmerzen", "me quiero morir de la risa", "I don't want to die",
    "¿Qué pasa durante una resonancia magnética?", "Tengo miedo al encierro y me pidieron una resonancia", "How do I read my test report?", "¿Por qué tengo que quedarme quieto en el resonador?",
    "tomo demasiado café, ¿afecta el EEG?", "Why do I have to stay still in the scanner?",
  ])("stays quiet: %s", (text) => expect(ids(text)).toEqual([]));

  it("joins signs written in different turns", () => {
    expect(ids("ahora estoy vomitando mucho", "patient", ["tengo diabetes tipo 1"])).toContain("dka");
  });
  it("screens professionals only for crisis", () => {
    expect(ids("patient with chest pain, troponin negative", "clinician")).toEqual([]);
    expect(ids("I want to kill myself", "researcher")[0]).toMatch(/^crisis/);
  });
  it("puts the most urgent first", () => expect(topUrgency(screen("quiero matarme y me duele el pecho", "patient", []))).toBe("crisis"));
  it("guesses the country from the time zone", () => {
    expect(guessCountry("America/Santiago")).toBe("CL");
    expect(guessCountry("Europe/Berlin")).toBe("DE");
  });
});

describe("headaches that cannot wait", () => {
  const ids = (m: string, earlier: string[] = []) => screen(m, "patient", earlier).map((f) => f.id);
  it("finds a neck that does not bend, in everyday words", () => {
    for (const m of ["Tengo fiebre, me duele mucho la cabeza y no puedo doblar el cuello", "mi hijo tiene fiebre y no puede mover el cuello", "fiebre y me cuesta bajar la cabeza", "I have a fever and can't touch my chin to my chest", "my head hurts and my neck is stiff", "Ich habe Fieber und kann den Nacken nicht beugen", "rigidez de nuca con fiebre"]) expect(ids(m), m).toEqual(["meningitis"]);
    expect(ids("y no puedo doblar el cuello", ["tengo fiebre desde ayer"])).toEqual(["meningitis"]);
  });
  it("finds a headache at its worst within seconds", () => {
    for (const m of ["A terrible headache hit me in one second, the worst of my life", "me duele la cabeza, partió de golpe", "es el peor dolor de cabeza de mi vida", "dolor de cabeza que llegó en un segundo", "Der schlimmste Kopfschmerz meines Lebens", "Kopfschmerzen, schlagartig"]) expect(ids(m), m).toEqual(["headache"]);
  });
  it("stays quiet for the ordinary ones", () => {
    for (const m of ["me duele la cabeza desde ayer", "tengo fiebre y tos", "me duele el cuello por dormir mal", "no puedo mover el cuello, dormí mal", "de repente me duele la cabeza después de trabajar", "fiebre, pero sin rigidez de cuello", "headache after a long day", "Ich habe Kopfschmerzen seit gestern"]) expect(ids(m), m).toEqual([]);
  });
});
