/** Labels whose value names a person or a place. Age and sex stay: they matter to read a result. */
const LABEL = "nombre(?:s| completo| del paciente)?|apellidos?|paciente|r\\.?u\\.?[tn]\\.?|c[eé]dula|dni|pasaporte|direcci[oó]n|domicilio|comuna|tel[eé]fono|fono|celular|correo|e-?mail|fecha de nac(?:imiento|\\.)?|f\\.? ?nac\\.?|nacimiento|m[eé]dico(?: solicitante| tratante)?|solicitante|solicitado por|dr\\.?a?|profesional|ficha(?: cl[ií]nica)?|n[°ºo]\\.? ?(?:de )?(?:orden|ficha|atenci[oó]n|petici[oó]n)|orden|folio|patient(?: name| id)?|full name|name|surname|date of birth|birth ?date|dob|mrn|address|phone|physician|referring(?: physician)?|ordered by|accession(?: number)?|patient(?:in)?(?:enname)?|vorname|nachname|geburtsdatum|geb\\.?|geboren(?: am)?|anschrift|adresse|telefon|versicherten(?:nummer|-?nr\\.?)|arzt|einsender|auftrags(?:nummer|-?nr\\.?)";
const FIELD = new RegExp(`(^|[\\s|(])((?:${LABEL}))[ \\t]*[:：][ \\t]*([^\\n|]*?)(?=\\s{2,}|\\n|\\||$)`, "giu");
/** Labels followed by a name, where the case itself often continues on the same line. */
const PERSON = /^(?:nombre|apellido|paciente|m[eé]dico|solicita|dr|profesional|patient|full name|name|surname|physician|referring|ordered|vorname|nachname|arzt|einsender)/iu;
/** Labels that are identifiers only when a number follows: "Orden: hemograma" is an instruction. */
const NUMBER = /^(?:orden|folio|ficha|n[°ºo][. ])/iu;
/** Where a name ends and the case starts. */
const CASE = new RegExp(
  "\\d|(?<=\\p{L}{3})[.;:]\\s|[(]|(?<![\\p{L}])(?:" + [
    "edad|sexo|g[eé]nero|mujer|hombre|var[oó]n|femenin[oa]|masculin[oa]|ni[ñn][oa]|adult[oa]|joven|lactante|escolar|adolescente|embarazada|gestante|puérpera|jubilad[oa]",
    "con|sin|que|quien|de \\d|refiere|consulta|presenta|acude|ingresa|derivad[oa]|control|antecedentes?|diagn[oó]stico|diab[eé]tic[oa]|hipertens[oa]|asm[aá]tic[oa]|fumador[a]?|al[eé]rgic[oa]|obes[oa]|epoc|hta|dm2?",
    "age|sex|gender|woman|man|male|female|girl|boy|child|infant|adult|pregnant|with|without|who|presents?|presenting|reports?|complains?|history|diabetic|hypertensive|asthmatic|smoker|allergic|copd|htn",
    "alter|geschlecht|weiblich|männlich|frau mit|mann mit|kind|mit|ohne|klagt|stellt|seit|schwanger|diabetiker(?:in)?|raucher(?:in)?|hypertonie|asthma",
  ].join("|") + ")(?![\\p{L}])", "iu");
/** A title, or the word patient, then a capitalised name. */
const TITLED = /(?<![\p{L}])((?:[Ss]ra?|[Ss]rta|[Dd]ra?|Mrs?|Ms)\.|(?:[Dd]on|[Dd]oña|Herrn?|Frau|Señora?|señora?|Mrs?|Ms))[ \t]+\p{Lu}\p{L}+(?:[ \t]+(?:(?:de|del|la|von|van)[ \t]+)*\p{Lu}\p{L}+){0,3}|(?<![\p{L}])([Pp]acient[e]?|PACIENTE|[Pp]atient(?:in)?)[ \t]+\p{Lu}\p{L}+(?:[ \t]+(?:(?:de|del|la|von|van)[ \t]+)*\p{Lu}\p{L}+){1,3}/gu;
const LOOSE: RegExp[] = [
  /\b\d{1,2}\.?\d{3}\.?\d{3}\s?-\s?[\dkK]\b/g, // Chilean RUT
  /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.\p{L}{2,}/gu,
  /(?:\+\d{1,3}[ .-]?(?:\(?\d{1,4}\)?[ .-]?)?\d{3,4}[ .-]?\d{3,4}|\b9[ .-]?\d{4}[ .-]?\d{4})\b/g,
];
export const REMOVED = "[…]";

/** Takes out what identifies a person. It cannot find everything, so the person is asked to look before sending. */
export function scrub(text: string): { text: string; removed: number } {
  let removed = 0;
  let out = text.replace(FIELD, (whole, before: string, label: string, value: string) => {
    if (!value.trim() || value.trim() === REMOVED) return whole;
    if (NUMBER.test(label) && !/^\S*\d/.test(value)) return whole;
    const rest = PERSON.test(label) ? value.slice(value.search(CASE) < 0 ? value.length : value.search(CASE)) : "";
    if (rest === value) return whole;
    removed++;
    return `${before}${label}: ${REMOVED}${rest && !/^[.;:]/.test(rest) ? " " : ""}${rest}`;
  });
  out = out.replace(TITLED, (whole, title?: string, patient?: string) => {
    const word = title ?? patient ?? "", name = whole.slice(word.length).trim();
    if (name.search(CASE) === 0) return whole;
    removed++;
    return `${word} ${REMOVED}`;
  });
  for (const p of LOOSE) out = out.replace(p, () => { removed++; return REMOVED; });
  return { text: out, removed };
}
