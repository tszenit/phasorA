import { describe, expect, it } from "vitest";
import { CALCULATORS, calcStart, calculate } from "../src/data/calculators";
import { readItem, toScans } from "../src/services/exam/dicom";
import { healthText, readApple, readTable, sampleHealth, trends } from "../src/services/exam/health";
import { flagOf, printed, readings, readLabs } from "../src/services/exam/labs";
import { readFiles } from "../src/services/exam/read";
import { scrub } from "../src/services/exam/scrub";

describe("lab results", () => {
  const report = `Laboratorio Central
Nombre: Juana Pérez Soto   RUT: 12.345.678-5
Edad: 54 años   Sexo: F
Fecha: 12-03-2026
GLUCOSA EN AYUNAS      112  mg/dL    70 - 100
Hemoglobina  *  11,2 g/dL  [12,0 - 16,0]
Leucocitos 7.500 /uL 4.000 - 10.000
Plaquetas 250.000 /uL 150.000 - 400.000
Colesterol total 210 mg/dL Deseable: < 200
Colesterol HDL 45 mg/dL > 50
Vitamina B12 340 pg/mL 200 - 900
HbA1c 5,4 % 4,0 - 5,6
TSH 2.15 uUI/mL 0.40 a 4.00
Observación: muestra sin hemólisis`;
  const by = (name: string) => readLabs(report).find((r) => r.name.startsWith(name));
  it("compares each value with the range printed next to it", () => {
    expect(by("GLUCOSA")).toMatchObject({ value: "112", unit: "mg/dL", flag: "high" });
    expect(by("Hemoglobina")).toMatchObject({ value: "11,2", unit: "g/dL", range: "12,0 - 16,0", flag: "low" });
    expect(by("Leucocitos")).toMatchObject({ value: "7.500", flag: "in" });
    expect(by("Plaquetas")?.flag).toBe("in");
    expect(by("Colesterol total")).toMatchObject({ value: "210", unit: "mg/dL", flag: "high" });
    expect(by("Colesterol HDL")?.flag).toBe("low");
    expect(by("Vitamina B12")).toMatchObject({ value: "340", flag: "in" });
    expect(by("HbA1c")).toMatchObject({ value: "5,4", flag: "in" });
    expect(by("TSH")).toMatchObject({ value: "2.15", flag: "in" });
    expect(readLabs(report)).toHaveLength(9);
  });
  it("does not guess when a number can be read two ways", () => {
    expect(readings("1.234")).toEqual([1.234, 1234]);
    expect(flagOf("1.234", "0,4", "4,0")).toBe("unknown");
    expect(flagOf("12", null, null)).toBe("unknown");
  });
  it("finds numbers that are not in the document", () => {
    expect(printed("11.2", report)).toBe(true);
    expect(printed("13.9", report)).toBe(false);
  });
  it("takes out who the person is and keeps what matters", () => {
    const { text, removed } = scrub(`${report}\nCorreo juana@mail.cl fono +56 9 8765 4321`);
    expect(text).not.toMatch(/Juana|Pérez|12\.345\.678|juana@|8765/);
    expect(text).toMatch(/Edad: 54 años/);
    expect(removed).toBeGreaterThanOrEqual(4);
    expect(readLabs(text)).toHaveLength(9);
  });
});

