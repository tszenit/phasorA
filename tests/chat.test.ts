import { describe, expect, it } from "vitest";
import { GUIDES } from "../src/data/guides";
import { PROFILES, PROFILE_RULES } from "../src/data/profiles";
import { dictionaries } from "../src/i18n";
import { references, uncheckedReferences } from "../src/services/chat/audit";
import { searchLibrary } from "../src/services/chat/library";
import { demoFor, localPlan, parseRequest } from "../src/services/chat/local";
import { readIntent } from "../src/services/chat/everyday";
import { systemPrompt } from "../src/services/chat/prompt";
import { askPreview, events, previewTurns, type Preview } from "../src/services/chat/providers";
import { toolSpecs } from "../src/services/chat/toolSpecs";
import { judge, runTool, toSetting } from "../src/services/chat/tools";
import type { Turn } from "../src/services/chat/types";

const LANGS = ["en", "es", "de"] as const;
const c = (profile: "patient" | "student" | "clinician" | "researcher") => ({ profile, lang: "en" as const });

describe("library", () => {
  it.each([
    ["es", "¿Qué pasa durante una resonancia magnética?", "mri"], ["es", "Tengo miedo al encierro y me pidieron una resonancia", "closed-space"], ["es", "¿Cómo leo el informe de mi examen?", "report"],
    ["en", "I am afraid of closed spaces and I need an MRI", "closed-space"], ["en", "How do I read my test report?", "report"], ["en", "can I have an MRI with a pacemaker", "mri-metal"],
    ["de", "Ich habe Platzangst und brauche ein MRT", "closed-space"], ["de", "Wie lese ich meinen Befund?", "report"], ["de", "Was passiert bei einer MRT-Untersuchung?", "mri"],
    ["es", "me van a hacer una espirometría", "spirometry"], ["es", "me pidieron un ecocardiograma", "echo"], ["en", "what is the contrast injection for", "contrast"],
  ] as const)("%s: %s → %s", (lang, q, id) => expect(searchLibrary(q, lang, "patient")[0]?.id).toBe(id));
  it("keeps guides for patients and the technical catalogue for the rest", () => {
    expect(searchLibrary("MRI scan reconstruction", "en", "patient").every((h) => h.kind === "guide")).toBe(true);
    expect(searchLibrary("k-space undersampling", "en", "student").every((h) => h.kind !== "guide")).toBe(true);
    expect(searchLibrary("k-space", "en", "student").length).toBeGreaterThan(0);
  });
  it("finds nothing for unrelated text", () => expect(searchLibrary("football match yesterday", "en", "patient")).toEqual([]));
});

