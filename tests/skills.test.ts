import { describe, expect, it } from "vitest";
import { PROFILES, isProfile, type Profile } from "../src/data/profiles";
import { systemPrompt } from "../src/services/chat/prompt";
import { isMedical, parseSkill, route, skillById, skillNote, SKILLS, skillsOf } from "../src/services/chat/skills";
import { toolSpecs } from "../src/services/chat/toolSpecs";
import { runTool } from "../src/services/chat/tools";

interface Cases { abre: { espacio: string; mensaje: string }[]; "no-abre": { espacio: string; mensaje: string }[] }
const files = import.meta.glob<Cases>("../especialidades/*/pruebas.json", { import: "default", eager: true });
const casesOf = (id: string) => files[`../especialidades/${id}/pruebas.json`];

describe("specialities", () => {
  it("loads the twelve folders, in the open format, for real spaces", () => {
    expect(SKILLS.length).toBe(12);
    for (const s of SKILLS) {
      expect(s.spaces.length, s.id).toBeGreaterThan(0);
      expect(s.body.length, s.id).toBeGreaterThan(300);
      expect(s.body, s.id).toContain("## Límites");
      for (const lang of ["es", "en", "de"] as const) { expect(s.name[lang]).not.toBe(s.id); expect(s.summary[lang]).not.toBe(s.id); expect(s.example[lang]).not.toBe(s.id); }
      expect(s.reviewed, "no professional has reviewed any of them yet").toBeNull();
    }
    for (const p of PROFILES) expect(skillsOf(p).length).toBeGreaterThan(4);
  });
  it("says which ones still lack their official source", () => expect(SKILLS.filter((s) => !s.ready).map((s) => s.id).sort()).toEqual(["guias-chilenas", "medicamentos"]));
  for (const s of SKILLS) it(`passes its own cases: ${s.id}`, () => {
    const c = casesOf(s.id);
    expect(c.abre.length).toBeGreaterThanOrEqual(3);
    for (const x of c.abre) { expect(isProfile(x.espacio)).toBe(true); expect(route(x.mensaje, x.espacio as Profile), x.mensaje).toContain(s.id); }
    for (const x of c["no-abre"]) expect(route(x.mensaje, x.espacio as Profile), x.mensaje).not.toContain(s.id);
  });
  it("opens its own example in every language", () => {
    for (const s of SKILLS) for (const lang of ["es", "en", "de"] as const) expect(route(s.example[lang], s.spaces[0]), `${s.id} ${lang}: ${s.example[lang]}`).toContain(s.id);
  });
  it("stays closed in everyday conversation", () => {
    for (const q of ["Escribe un correo para pedir vacaciones", "¿Quién pintó Las Meninas?", "Dame una receta con garbanzos", "Traduce «buenos días» al alemán", "Write a birthday message for my sister", "¿Qué película me recomiendas?", "Mi perro se llama Toby", "Ordena alfabéticamente: pera, uva, limón", "Cómo hago una tabla en Excel", "Wie schreibe ich eine Bewerbung?"]) for (const p of PROFILES) expect(route(q, p), `${p}: ${q}`).toEqual([]);
  });
  it("reads an attached exam with the right one", () => {
    expect(route("explícame esto", "patient", [{ id: "a", kind: "image", name: "a", text: "" }])[0]).toBe("informes-imagenes");
    expect(route("explícame esto", "patient", [{ id: "a", kind: "text", name: "a", text: "Hemoglobina 10,2 g/dL 12,0 - 16,0" }])[0]).toBe("examenes-laboratorio");
  });
  it("refuses folders that break the format", () => {
    expect(() => parseSkill("otra", "---\nname: sintomas\ndescription: x\n---\ncuerpo")).toThrow(/match/);
    expect(() => parseSkill("x", "sin encabezado")).toThrow(/front matter/);
    expect(() => parseSkill("x", "---\nname: x\n---\ncuerpo")).toThrow(/description/);
  });
  it("lets the model open only those of its space", async () => {
    const r = await runTool("open_speciality", { id: "neuroingenieria" }, { profile: "student", lang: "es" });
    expect(r.output.instructions).toBe(skillById("neuroingenieria")!.body);
    await expect(runTool("open_speciality", { id: "neuroingenieria" }, { profile: "patient", lang: "es" })).rejects.toThrow();
    for (const p of PROFILES) expect(JSON.stringify(toolSpecs(p, true).find((t) => t.name === "open_speciality")).includes("caso-clinico")).toBe(p === "clinician" || p === "student");
  });
  it("adds its text once, and keeps the standing instructions free of it", () => {
    expect(skillNote(["sintomas", "nada"]).match(/<speciality /g)).toHaveLength(1);
    for (const p of PROFILES) for (const s of SKILLS) expect(systemPrompt(p, "es")).not.toContain(s.body);
  });
  it("knows which searches must stay on medical sites", () => {
    expect(isMedical("últimos estudios sobre ibuprofeno")).toBe(true);
    expect(isMedical("¿quién ganó el partido de ayer?")).toBe(false);
  });
});