describe("calculators", () => {
  const run = (id: string, v: Record<string, number | string | boolean>) => {
    const calc = CALCULATORS.find((c) => c.id === id)!;
    const r = calculate(calc, { ...calcStart(calc), ...v });
    if (!("result" in r)) throw new Error(JSON.stringify(r));
    return r.result.lines.map((l) => l.value);
  };
  it("match hand-computed values", () => {
    expect(run("egfr", { sex: "male", age: 50, creatinine: 1 })[0]).toBeCloseTo(91.7, 0);
    expect(run("egfr", { sex: "female", age: 50, creatinine: 1 })[0]).toBeCloseTo(68.6, 0);
    expect(run("clearance", { sex: "male", age: 60, weight: 72, creatinine: 1 })[0]).toBeCloseTo(80, 5);
    expect(run("gap", { na: 140, cl: 100, hco3: 20, albumin: 2.4 })).toEqual([20, 25]);
    expect(run("gap", { na: 140, cl: 104, hco3: 12, albumin: "" })).toEqual([24]);
    expect(run("calcium", { calcium: 8, albumin: 2 })[0]).toBeCloseTo(9.6, 5);
    expect(run("qtc", { qt: 400, hr: 60 })).toEqual([400, 400]);
    expect(run("qtc", { qt: 360, hr: 100 })[1]).toBeCloseTo(464.8, 0);
    expect(run("af", { age: 76, sex: "female", htn: true })).toEqual([3, 4]);
    expect(run("pe", { dvt: true, fast: true })[0]).toBe(4.5);
    expect(run("ventilation", { sex: "male", height: 175 })[0]).toBeCloseTo(70.6, 1);
    expect(run("oxygen", { pao2: 60, fio2: 60 })[0]).toBeCloseTo(100, 5);
    expect(run("body", { weight: 70, height: 170, sys: 120, dia: 80 }).map((v) => Number(v.toFixed(2)))).toEqual([24.22, 1.82, 93.33]);
  });
  it("refuse to compute with missing or impossible values", () => {
    const calc = CALCULATORS.find((c) => c.id === "egfr")!;
    expect(calculate(calc, { sex: "male", age: 400 })).toEqual({ missing: ["creatinine"], wrong: [expect.stringContaining("age")] });
  });
  it("have a unique id and a source each", () => {
    expect(new Set(CALCULATORS.map((c) => c.id)).size).toBe(CALCULATORS.length);
    for (const c of CALCULATORS) expect(c.source.url).toMatch(/^https:\/\/doi\.org\/10\./);
  });
});

/** The smallest valid file: explicit little endian, 16 bits signed */
function dicom(slice: number, value: number): Uint8Array {
  const out: number[] = [...new Array(128).fill(0), 68, 73, 67, 77];
  const put = (group: number, element: number, vr: string, bytes: number[]) => {
    if (bytes.length % 2) bytes.push(vr === "UI" ? 0 : 32);
    out.push(group & 255, group >> 8, element & 255, element >> 8, vr.charCodeAt(0), vr.charCodeAt(1));
    if (vr === "OW") out.push(0, 0, bytes.length & 255, (bytes.length >> 8) & 255, 0, 0); else out.push(bytes.length & 255, bytes.length >> 8);
    out.push(...bytes);
  };
  const s = (t: string) => [...t].map((c) => c.charCodeAt(0));
  const u = (v: number) => [v & 255, (v >> 8) & 255];
  put(2, 0x10, "UI", s("1.2.840.10008.1.2.1"));
  put(8, 0x60, "CS", s("CT"));
  put(0x10, 0x10, "PN", s("Perez^Juana"));
  put(0x20, 0x0e, "UI", s("1.2.3"));
  put(0x20, 0x13, "IS", s(String(9 - slice)));
  put(0x20, 0x32, "DS", s(`0\\0\\${slice * 5}`));
  put(0x20, 0x37, "DS", s("1\\0\\0\\0\\1\\0"));
  put(0x28, 0x02, "US", u(1)); put(0x28, 0x04, "CS", s("MONOCHROME2"));
  put(0x28, 0x10, "US", u(2)); put(0x28, 0x11, "US", u(3)); put(0x28, 0x30, "DS", s("0.5\\0.7"));
  put(0x28, 0x100, "US", u(16)); put(0x28, 0x101, "US", u(12)); put(0x28, 0x102, "US", u(11)); put(0x28, 0x103, "US", u(1));
  put(0x28, 0x1050, "DS", s("40")); put(0x28, 0x1051, "DS", s("400")); put(0x28, 0x1052, "DS", s("-24")); put(0x28, 0x1053, "DS", s("2"));
  put(0x7fe0, 0x10, "OW", Array.from({ length: 6 }, (_, i) => u((i ? 0 : value) & 0xfff)).flat());
  return new Uint8Array(out);
}