describe("plain language of the guides", () => {
  const vowels = /[aeiouyáéíóúüäöy]+/gi;
  const count = (text: string) => {
    const w = text.match(/[\p{L}\d-]+/gu) ?? [];
    const s = (text.match(/[.!?:]+(\s|$)/g) ?? []).length || 1;
    return { w: w.length, s };
  };
  const syllables = (text: string, lang: string) => (text.match(/\p{L}+/gu) ?? []).reduce((a, x) => {
    let n = (x.match(vowels) ?? []).length;
    if (lang === "es") n += (x.match(/[aeoáéó][aeoáéó]|[íú][aeo]|[aeo][íú]/gi) ?? []).length;
    if (lang === "en" && /[^aeiouy]e$/i.test(x) && !/le$/i.test(x)) n -= 1;
    if (lang === "en" && /[^td]ed$/i.test(x)) n -= 1;
    return a + Math.max(1, n);
  }, 0);
  const score = (text: string, lang: string) => {
    const { w, s } = count(text);
    const syl = syllables(text, lang) / w;
    return lang === "es" ? 206.835 - 62.3 * syl - w / s : lang === "en" ? 206.835 - 1.015 * (w / s) - 84.6 * syl : 180 - w / s - 58.5 * syl;
  };
  it.each(GUIDES.flatMap((g) => LANGS.map((l) => [g.id, l] as const)))("%s, %s", (id, lang) => {
    const g = GUIDES.find((x) => x.id === id)!;
    expect(score(g.what[lang], lang)).toBeGreaterThan({ en: 60, es: 55, de: 50 }[lang]);
    expect(g.source.url).toMatch(/^https:\/\/www\.nhs\.uk\//);
  });
});

describe("tools", () => {
  it("each profile gets only its own tools", async () => {
    for (const p of PROFILES) expect(toolSpecs(p, true).map((s) => s.name)).toEqual([...PROFILE_RULES[p].tools]);
    expect(toolSpecs("student", false).some((s) => s.name === "search_literature")).toBe(false);
    await expect(runTool("simulate", { discipline: "mri" }, c("patient"))).rejects.toThrow(/not available/);
    for (const s of toolSpecs("researcher", true)) {
      expect(new TextEncoder().encode(s.description).length).toBeLessThan(1024);
      expect(JSON.stringify(s.inputSchema).length).toBeLessThan(4096);
    }
  });
  it("clamps and reports untrusted parameters", () => {
    const { setting, adjusted } = toSetting("mri", { b0: 99, evil: "x", trajectory: "zigzag", r: 4 }, "cs");
    expect((setting.params as { b0: number }).b0).toBeLessThanOrEqual(3);
    expect(adjusted.join(" ")).toMatch(/b0: 99/);
    expect(adjusted.join(" ")).toMatch(/evil: unknown/);
    expect(adjusted.join(" ")).toMatch(/zigzag/);
    expect(() => toSetting("liver", {}, "cs")).toThrow();
  });
  it("judges predictions with a 2 % dead zone", () => {
    expect(judge(0.9, 0.905, "no_change")).toBe(true);
    expect(judge(0.9, 0.7, "decrease")).toBe(true);
    expect(judge(0.9, 0.7, "increase")).toBe(false);
  });
  it("lets the simulator contradict a finding", async () => {
    const r = await runTool("report_finding", { claim: "Higher VT lowers driving pressure", mechanism: "wrong on purpose", discipline: "lung", base: { vt: 6 }, change: { vt: 10 }, metric: "driving", expect: "decrease", falsifier: "Driving pressure rises", confidence: 0.9 }, c("researcher"));
    expect(r.output.prediction_held).toBe(false);
    expect(String(r.output.verdict)).toMatch(/contradicts/);
    expect(r.card?.kind === "compare" && r.card.finding?.confidence).toBe(0.9);
  });
  it("sweeps, compares and refuses metrics of another field", async () => {
    const s = await runTool("sweep", { discipline: "lung", parameter: "vt", values: [4, 8, 12, 99], metric: "driving" }, c("student"));
    const pts = (s.output.points as { x: number; y: number }[]);
    expect(pts.map((p) => p.x)).toEqual([4, 8, 12]);
    expect(pts[2].y).toBeGreaterThan(pts[0].y);
    await expect(runTool("compare", { discipline: "heart", change: { contractility: 1 }, metric: "psnr" }, c("student"))).rejects.toThrow(/must be one of/);
  });
  it("validates quizzes and writes scripts", async () => {
    await expect(runTool("make_quiz", { questions: [{ prompt: "?", options: ["a", "b", "c"], answer: 7, why: "x" }] }, c("student"))).rejects.toThrow();
    const s = await runTool("get_script", { discipline: "mri", params: { r: 3 }, library: "komamri" }, c("researcher"));
    expect(String(s.output.file)).toMatch(/\.jl$/);
    await expect(runTool("get_script", { discipline: "neuro", library: "komamri" }, c("student"))).rejects.toThrow(/mne/);
  });
});

describe("answers without a language model", () => {
  it.each([
    ["Simula una resonancia espiral a 0,55 T con R = 4", { discipline: "mri", params: { b0: 0.55, r: 4, trajectory: "spiral" } }],
    ["Simulate a brain MRI with cartesian undersampling at R = 5", { discipline: "mri", params: { r: 5, trajectory: "cartesian" } }],
    ["Simuliere eine Lunge mit ARDS, VT 8 und PEEP 10", { discipline: "lung", params: { vt: 8, peep: 10, aeration: 0.35 } }],
    ["Simula un EEG con parpadeos y sin ICA", { discipline: "neuro", params: { eog: 150, ica: false } }],
    ["Simula un corazón con contractilidad débil", { discipline: "heart", params: { contractility: 1.1 } }],
    ["Simulate a cardiac radial MRI at R = 3 while the patient breathes", { discipline: "mri", params: { anatomy: "cardiac", r: 3, trajectory: "radial", motion: "respiratory" } }],
    ["Simuliere PhasorNet bei 0,05 T mit R = 3", { discipline: "mri", method: "ai", params: { b0: 0.05, r: 3 } }],
  ])("%s", (q, want) => expect(parseRequest(q)).toMatchObject(want));
  it("reads sweeps", () => {
    expect(parseRequest("Haz un barrido de λ para un cerebro espiral a 0,55 T, R = 4")).toMatchObject({ sweep: { parameter: "lambda" }, params: { b0: 0.55, r: 4, trajectory: "spiral" } });
    expect(parseRequest("Sweep R for a cartesian brain MRI")).toMatchObject({ sweep: { parameter: "r" }, params: { trajectory: "cartesian" } });
    expect(parseRequest("Variiere R für ein kartesisches Hirn-MRT")).toMatchObject({ sweep: { parameter: "r" } });
  });
  it("does not simulate when nobody asked", () => {
    expect(parseRequest("¿Cómo construye el espacio-k una imagen?")).toBeNull();
    expect(parseRequest("hello")).toBeNull();
  });
  it("offers without a model only what it can answer without one", async () => {
    const clock = { now: new Date("2027-01-01T15:00:00Z"), zone: "America/Santiago" };
    for (const lang of LANGS) for (const p of PROFILES) for (const q of dictionaries[lang].chat.profiles[p].offline) {
      if (readIntent(q, lang, clock)) continue;
      const plan = await localPlan(q, p, lang, null);
      expect(plan.some((s) => s.card || s.tool || (s.text ?? "").includes("http")), `${lang} ${p}: ${q}`).toBe(true);
      if (p === "patient") expect(plan.some((s) => s.card?.kind === "visit"), q).toBe(false);
    }
  }, 60_000);
  it("suggests different questions to each person, and not only about scans", () => {
    for (const lang of LANGS) {
      const all = PROFILES.flatMap((p) => dictionaries[lang].chat.profiles[p].starters);
      expect(new Set(all).size).toBe(16);
      expect(all.filter((q) => /MRI|MRT|resonancia/i.test(q)).length).toBeLessThanOrEqual(2);
    }
  });
  it("gives priority to urgent signs", async () => {
    expect((await localPlan("me duele el pecho", "patient", "es", "emergency")).length).toBe(1);
    expect((await localPlan("me duele la rodilla hace un mes", "patient", "es", null))[1].card?.kind).toBe("triage");
    expect(demoFor("¿Por qué tengo que quedarme quieto?")).toBe("stay_still");
  });
});

describe("references", () => {
  it("finds identifiers", () => expect(references("See doi:10.1002/mrm.21391, arXiv:1909.05479 and PMID: 12345678.")).toEqual(["10.1002/mrm.21391", "arxiv:1909.05479", "pmid:12345678"]));
  it("flags only what nobody returned", () => {
    expect(uncheckedReferences("10.1234/made.up and 10.5555/real.1", ['{"url":"https://doi.org/10.5555/real.1"}'])).toEqual(["10.1234/made.up"]);
    expect(uncheckedReferences(`See ${GUIDES[0].source.url}`, [])).toEqual([]);
  });
});

describe("model exchange", () => {
  it("keeps the instructions stable and different per profile", () => {
    const all = PROFILES.map((p) => systemPrompt(p, "es"));
    expect(new Set(all).size).toBe(4);
    expect(systemPrompt("patient", "es")).toBe(all[0]);
    expect(all[0]).toMatch(/do not diagnose/);
    expect(all[0]).not.toMatch(/Simulator parameters/);
    expect(all[3]).toMatch(/report_finding/);
  });
  it("packs history for the preview and trims it from the front", () => {
    const turns: Turn[] = [
      { role: "user", text: "one" }, { role: "assistant", text: "", calls: [{ id: "1", name: "simulate", input: {} }] }, { role: "tool", results: [{ id: "1", output: "RESULT" }] }, { role: "assistant", text: "two", calls: [] }, { role: "user", text: "three" },
    ];
    const packed = previewTurns("SYS", turns, 100_000);
    expect(packed.map((t) => t.role)).toEqual(["user", "assistant", "user"]);
    expect(packed[0].content).toMatch(/^<instructions>\nSYS/);
    expect(packed[2].content).toMatch(/RESULT/);
    const small = previewTurns("SYS", [{ role: "user", text: "x".repeat(5000) }, { role: "assistant", text: "y", calls: [] }, { role: "user", text: "last" }], 2000);
    expect(small).toHaveLength(1);
    expect(small[0].content).toMatch(/last$/);
  });
  it("runs tools through the preview and separates the text around them", async () => {
    const seen: string[] = [];
    const sample = Object.assign(async (_: unknown, o: { onText: (p: { text: string }) => void; tools: { name: string; execute: (i: unknown) => Promise<string> }[] }) => {
      o.onText({ text: "Before." });
      expect(await o.tools.find((t) => t.name === "simulate")!.execute({ discipline: "lung" })).toBe("OUT");
      o.onText({ text: "Before. After." });
      return { text: "Before. After." };
    }, { limits: async () => ({}) }) as unknown as Preview["sample"];
    const out = await askPreview({ sample, web: false, pictures: 0, maxBytes: 1e6 }, { profile: "student", lang: "en", turns: [{ role: "user", text: "hi" }], execute: async () => ({ output: "OUT" }), onText: (t) => seen.push(t), signal: new AbortController().signal, web: false });
    expect(seen).toEqual(["Before.", "After.", "After."]);
    expect(out.turns.map((t) => t.role)).toEqual(["assistant", "tool", "assistant"]);
  });
  it("parses server events split at any byte", async () => {
    const bytes = new TextEncoder().encode('data: {"type":"text","text":"ñandú"}\n\ndata: {"type":"end","stop":"done","text":"ñandú","calls":[]}\n\n');
    const body = new ReadableStream<Uint8Array>({ start(ctl) { for (const b of bytes) ctl.enqueue(Uint8Array.of(b)); ctl.close(); } });
    const got = [];
    for await (const e of events(body)) got.push(e.type);
    expect(got).toEqual(["text", "end"]);
  });
});
