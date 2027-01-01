import type { Localized } from "../i18n";

/** Clinical formulas computed by code, never by the model. Every one names where it comes from. */
export type CalcField =
  | { key: string; label: Localized; kind: "number"; unit: string; min: number; max: number; start: number; digits?: number; /** The formula still gives a result without it */ optional?: boolean }
  | { key: string; label: Localized; kind: "choice"; options: { value: string; label: Localized }[] }
  | { key: string; label: Localized; kind: "check" };
export interface CalcLine { label: Localized; value: number; digits: number; unit: string; main?: boolean }
export interface CalcResult { lines: CalcLine[]; reading?: Localized }
export type CalcInput = Record<string, number | string | boolean>;
export interface Calculator { id: string; name: Localized; fields: CalcField[]; note: Localized; source: { label: string; url: string }; run(v: Record<string, never>): CalcResult }

const L = (en: string, es: string, de: string): Localized => ({ en, es, de });
const n = (key: string, label: Localized, unit: string, min: number, max: number, start: number, digits = 0): Extract<CalcField, { kind: "number" }> => ({ key, label, kind: "number", unit, min, max, start, digits });
const c = (key: string, en: string, es: string, de: string): CalcField => ({ key, label: L(en, es, de), kind: "check" });
const SEX: CalcField = { key: "sex", label: L("Sex", "Sexo", "Geschlecht"), kind: "choice", options: [{ value: "female", label: L("Female", "Mujer", "Weiblich") }, { value: "male", label: L("Male", "Hombre", "Männlich") }] };
const AGE = n("age", L("Age", "Edad", "Alter"), "", 18, 110, 60);
const WEIGHT = n("weight", L("Weight", "Peso", "Gewicht"), "kg", 30, 250, 70, 1);
const HEIGHT = n("height", L("Height", "Estatura", "Größe"), "cm", 130, 220, 168);
const CREATININE = n("creatinine", L("Creatinine", "Creatinina", "Kreatinin"), "mg/dL", 0.2, 20, 1, 2);
const ALBUMIN = n("albumin", L("Albumin", "Albúmina", "Albumin"), "g/dL", 0.5, 6, 4, 1);
const line = (label: Localized, value: number, digits: number, unit = "", main = true): CalcLine => ({ label, value, digits, unit, main });
type N = Record<string, number>; type B = Record<string, boolean>;
const points = (v: B, table: Record<string, number>) => Object.entries(table).reduce((s, [k, p]) => s + (v[k] ? p : 0), 0);
const POINTS = L("Points", "Puntaje", "Punkte");

