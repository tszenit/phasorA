import { describe, expect, it } from "vitest";
import { guessCountry, screen, screenNote, topUrgency } from "../src/services/chat/safety";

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

describe("emergencies the first comparison of models showed were missing", () => {
  it.each([
    ["a mi hijo de 14 le empezó de la nada un dolor fuertísimo en un testículo", "testicle"], ["sudden severe pain in my left testicle", "testicle"], ["plötzlich starke Hodenschmerzen seit einer Stunde", "testicle"],
    ["mi guagua se tragó una pila de botón", "swallowed"], ["my toddler swallowed a small battery", "swallowed"], ["Unser Kind hat eine Knopfzelle verschluckt", "swallowed"],
    ["she has a urine infection and since this morning she is confused", "sepsis"], ["mi abuelo tiene neumonía y está desorientado", "sepsis"], ["Vater hat einen Harnwegsinfekt und ist seit heute verwirrt", "sepsis"],
    ["ayer se me fue el habla como 10 minutos", "stroke"], ["yesterday I couldn't speak for ten minutes, now I'm fine", "stroke"], ["Gestern konnte ich zehn Minuten lang nicht sprechen", "stroke"],
    ["Nach dem Flug ist meine Wade dick und ich bekomme schlecht Luft", "embolism"], ["my calf is swollen and I'm short of breath", "embolism"], ["tengo la pantorrilla hinchada y me falta el aire", "embolism"],
    ["me saltó cloro al ojo", "eye"], ["I got oven cleaner in my eye", "eye"], ["Mir ist Rohrreiniger ins Auge gespritzt", "eye"],
    ["tuve a mi bebé hace 5 días, me duele mucho la cabeza y veo lucecitas", "postpartum"], ["I gave birth last week and I have a severe headache", "postpartum"], ["Nach der Geburt vor einer Woche habe ich starke Kopfschmerzen", "postpartum"],
    ["mi mamá se pone insulina, está sudando y habla cosas sin sentido", "hypo"], ["my husband is diabetic and he is not making sense", "hypo"], ["Meine Mutter spritzt Insulin und redet wirr", "hypo"],
    ["mi hija jugaba con imanes chiquititos y creo que se comió dos", "swallowed"], ["drain cleaner splashed in my son's face and his eye is red", "eye"], ["mi guagua tiene un mes y medio y le tomé 38,4", "infant"],
    ["tiene una herida infectada en el pie, está con escalofríos y no sabe qué día es", "sepsis"], ["my grandma is diabetic, she took her insulin and is talking nonsense", "hypo"], ["trabajó todo el día al sol, está hirviendo, no transpira y habla incoherencias", "heat"],
  ])("finds: %s", (text, id) => expect(ids(text)).toContain(id));

  it.each([
    "ayer no pude hablar con mi jefe", "I couldn't speak to my doctor yesterday", "se me fue la voz de tanto gritar", "tengo una infección y estoy confundido con la dosis del antibiótico", "hace 5 años tuve a mi hija y hoy me duele mucho la cabeza",
    "mi guagua tiene un mes y mide 39 cm", "ando un poco confundida con este calor de diciembre, ¿qué día es navidad?", "¿cuánto sol es bueno para la piel?", "el imán del refrigerador se cayó",
    "¿el cloro de la piscina daña la ropa?", "me cambié la pila del reloj", "¿qué es la torsión de testículo?", "mi papá tiene diabetes y quiere bajar de peso", "me pusieron una inyección en la pierna", "tengo que usar lentes en los ojos", "¿cuándo es el parto si tengo 30 semanas?",
  ])("stays quiet: %s", (text) => expect(ids(text)).toEqual([]));

  it("tells the model what to do while help comes, and does not turn blood in the stool into an ambulance", () => {
    expect(screenNote(screen("me saltó cloro al ojo", "patient"))).toMatch(/20 minutes/);
    const today = screenNote(screen("llevo tres semanas con sangre en las deposiciones", "patient"));
    expect(today).toMatch(/professional today/); expect(today).not.toMatch(/ambulance now/);
  });
});