/** Stored, not compressed */
function zip(files: [string, Uint8Array][]): Uint8Array {
  const parts: number[] = [], dir: number[] = [];
  const u2 = (v: number) => [v & 255, (v >> 8) & 255], u4 = (v: number) => [...u2(v & 0xffff), ...u2(v >>> 16)];
  for (const [name, data] of files) {
    const n = [...name].map((c) => c.charCodeAt(0)), at = parts.length;
    const same = [...u2(0), ...u2(0), ...u4(0), ...u4(0), ...u4(data.length), ...u4(data.length), ...u2(n.length), ...u2(0)];
    parts.push(...u4(0x04034b50), ...u2(20), ...same, ...n, ...data);
    dir.push(...u4(0x02014b50), ...u2(20), ...u2(20), ...same, ...u2(0), ...u2(0), ...u2(0), ...u4(0), ...u4(at), ...n);
  }
  return new Uint8Array([...parts, ...dir, ...u4(0x06054b50), ...u2(0), ...u2(0), ...u2(files.length), ...u2(files.length), ...u4(dir.length), ...u4(parts.length), ...u2(0)]);
}

describe("scans", () => {
  it("orders the slices, applies the scale and never reads the name", async () => {
    const [scan, ...more] = toScans([dicom(1, -10), dicom(0, 7)].map((b) => readItem(b)!), (m) => m);
    expect(more).toHaveLength(0);
    expect(scan).toMatchObject({ count: 2, spacing: [0.5, 0.7], window: { w: 400, l: 40 }, modality: "CT", colour: false });
    expect((await scan.frame(0)).data[0]).toBe(7 * 2 - 24);
    expect((await scan.frame(1)).data[0]).toBe(-10 * 2 - 24);
    expect((await scan.frame(1)).data[1]).toBe(-24);
    expect(JSON.stringify(scan)).not.toMatch(/Perez/);
  });
  it("opens a scan disc: a zip with nameless files, folders and other things", async () => {
    const names = { document: "Doc", picture: "Pic", scan: "Scan" };
    const disc = zip([["DICOM/", new Uint8Array()], ["DICOM/IM1", dicom(0, 7)], ["DICOM/IM2", dicom(1, -10)], ["VIEWER.EXE", new Uint8Array([77, 90, 1, 2])]]);
    const { exams, problems } = await readFiles([new File([disc as BlobPart], "disc.zip")], names);
    expect(problems).toEqual([]);
    expect(exams).toMatchObject([{ kind: "scan", name: "Scan CT", scan: { count: 2 } }]);
    const junk = await readFiles([new File([zip([["a.exe", new Uint8Array([1, 2, 3])]]) as BlobPart], "b.zip")], names);
    expect(junk.problems).toMatchObject([{ name: "b.zip", code: "empty" }]);
  });
});