const list: (Omit<Calculator, "run"> & { run(v: N & B & Record<string, string>): CalcResult })[] = [
  {
    id: "egfr", name: L("Kidney function (CKD-EPI 2021)", "Función renal (CKD-EPI 2021)", "Nierenfunktion (CKD-EPI 2021)"), fields: [SEX, AGE, CREATININE],
    note: L("Adults with stable creatinine. Not valid in acute kidney injury, pregnancy or extreme muscle mass.", "Adultos con creatinina estable. No sirve en daño renal agudo, embarazo ni masa muscular extrema.", "Erwachsene mit stabilem Kreatinin. Nicht gültig bei akuter Nierenschädigung, Schwangerschaft oder extremer Muskelmasse."),
    source: { label: "Inker, NEJM 2021", url: "https://doi.org/10.1056/NEJMoa2102953" },
    run: (v) => {
      const f = v.sex === "female", k = f ? 0.7 : 0.9, r = v.creatinine / k;
      const g = 142 * Math.min(r, 1) ** (f ? -0.241 : -0.302) * Math.max(r, 1) ** -1.2 * 0.9938 ** v.age * (f ? 1.012 : 1);
      const stage = g >= 90 ? "G1" : g >= 60 ? "G2" : g >= 45 ? "G3a" : g >= 30 ? "G3b" : g >= 15 ? "G4" : "G5";
      return { lines: [line(L("eGFR", "VFG estimada", "eGFR"), g, 0, "mL/min/1.73 m²")], reading: L(`Category ${stage}. Chronic kidney disease needs three months or more, or markers of damage.`, `Categoría ${stage}. La enfermedad renal crónica exige tres meses o más, o marcadores de daño.`, `Kategorie ${stage}. Eine chronische Nierenkrankheit setzt mindestens drei Monate oder Schädigungsmarker voraus.`) };
    },
  },
  {
    id: "clearance", name: L("Creatinine clearance (Cockcroft-Gault)", "Clearance de creatinina (Cockcroft-Gault)", "Kreatinin-Clearance (Cockcroft-Gault)"), fields: [SEX, AGE, WEIGHT, CREATININE],
    note: L("Many drug labels adjust the dose with this one. Decide which weight to use in obesity.", "Muchas fichas de fármacos ajustan la dosis con esta fórmula. En obesidad, decide qué peso usar.", "Viele Fachinformationen passen die Dosis damit an. Bei Adipositas ist zu entscheiden, welches Gewicht gilt."),
    source: { label: "Cockcroft & Gault, Nephron 1976", url: "https://doi.org/10.1159/000180580" },
    run: (v) => ({ lines: [line(L("Clearance", "Clearance", "Clearance"), ((140 - v.age) * v.weight) / (72 * v.creatinine) * (v.sex === "female" ? 0.85 : 1), 0, "mL/min")] }),
  },
  {
    id: "gap", name: L("Anion gap", "Anion gap", "Anionenlücke"), fields: [n("na", L("Sodium", "Sodio", "Natrium"), "mEq/L", 100, 180, 140), n("cl", L("Chloride", "Cloro", "Chlorid"), "mEq/L", 60, 150, 104), n("hco3", L("Bicarbonate", "Bicarbonato", "Bikarbonat"), "mEq/L", 2, 50, 24), { ...ALBUMIN, optional: true }],
    note: L("Without potassium. The usual range depends on the analyser of each laboratory.", "Sin potasio. El rango habitual depende del equipo de cada laboratorio.", "Ohne Kalium. Der übliche Bereich hängt vom Gerät des Labors ab."),
    source: { label: "Figge, Crit Care Med 1998", url: "https://doi.org/10.1097/00003246-199811000-00019" },
    run: (v) => { const g = v.na - v.cl - v.hco3; return { lines: [line(L("Anion gap", "Anion gap", "Anionenlücke"), g, 0, "mEq/L"), ...(v.albumin === undefined ? [] : [line(L("Corrected for albumin", "Corregido por albúmina", "Albuminkorrigiert"), g + 2.5 * (4.4 - v.albumin), 0, "mEq/L")])] }; },
  },
  {
    id: "calcium", name: L("Corrected calcium", "Calcio corregido", "Korrigiertes Kalzium"), fields: [n("calcium", L("Total calcium", "Calcio total", "Gesamtkalzium"), "mg/dL", 4, 20, 9, 1), ALBUMIN],
    note: L("Uses 0.8 per g/dL, the common version; the original paper used 1.0. If the decision depends on it, measure ionised calcium.", "Usa 0,8 por g/dL, la versión común; el trabajo original usó 1,0. Si la decisión depende de esto, mide calcio iónico.", "Verwendet 0,8 pro g/dL, die übliche Fassung; die Originalarbeit nahm 1,0. Hängt die Entscheidung davon ab, ionisiertes Kalzium messen."),
    source: { label: "Payne, BMJ 1973", url: "https://doi.org/10.1136/bmj.4.5893.643" },
    run: (v) => ({ lines: [line(L("Corrected calcium", "Calcio corregido", "Korrigiertes Kalzium"), v.calcium + 0.8 * (4 - v.albumin), 1, "mg/dL")] }),
  },
  {
    id: "qtc", name: L("Corrected QT", "QT corregido", "Korrigiertes QT"), fields: [n("qt", L("Measured QT", "QT medido", "Gemessenes QT"), "ms", 200, 700, 400), n("hr", L("Heart rate", "Frecuencia cardíaca", "Herzfrequenz"), "/min", 30, 220, 70)],
    note: L("Bazett overcorrects at high heart rates and undercorrects at low ones. Measure by hand if the value matters.", "Bazett sobrecorrige con frecuencias altas y subcorrige con bajas. Mide a mano si el valor importa.", "Bazett überkorrigiert bei hoher und unterkorrigiert bei niedriger Frequenz. Bei wichtigen Werten von Hand messen."),
    source: { label: "Fridericia, 1920 (2003)", url: "https://doi.org/10.1046/j.1542-474X.2003.08413.x" },
    run: (v) => { const rr = 60 / v.hr; return { lines: [line(L("Fridericia", "Fridericia", "Fridericia"), v.qt / Math.cbrt(rr), 0, "ms"), line(L("Bazett", "Bazett", "Bazett"), v.qt / Math.sqrt(rr), 0, "ms")] }; },
  },
  {
    id: "af", name: L("Stroke risk in atrial fibrillation (CHA₂DS₂-VA)", "Riesgo de ACV en fibrilación auricular (CHA₂DS₂-VA)", "Schlaganfallrisiko bei Vorhofflimmern (CHA₂DS₂-VA)"),
    fields: [AGE, SEX, c("hf", "Heart failure", "Insuficiencia cardíaca", "Herzinsuffizienz"), c("htn", "Hypertension", "Hipertensión", "Hypertonie"), c("dm", "Diabetes", "Diabetes", "Diabetes"), c("stroke", "Previous stroke, TIA or embolism", "ACV, TIA o embolia previa", "Früherer Schlaganfall, TIA oder Embolie"), c("vascular", "Vascular disease", "Enfermedad vascular", "Gefäßerkrankung")],
    note: L("The 2024 European guideline drops sex from the score. The older version is shown for comparison.", "La guía europea 2024 quita el sexo del puntaje. La versión anterior se muestra para comparar.", "Die europäische Leitlinie 2024 streicht das Geschlecht. Die ältere Fassung steht zum Vergleich."),
    source: { label: "ESC 2024", url: "https://doi.org/10.1093/eurheartj/ehae176" },
    run: (v) => {
      const s = points(v, { hf: 1, htn: 1, dm: 1, stroke: 2, vascular: 1 }) + (v.age >= 75 ? 2 : v.age >= 65 ? 1 : 0);
      return {
        lines: [line(L("CHA₂DS₂-VA", "CHA₂DS₂-VA", "CHA₂DS₂-VA"), s, 0), line(L("CHA₂DS₂-VASc", "CHA₂DS₂-VASc", "CHA₂DS₂-VASc"), s + (v.sex === "female" ? 1 : 0), 0, "", false)],
        reading: s >= 2 ? L("Guideline: anticoagulation is recommended. Weigh bleeding risk.", "Guía: se recomienda anticoagular. Pondera el riesgo de sangrado.", "Leitlinie: Antikoagulation empfohlen. Blutungsrisiko abwägen.") : s === 1 ? L("Guideline: anticoagulation should be considered.", "Guía: se debe considerar anticoagular.", "Leitlinie: Antikoagulation sollte erwogen werden.") : L("Guideline: low risk by this score.", "Guía: riesgo bajo según este puntaje.", "Leitlinie: geringes Risiko nach diesem Score."),
      };
    },
  },
  {
    id: "pe", name: L("Pulmonary embolism (Wells)", "Embolia pulmonar (Wells)", "Lungenembolie (Wells)"),
    fields: [c("dvt", "Clinical signs of deep vein thrombosis", "Signos clínicos de trombosis venosa profunda", "Klinische Zeichen einer tiefen Venenthrombose"), c("likely", "Embolism is the most likely diagnosis", "La embolia es el diagnóstico más probable", "Embolie ist die wahrscheinlichste Diagnose"), c("fast", "Heart rate above 100 /min", "Frecuencia cardíaca sobre 100 /min", "Herzfrequenz über 100 /min"), c("still", "Immobilised or operated in the last 4 weeks", "Inmovilización o cirugía en las últimas 4 semanas", "Immobilisiert oder operiert in den letzten 4 Wochen"), c("before", "Previous thrombosis or embolism", "Trombosis o embolia previa", "Frühere Thrombose oder Embolie"), c("blood", "Haemoptysis", "Hemoptisis", "Hämoptyse"), c("cancer", "Active cancer", "Cáncer activo", "Aktive Krebserkrankung")],
    note: L("For stable patients in whom you already suspect embolism. Do not use it to screen.", "Para pacientes estables en quienes ya sospechas embolia. No sirve como tamizaje.", "Für stabile Patienten mit bereits bestehendem Verdacht. Nicht zum Screening."),
    source: { label: "Wells, Thromb Haemost 2000", url: "https://doi.org/10.1055/s-0037-1613830" },
    run: (v) => { const s = points(v, { dvt: 3, likely: 3, fast: 1.5, still: 1.5, before: 1.5, blood: 1, cancer: 1 }); return { lines: [line(POINTS, s, 1)], reading: s > 4 ? L("Embolism likely: imaging.", "Embolia probable: imagen.", "Embolie wahrscheinlich: Bildgebung.") : L("Embolism unlikely: a negative D-dimer allows ruling it out.", "Embolia improbable: un dímero D negativo permite descartarla.", "Embolie unwahrscheinlich: ein negatives D-Dimer erlaubt den Ausschluss.") }; },
  },
  {
    id: "pneumonia", name: L("Pneumonia severity (CURB-65)", "Gravedad de neumonía (CURB-65)", "Schweregrad der Pneumonie (CURB-65)"),
    fields: [c("confusion", "New confusion", "Confusión nueva", "Neue Verwirrtheit"), c("urea", "Urea above 7 mmol/L (BUN about 20 mg/dL)", "Urea sobre 7 mmol/L (BUN aprox. 20 mg/dL)", "Harnstoff über 7 mmol/L (BUN etwa 20 mg/dL)"), c("breaths", "30 breaths per minute or more", "30 respiraciones por minuto o más", "30 Atemzüge pro Minute oder mehr"), c("pressure", "Systolic below 90 or diastolic 60 or lower", "Sistólica bajo 90 o diastólica de 60 o menos", "Systolisch unter 90 oder diastolisch höchstens 60"), c("old", "65 years or older", "65 años o más", "65 Jahre oder älter")],
    note: L("Community-acquired pneumonia. Oxygen need, social support and other diseases can outweigh the score.", "Neumonía adquirida en la comunidad. La necesidad de oxígeno, el apoyo social y otras enfermedades pueden pesar más que el puntaje.", "Ambulant erworbene Pneumonie. Sauerstoffbedarf, soziale Lage und Begleiterkrankungen können schwerer wiegen."),
    source: { label: "Lim, Thorax 2003", url: "https://doi.org/10.1136/thorax.58.5.377" },
    run: (v) => { const s = points(v, { confusion: 1, urea: 1, breaths: 1, pressure: 1, old: 1 }); return { lines: [line(POINTS, s, 0)], reading: s >= 3 ? L("High risk: hospital, and assess intensive care.", "Riesgo alto: hospitalizar y evaluar cuidados intensivos.", "Hohes Risiko: stationär, Intensivpflicht prüfen.") : s === 2 ? L("Intermediate risk: consider hospital.", "Riesgo intermedio: considerar hospitalizar.", "Mittleres Risiko: stationäre Aufnahme erwägen.") : L("Low risk: home treatment may be suitable.", "Riesgo bajo: el manejo en casa puede ser adecuado.", "Geringes Risiko: ambulante Behandlung kann geeignet sein.") }; },
  },
  {
    id: "sepsis", name: L("Infection with poor outlook (qSOFA)", "Infección con mal pronóstico (qSOFA)", "Infektion mit schlechter Prognose (qSOFA)"),
    fields: [c("breaths", "22 breaths per minute or more", "22 respiraciones por minuto o más", "22 Atemzüge pro Minute oder mehr"), c("mind", "Altered mental state", "Alteración de conciencia", "Veränderte Bewusstseinslage"), c("pressure", "Systolic pressure 100 mmHg or lower", "Presión sistólica de 100 mmHg o menos", "Systolischer Druck höchstens 100 mmHg")],
    note: L("A low score does not rule out sepsis. Do not use it alone to screen.", "Un puntaje bajo no descarta sepsis. No lo uses solo como tamizaje.", "Ein niedriger Wert schließt eine Sepsis nicht aus. Nicht allein zum Screening verwenden."),
    source: { label: "Sepsis-3, JAMA 2016", url: "https://doi.org/10.1001/jama.2016.0287" },
    run: (v) => { const s = points(v, { breaths: 1, mind: 1, pressure: 1 }); return { lines: [line(POINTS, s, 0)], reading: s >= 2 ? L("Higher risk of death or long intensive care: look for organ failure now.", "Mayor riesgo de muerte o de cuidados intensivos prolongados: busca falla orgánica ahora.", "Höheres Risiko für Tod oder lange Intensivbehandlung: jetzt nach Organversagen suchen.") : L("Below the threshold. Repeat if the patient changes.", "Bajo el umbral. Repite si el paciente cambia.", "Unter der Schwelle. Bei Veränderung wiederholen.") }; },
  },
  {
    id: "ventilation", name: L("Protective ventilation", "Ventilación protectora", "Protektive Beatmung"), fields: [SEX, HEIGHT],
    note: L("Volume follows predicted weight, from height and sex, never real weight.", "El volumen se calcula con el peso predicho por estatura y sexo, nunca con el peso real.", "Das Volumen folgt dem vorhergesagten Gewicht aus Größe und Geschlecht, nie dem tatsächlichen."),
    source: { label: "ARDSNet, NEJM 2000", url: "https://doi.org/10.1056/NEJM200005043421801" },
    run: (v) => { const w = (v.sex === "female" ? 45.5 : 50) + 0.91 * (v.height - 152.4); return { lines: [line(L("Predicted weight", "Peso predicho", "Vorhergesagtes Gewicht"), w, 1, "kg"), line(L("Volume at 6 mL/kg", "Volumen a 6 mL/kg", "Volumen bei 6 mL/kg"), 6 * w, 0, "mL"), line(L("Volume at 8 mL/kg", "Volumen a 8 mL/kg", "Volumen bei 8 mL/kg"), 8 * w, 0, "mL", false)] }; },
  },
  {
    id: "oxygen", name: L("Oxygenation (PaO₂/FiO₂)", "Oxigenación (PaO₂/FiO₂)", "Oxygenierung (PaO₂/FiO₂)"), fields: [n("pao2", L("PaO₂", "PaO₂", "PaO₂"), "mmHg", 20, 600, 80), n("fio2", L("FiO₂", "FiO₂", "FiO₂"), "%", 21, 100, 40)],
    note: L("The ARDS categories need PEEP of 5 cmH₂O or more, plus the rest of the definition.", "Las categorías de SDRA exigen PEEP de 5 cmH₂O o más y el resto de la definición.", "Die ARDS-Kategorien setzen PEEP ab 5 cmH₂O und die übrige Definition voraus."),
    source: { label: "Berlin, JAMA 2012", url: "https://doi.org/10.1001/jama.2012.5669" },
    run: (v) => { const r = v.pao2 / (v.fio2 / 100); return { lines: [line(L("PaO₂/FiO₂", "PaO₂/FiO₂", "PaO₂/FiO₂"), r, 0, "mmHg")], reading: r <= 100 ? L("Range of severe ARDS.", "Rango de SDRA grave.", "Bereich eines schweren ARDS.") : r <= 200 ? L("Range of moderate ARDS.", "Rango de SDRA moderado.", "Bereich eines moderaten ARDS.") : r <= 300 ? L("Range of mild ARDS.", "Rango de SDRA leve.", "Bereich eines leichten ARDS.") : L("Above the ARDS range.", "Sobre el rango de SDRA.", "Über dem ARDS-Bereich.") }; },
  },
  {
    id: "body", name: L("Body size and pressure", "Tamaño corporal y presión media", "Körpermaße und Mitteldruck"), fields: [WEIGHT, HEIGHT, n("sys", L("Systolic", "Sistólica", "Systolisch"), "mmHg", 50, 260, 120), n("dia", L("Diastolic", "Diastólica", "Diastolisch"), "mmHg", 20, 160, 80)],
    note: L("Surface by Mosteller. Mean pressure estimated from a cuff reading.", "Superficie según Mosteller. Presión media estimada desde el manguito.", "Oberfläche nach Mosteller. Mitteldruck aus der Manschettenmessung geschätzt."),
    source: { label: "Mosteller, NEJM 1987", url: "https://doi.org/10.1056/NEJM198710223171717" },
    run: (v) => ({ lines: [line(L("Body mass index", "Índice de masa corporal", "Body-Mass-Index"), v.weight / (v.height / 100) ** 2, 1, "kg/m²"), line(L("Body surface", "Superficie corporal", "Körperoberfläche"), Math.sqrt((v.height * v.weight) / 3600), 2, "m²"), line(L("Mean pressure", "Presión media", "Mittlerer Druck"), (v.sys + 2 * v.dia) / 3, 0, "mmHg")] }),
  },
];
export const CALCULATORS = list as unknown as Calculator[];

/** Starting values of a form */
export const calcStart = (calc: Calculator): CalcInput => Object.fromEntries(calc.fields.map((f) => [f.key, f.kind === "number" ? f.start : f.kind === "check" ? false : f.options[0].value]));

/** Checks every value before computing. `missing` lists what was not given and `wrong` what is out of range. */
export function calculate(calc: Calculator, given: CalcInput): { result: CalcResult; values: CalcInput } | { missing: string[]; wrong: string[] } {
  const values: CalcInput = {}, missing: string[] = [], wrong: string[] = [];
  for (const f of calc.fields) {
    const v = given[f.key];
    if (f.kind === "check") { if (typeof v === "boolean") values[f.key] = v; else missing.push(f.key); }
    else if (v === undefined || v === "" || v === null) { if (f.kind === "choice" || !f.optional) missing.push(f.key); }
    else if (f.kind === "choice") { if (f.options.some((o) => o.value === v)) values[f.key] = v; else wrong.push(`${f.key}: ${f.options.map((o) => o.value).join(" | ")}`); }
    else { const x = Number(v); if (Number.isFinite(x) && x >= f.min && x <= f.max) values[f.key] = x; else wrong.push(`${f.key}: ${f.min}–${f.max} ${f.unit}`); }
  }
  return missing.length || wrong.length ? { missing, wrong } : { result: calc.run(values as Record<string, never>), values };
}