describe("watch data", () => {
  const record = (type: string, value: string, start: string, end = start, source = "Watch", unit = "count") => `<Record type="${type}" sourceName="${source}" unit="${unit}" creationDate="x" startDate="${start}" endDate="${end}" value="${value}"/>\n`;
  const xml = `<HealthData>${record("HKQuantityTypeIdentifierRestingHeartRate", "60", "2026-12-01 08:00:00 -0300")}${record("HKQuantityTypeIdentifierStepCount", "4000", "2026-12-01 09:00:00 -0300")}${record("HKQuantityTypeIdentifierStepCount", "3000", "2026-12-01 09:00:00 -0300", undefined, "iPhone")}${record("HKQuantityTypeIdentifierStepCount", "1000", "2026-12-01 23:50:00 -0300")}${record("HKQuantityTypeIdentifierOxygenSaturation", "0.97", "2026-12-01 03:00:00 -0300")}${record("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisAsleepCore", "2026-12-01 23:00:00 -0300", "2026-12-02 03:00:00 -0300")}${record("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisAsleepUnspecified", "2026-12-02 02:00:00 -0300", "2026-12-02 06:30:00 -0300", "iPhone")}${record("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisInBed", "2026-12-01 21:00:00 -0300", "2026-12-02 08:00:00 -0300")}</HealthData>`;
  it("reads an export in pieces, without counting twice", async () => {
    const bytes = new TextEncoder().encode(xml);
    for (const step of [7, 100_000]) {
      const stream = new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < bytes.length; i += step) c.enqueue(bytes.slice(i, i + step)); c.close(); } });
      expect(await readApple(stream)).toEqual([{ date: "2026-12-01", v: { resting: 60, steps: 5000, oxygen: 97 } }, { date: "2026-12-02", v: { sleep: 7.5 } }]);
    }
  });
  it("reads tables in several forms", () => {
    expect(readTable("Date,Average heart rate (bpm),Step count\n2026-12-01,71.5,\"8,200\"\n2026-12-02,,900")).toEqual([{ date: "2026-12-01", v: { heart: 71.5, steps: 8200 } }, { date: "2026-12-02", v: { steps: 900 } }]);
    expect(readTable("Fecha;Pulso en reposo;Sueño\n13-12-2026;58;7:30\n14-12-2026;59,5;6,5")).toEqual([{ date: "2026-12-13", v: { resting: 58, sleep: 7.5 } }, { date: "2026-12-14", v: { resting: 59.5, sleep: 6.5 } }]);
    expect(readTable("hola\nque tal")).toEqual([]);
  });
  it("compares the week with the same person, and says when it cannot", () => {
    const data = sampleHealth(new Date("2026-12-31T12:00:00Z"));
    const by = Object.fromEntries(trends(data.days).map((t) => [t.id, t.change]));
    expect(by).toMatchObject({ resting: "up", hrv: "down", steps: "down", oxygen: "usual" });
    expect(trends(data.days.slice(-5)).every((t) => t.change === "unknown")).toBe(true);
    expect(healthText(data)).toMatch(/SIMULATED EXAMPLE/);
  });
});

describe("what a clinician writes on one line", () => {
  const kept: [string, RegExp, RegExp | null][] = [
    ["Paciente: mujer de 64 años con disnea súbita tras cirugía", /mujer de 64 años con disnea súbita tras cirugía/, null],
    ["Paciente: Rosa Soto Díaz, 64 años, disnea súbita", /64 años, disnea súbita/, /Rosa|Soto|Díaz/],
    ["Paciente: rosa soto, 64 años", /64 años/, /rosa|soto/],
    ["Paciente: SOTO DIAZ, ROSA Edad: 64 años", /Edad: 64 años/, /SOTO|ROSA/],
    ["Paciente Juan Pérez de 40 años con fiebre", /de 40 años con fiebre/, /Juan|Pérez/],
    ["Paciente: Rosa Soto, hipertensa, usa losartán", /hipertensa, usa losartán/, /Rosa|Soto/],
    ["Paciente: diabético, 70 años", /diabético, 70 años/, null],
    ["Nombre: Rosa Soto. Disnea desde ayer", /Disnea desde ayer/, /Rosa|Soto/],
    ["Orden: hemograma y TSH", /Orden: hemograma y TSH/, null],
    ["Orden: 445566", /Orden/, /445566/],
    ["La Sra. Carmen Rojas refiere dolor. Dr. Díaz la vio ayer", /refiere dolor\..*la vio ayer/, /Carmen|Rojas|Díaz/],
    ["Patient: 64 year old woman with chest pain", /64 year old woman with chest pain/, null],
    ["Patient: Mary Ann Smith, 64, chest pain", /64, chest pain/, /Mary|Smith/],
    ["Patientin: Anna Müller, 64 Jahre, Atemnot", /64 Jahre, Atemnot/, /Anna|Müller/],
  ];
  it.each(kept)("%s", (text, stays, goes) => {
    const out = scrub(text).text;
    expect(out).toMatch(stays);
    if (goes) expect(out).not.toMatch(goes); else expect(out).toBe(text);
  });
});
