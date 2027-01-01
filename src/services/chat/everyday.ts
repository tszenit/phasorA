import type { Lang } from "../../store/types";
import { plain } from "./safety";

/** What code answers exactly, so that no model has to guess it: the clock, the calendar and arithmetic. */
export interface Clock { now: Date; zone: string }
export const clockNow = (): Clock => ({ now: new Date(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });

const LOCALE: Record<Lang, string> = { en: "en-GB", es: "es-CL", de: "de-DE" };

/* ── Places ─────────────────────────────────────────────────────────────── */

const PLACES: Record<string, string> = {
  chile: "America/Santiago", argentina: "America/Argentina/Buenos_Aires", "buenos aires": "America/Argentina/Buenos_Aires", peru: "America/Lima", colombia: "America/Bogota", mexico: "America/Mexico_City", "ciudad de mexico": "America/Mexico_City", ecuador: "America/Guayaquil", quito: "America/Guayaquil",
  bolivia: "America/La_Paz", uruguay: "America/Montevideo", paraguay: "America/Asuncion", venezuela: "America/Caracas", brasil: "America/Sao_Paulo", brazil: "America/Sao_Paulo", brasilien: "America/Sao_Paulo", "sao paulo": "America/Sao_Paulo", "rio de janeiro": "America/Sao_Paulo",
  espana: "Europe/Madrid", spain: "Europe/Madrid", spanien: "Europe/Madrid", barcelona: "Europe/Madrid", francia: "Europe/Paris", france: "Europe/Paris", frankreich: "Europe/Paris", alemania: "Europe/Berlin", germany: "Europe/Berlin", deutschland: "Europe/Berlin", munich: "Europe/Berlin", munchen: "Europe/Berlin", hamburgo: "Europe/Berlin", hamburg: "Europe/Berlin", frankfurt: "Europe/Berlin",
  inglaterra: "Europe/London", england: "Europe/London", "reino unido": "Europe/London", londres: "Europe/London", "united kingdom": "Europe/London", italia: "Europe/Rome", italy: "Europe/Rome", italien: "Europe/Rome", roma: "Europe/Rome", rom: "Europe/Rome", milan: "Europe/Rome", suiza: "Europe/Zurich", switzerland: "Europe/Zurich", schweiz: "Europe/Zurich", viena: "Europe/Vienna", wien: "Europe/Vienna",
  portugal: "Europe/Lisbon", lisboa: "Europe/Lisbon", grecia: "Europe/Athens", atenas: "Europe/Athens", moscu: "Europe/Moscow", moskau: "Europe/Moscow", japon: "Asia/Tokyo", japan: "Asia/Tokyo", tokio: "Asia/Tokyo", china: "Asia/Shanghai", pekin: "Asia/Shanghai", beijing: "Asia/Shanghai", corea: "Asia/Seoul", seul: "Asia/Seoul", india: "Asia/Kolkata", delhi: "Asia/Kolkata", "nueva delhi": "Asia/Kolkata", dubai: "Asia/Dubai",
  "nueva york": "America/New_York", "new york": "America/New_York", boston: "America/New_York", miami: "America/New_York", washington: "America/New_York", "los angeles": "America/Los_Angeles", "san francisco": "America/Los_Angeles", "silicon valley": "America/Los_Angeles", houston: "America/Chicago", texas: "America/Chicago", sidney: "Australia/Sydney", "isla de pascua": "Pacific/Easter", "rapa nui": "Pacific/Easter", "easter island": "Pacific/Easter", "punta arenas": "America/Punta_Arenas",
};
const clean = (s: string) => plain(s).replace(/[¿?¡!.,;:"]/g, " ").replace(/\s+/g, " ").trim();

/** The time zone of a city or country. Countries with several zones are left out on purpose. */
export function zoneOf(place: string): string | null {
  const key = clean(place).replace(/^(el|la|los|las|the|der|die|das) /, "");
  if (!key) return null;
  if (PLACES[key]) return PLACES[key];
  const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.find((z) => plain(z) === key.replace(/ /g, "_")) ?? list.find((z) => plain(z.split("/").at(-1)!).replace(/_/g, " ") === key) ?? null;
}

/* ── Calendar ───────────────────────────────────────────────────────────── */

export interface Day { y: number; m: number; d: number }
const DAY = 86_400_000;
const utc = (x: Day) => Date.UTC(x.y, x.m - 1, x.d);
const fromUtc = (t: number): Day => { const d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
const real = (x: Day): Day | null => { const b = fromUtc(utc(x)); return b.y === x.y && b.m === x.m && b.d === x.d ? x : null; };
export const iso = (x: Day) => `${String(x.y).padStart(4, "0")}-${String(x.m).padStart(2, "0")}-${String(x.d).padStart(2, "0")}`;
export const daysBetween = (a: Day, b: Day) => Math.round((utc(b) - utc(a)) / DAY);
export const today = ({ now, zone }: Clock): Day => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month, d: p.day };
};
export function addTo(x: Day, n: number, unit: "day" | "week" | "month" | "year"): Day {
  if (unit === "day" || unit === "week") return fromUtc(utc(x) + n * (unit === "week" ? 7 : 1) * DAY);
  const months = x.y * 12 + (x.m - 1) + n * (unit === "year" ? 12 : 1);
  const y = Math.floor(months / 12), m = (months % 12) + 1;
  // 31 January plus one month is the last day of February
  return { y, m, d: Math.min(x.d, new Date(Date.UTC(y, m, 0)).getUTCDate()) };
}
export const sayDay = (x: Day, lang: Lang) => new Date(utc(x)).toLocaleDateString(LOCALE[lang], { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const sayTime = ({ now, zone }: Clock, lang: Lang) => now.toLocaleTimeString(LOCALE[lang], { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const MONTHS = [
  "enero|january|januar|jan", "febrero|february|februar|feb", "marzo|march|marz|mar", "abril|april|apr|abr", "mayo|may|mai", "junio|june|juni|jun", "julio|july|juli|jul", "agosto|august|aug|ago",
  "septiembre|setiembre|september|sept|sep", "octubre|october|oktober|oct|okt", "noviembre|november|nov", "diciembre|december|dezember|dec|dic|dez",
].map((m) => new RegExp(`^(?:${m})$`));
const monthOf = (w: string) => MONTHS.findIndex((m) => m.test(w)) + 1;
const FEASTS: [RegExp, number, number][] = [
  [/^(navidad|christmas|weihnachten)$/, 12, 25], [/^(nochebuena|christmas eve|heiligabend)$/, 12, 24], [/^(ano nuevo|new year'?s?( day)?|neujahr)$/, 1, 1], [/^(fiestas patrias|el dieciocho)$/, 9, 18], [/^(halloween)$/, 10, 31], [/^(fin de ano|new year's eve|silvester)$/, 12, 31],
];

/** Reads a date written in any of the three languages. Without a year it takes the next one, or the last one. */
export function readDay(text: string, from: Day, past = false): Day | null {
  const s = clean(text.replace(/(\d)\.(?=\s*\p{L})/gu, "$1 ").replace(/(\d)[./](?=\d)/g, "$1-")).replace(/^(el|la|the|am|den|dem|zum|zur|on) /, "").replace(/^(dia|day|tag) /, "");
  const near = (m: number, d: number): Day | null => {
    for (const y of past ? [from.y, from.y - 1, from.y - 2, from.y - 3, from.y - 4] : [from.y, from.y + 1, from.y + 2, from.y + 3, from.y + 4]) {
      const x = real({ y, m, d });
      if (x && (past ? daysBetween(x, from) >= 0 : daysBetween(from, x) >= 0)) return x;
    }
    return null;
  };
  if (/^(hoy|today|heute)$/.test(s)) return from;
  if (/^(manana|tomorrow|morgen)$/.test(s)) return addTo(from, 1, "day");
  if (/^(pasado manana|the day after tomorrow|ubermorgen)$/.test(s)) return addTo(from, 2, "day");
  if (/^(ayer|yesterday|gestern)$/.test(s)) return addTo(from, -1, "day");
  const feast = FEASTS.find(([r]) => r.test(s));
  if (feast) return near(feast[1], feast[2]);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return real({ y: +m[1], m: +m[2], d: +m[3] });
  m = /^(\d{1,2})-(\d{1,2})(?:-(\d{4}|\d{2}))?$/.exec(s);
  if (m) return m[3] ? real({ y: m[3].length === 2 ? 2000 + +m[3] : +m[3], m: +m[2], d: +m[1] }) : near(+m[2], +m[1]);
  m = /^(\d{1,2})(?:st|nd|rd|th|o)? (?:de |of )?([a-z]+)(?: (?:de |del )?(\d{4}))?$/.exec(s);
  const turned = m ? null : /^([a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(s);
  const [d, name, y] = m ? [m[1], m[2], m[3]] : turned ? [turned[2], turned[1], turned[3]] : ["", "", ""];
  const month = monthOf(name ?? "");
  if (!month) return null;
  return y ? real({ y: +y, m: month, d: +d }) : near(month, +d);
}

/* ── Arithmetic ─────────────────────────────────────────────────────────── */

const FUNCTIONS: Record<string, (x: number) => number> = { sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, round: Math.round };

/** Evaluates an expression with its own small grammar. Nothing in it can run code. */
export function compute(expression: string): number | null {
  const s = expression.toLowerCase().replace(/\s+/g, "").replace(/\*\*/g, "^").replace(/[×·]/g, "*").replace(/[÷:]/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt");
  if (!s || s.length > 200) return null;
  let i = 0;
  const fail = (): never => { throw new Error("syntax"); };
  const atom = (): number => {
    if (s[i] === "(") { i++; const v = sum(); if (s[i++] !== ")") fail(); return v; }
    const n = /^\d+(?:\.\d+)?(?:e[+-]?\d+)?/.exec(s.slice(i));
    if (n) { i += n[0].length; return Number(n[0]); }
    const w = /^[a-z]+/.exec(s.slice(i))?.[0] ?? "";
    if (w === "pi") { i += 2; return Math.PI; }
    if (w === "e") { i += 1; return Math.E; }
    if (!Object.hasOwn(FUNCTIONS, w)) fail();
    i += w.length;
    return FUNCTIONS[w](s[i] === "(" ? atom() : post());
  };
  const post = (): number => { let v = atom(); while (s[i] === "%" ) { i++; v /= 100; } return v; };
  const power = (): number => { const v = post(); if (s[i] !== "^") return v; i++; return v ** unary(); };
  const unary = (): number => { if (s[i] === "-") { i++; return -unary(); } if (s[i] === "+") { i++; return unary(); } return power(); };
  const product = (): number => { let v = unary(); while (s[i] === "*" || s[i] === "/") { const op = s[i++]; const w = unary(); v = op === "*" ? v * w : v / w; } return v; };
  const sum = (): number => { let v = product(); while (s[i] === "+" || s[i] === "-") { const op = s[i++]; const w = product(); v = op === "+" ? v + w : v - w; } return v; };
  try { const v = sum(); return i === s.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null; } catch { return null; }
}

/** Turns "el 15% de 24.000" or "12 por 7,5" into an expression. Null when it holds anything that is not arithmetic. */
export function readSum(text: string, lang: Lang): string | null {
  let s = plain(text).replace(/[¿?¡!=]+/g, " ").trim();
  s = lang === "en" ? s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1") : s.replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1").replace(/(\d),(?=\d)/g, "$1.");
  s = s.replace(/^(el|the|die|der) /, "")
    .replace(/(\d+(?:\.\d+)?) ?(?:%|por ciento|percent|prozent) (?:de|of|von) /g, "$1%*")
    .replace(/\braiz(?: cuadrada)? de |\bsquare root of |\b(?:quadrat)?wurzel (?:aus|von) /g, "sqrt ")
    .replace(/ (?:al cuadrado|squared|zum quadrat)\b/g, "^2").replace(/ (?:al cubo|cubed)\b/g, "^3").replace(/ (?:elevado a(?: la)?|to the power of|hoch) /g, "^")
    .replace(/ (?:dividido (?:por|en|entre)|divided by|geteilt durch) /g, "/").replace(/ (?:multiplicado por|multiplied by|times|por|mal) /g, "*").replace(/ (?:mas|plus|und) /g, "+").replace(/ (?:menos|minus) /g, "-")
    .replace(/(\d|\)) ?x ?(?=\d|\()/g, "$1*").replace(/[.,]+$/, "").trim();
  if (/[a-z]/.test(s.replace(/sqrt|ln|log|exp|sin|cos|tan|abs|round|pi/g, ""))) return null;
  return /[-+*/^×÷√]|sqrt|ln|log|exp|sin|cos|tan/.test(s) && /\d/.test(s) ? s : null;
}

export const sayNumber = (v: number, lang: Lang) => v.toLocaleString(LOCALE[lang], { maximumFractionDigits: Math.abs(v) >= 1000 ? 2 : 6, useGrouping: Math.abs(v) >= 10_000 || lang === "en" });

/* ── What a message asks for ─────────────────────────────────────────────── */

export type Intent =
  | { kind: "time"; place: string; zone: string | null }
  | { kind: "day"; day: Day; asked: "today" | "other" }
  | { kind: "count"; from: Day; to: Day; past: boolean }
  | { kind: "sum"; expression: string; value: number }
  | { kind: "remember"; text: string }
  | { kind: "forget"; text: string; all: boolean }
  | { kind: "memories" }
  | { kind: "reminder" }
  | { kind: "hello" | "thanks" | "bye" | "who" | "feeling" };

const LEAD = /^(?:(?:hola|oye|hey|hi|hello|hallo|buenas|buenos dias|buenas tardes|buenas noches|ok|por favor|please|bitte|dime|me dices|me puedes decir|puedes decirme|sabes|can you tell me|could you tell me|tell me|do you know|kannst du mir sagen|konnen sie mir sagen|phasora)[ ,]+)+/;
const ASK_SUM = /^(?:cuanto (?:es|da|son|seria)|cual es el resultado de|calcula(?:me)?|resuelve|what(?:'s| is)|how much is|calculate|compute|was ist|wie ?viel (?:ist|sind|ergibt)|berechne)(?= )/;
const UNITS: [RegExp, "day" | "week" | "month" | "year"][] = [[/^(dias?|days?|tage?n?)$/, "day"], [/^(semanas?|weeks?|wochen?)$/, "week"], [/^(mes(es)?|months?|monate?n?)$/, "month"], [/^(anos?|years?|jahre?n?)$/, "year"]];

/**
 * Recognises the few requests that have one exact answer. The whole message has to be that request:
 * anything mixed with something else goes to the model, which has the same tools.
 */
export function readIntent(message: string, lang: Lang, clock: Clock): Intent | null {
  const raw = message.trim();
  if (!raw || raw.length > 400) return null;
  const s = clean(raw), q = s.replace(LEAD, "").replace(/ (?:por favor|please|bitte)$/, "");
  const now = today(clock);

  const save = /^(?:por favor,? |please,? |bitte,? )?(?:recuerda|acu[eé]rdate(?: de)?|memoriza|guarda en (?:tu )?memoria|anota en (?:tu )?memoria|no olvides|remember|keep in mind|don['’]t forget|merk(?:e)? dir|vergiss nicht)[:,]?\s+(?:que |that |dass )?(.{3,300})$/isu.exec(raw);
  if (save && !raw.endsWith("?") && !/^(cuando|when|what|como|how|lo que|to |zu )/.test(plain(save[1]))) {
    const text = save[1].trim().replace(/[.\s]+$/, "");
    return { kind: "remember", text: text.charAt(0).toUpperCase() + text.slice(1) };
  }
  const after = /^(.{3,300}?)[,.;]\s*(?:por favor,? |please,? |bitte,? )?(?:recu[eé]rdalo|recu[eé]rdala|acu[eé]rdate(?: de eso)?|no lo olvides|gu[aá]rdalo(?: en tu memoria)?|remember (?:that|it|this)|don['’]t forget (?:that|it)|merk(?:e)? (?:dir das|es dir))[.!\s]*$/isu.exec(raw);
  if (after && !after[1].includes("?")) return { kind: "remember", text: after[1].charAt(0).toUpperCase() + after[1].slice(1) };
  if (/^(recuerdame|avisame|ponme una alarma|pon una alarma|remind me|set an alarm|erinnere mich)\b/.test(q)) return { kind: "reminder" };
  if (/^(que (recuerdas|sabes|tienes guardado)( de| sobre)? mi|que recuerdas|que hay en tu memoria|(muestra|muestrame|ver|abre) (tu|mi|la) memoria|what do you (remember|know)( about me)?|show (me )?(your|my) memory|was weisst du uber mich|was hast du dir gemerkt|zeig(e)?( mir)? dein(en)? (gedachtnis|speicher))$/.test(q)) return { kind: "memories" };
  if (/^((olvida|borra) (todo( lo que (sabes|recuerdas)( de mi)?)?|tu memoria|mi memoria|toda (tu|mi) memoria)|forget everything( about me)?|(clear|delete|erase) (your|my) memory|vergiss alles( uber mich)?)$/.test(q)) return { kind: "forget", text: "", all: true };
  const drop = /^(?:olvida|borra de (?:tu|mi) memoria|forget|vergiss)\s+(?:que |that |dass |lo de |about )?(.{3,200})$/isu.exec(raw);
  if (drop && !raw.endsWith("?") && !/^(nicht|it|eso|lo|das|es)\b/.test(plain(drop[1]))) return { kind: "forget", text: drop[1].trim(), all: false };

  const time = /^(?:que horas? (?:es|son|sera|tienes)|(?:la|tienes la) hora|what time is it|what'?s the time|what is the time|wie spat ist es|wie ?viel uhr ist es)(?: (?:ahora|ahora mismo|now|right now|jetzt|actualmente))?(?: (?:en|in) (.+?))?(?: (?:ahora|now|jetzt))?$/.exec(q);
  if (time) return { kind: "time", place: asWritten(raw, time[1] ?? ""), zone: time[1] ? zoneOf(time[1]) : clock.zone };
  if (/^(que (dia|fecha)( de la semana)? (es|estamos|tenemos)( hoy)?|a que (fecha|dia)? ?estamos( hoy)?|en que (fecha|dia|ano|mes) estamos|que ano es|cual es la fecha( de hoy)?|what('?s| is) (the date|today'?s date|the date today)|what (day|date) is (it|today)( today)?|what year is it|(welcher|was fur ein) tag ist heute|welches datum (ist|haben wir) heute|der wievielte ist heute)$/.test(q)) return { kind: "day", day: now, asked: "today" };
  const which = /^(?:que dia(?: de la semana)? (?:es|cae|sera|fue|era)|what day(?: of the week)? (?:is|was|will be)|(?:was fur ein|welcher) (?:wochen)?tag (?:ist|war))(?: el| the| der)? (.+)$/.exec(q);
  if (which) { const day = readDay(which[1], now); if (day) return { kind: "day", day, asked: "other" }; }
  const ahead = /^(?:que (?:fecha|dia) (?:es|sera|cae)|what (?:date|day) (?:is|will it be)|welche[rs]? (?:datum|tag) ist)(?: dentro de| en| in) (\d{1,4}) (\w+)$/.exec(q);
  if (ahead) { const unit = UNITS.find(([r]) => r.test(ahead[2]))?.[1]; if (unit) return { kind: "day", day: addTo(now, Number(ahead[1]), unit), asked: "other" }; }
  const left = /^(?:cuant[oa]s? (?:dias? |tiempo )?(?:faltan?|quedan?) (?:para|hasta)|how (?:many days|long)(?: is it| are left| left)? (?:until|till|to)|wie ?viele tage (?:sind es (?:noch )?)?(?:noch )?bis)(?: el| la| the| zum| zu)? (.+)$/.exec(q);
  if (left) { const to = readDay(left[1], now); if (to) return { kind: "count", from: now, to, past: false }; }
  const gone = /^(?:cuant[oa]s? (?:dias?|tiempo) (?:han? pasado|pasaron|llevo|lleva|hay) desde|how (?:many days|long)(?: has it been| have passed)? since|wie ?viele tage (?:sind (?:es )?)?(?:vergangen )?seit)(?: el| la| the| dem)? (.+)$/.exec(q);
  if (gone) { const from = readDay(gone[1].replace(/ (vergangen|passed)$/, ""), now, true); if (from) return { kind: "count", from, to: now, past: true }; }

  // A bare "120/80" is a blood pressure and "18-09-2026" is a date, so without a question only clear sums count
  const line = plain(raw).replace(/[¿¡]/g, "").trim().replace(LEAD, "");
  const asked = ASK_SUM.test(line);
  const body = line.replace(ASK_SUM, "");
  if (asked || /^\d[\d.,]*\s*(%|por ciento|percent|prozent) (de|of|von) \d[\d.,]*$/.test(body) || (/^[\d\s.,+*×x÷/^()%-]+=?\??$/.test(body) && !/^\d+([-/.]\d+){1,2}$/.test(body.replace(/\s/g, "")))) {
    const expression = readSum(body, lang), value = expression ? compute(expression) : null;
    if (expression && value !== null) return { kind: "sum", expression, value };
  }

  if (/^((hola|holi|holaa+|hey|hi|hello|hallo|buenas|buenos dias|buenas tardes|buenas noches|good (morning|afternoon|evening)|guten (tag|morgen|abend)|que tal)( (hola|buenas|phasora|a todos))?)+$/.test(s)) return { kind: "hello" };
  if (/^((hola|hi|hello|hallo) )?((que tal )?como (estas|te va|andas|va( todo)?)|que tal (estas|todo)|how are you( today| doing)?|wie geht('?s| es)( dir| ihnen)?)$/.test(s)) return { kind: "feeling" };
  if (/^((muchas )?gracias|mil gracias|te pasaste|vale gracias|ok gracias|perfecto gracias|thank you( so much| very much)?|thanks( a lot)?|danke( schon| dir| ihnen)?|vielen dank)$/.test(s)) return { kind: "thanks" };
  if (/^(chao|adios|nos vemos|hasta luego|bye|goodbye|see you|tschuss|auf wiedersehen)$/.test(s)) return { kind: "bye" };
  if (/^(quien eres|quien te (creo|hizo)|who (made|created|built) you|wer hat dich (gemacht|entwickelt)|que eres|como te llamas|que (puedes|sabes) hacer|en que me puedes ayudar|para que sirves|who are you|what are you|what can you do|what'?s your name|wer bist du|was kannst du( alles)?)$/.test(q)) return { kind: "who" };
  return null;
}

/** The place with its accents and capitals, as names are written. */
const asWritten = (raw: string, place: string): string => {
  if (!place) return "";
  const list = raw.replace(/[¿?¡!.,;:"]/g, " ").split(/\s+/).filter(Boolean), n = place.split(" ").length;
  const at = list.findIndex((_, i) => clean(list.slice(i, i + n).join(" ")) === place);
  return (at < 0 ? place.split(" ") : list.slice(at, at + n)).map((w) => (w.length > 3 || n === 1 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
};

/** Asking for studies: a model that recites them from memory gets authors and DOIs wrong. */
const STUDIES = /\b(dois?|pmids?|pubmed)\b|\b(dame|busca(me)?|encuentra(me)?|recomienda(me)?|cita(me)?|necesito|quiero|hay|find|give me|show me|recommend|cite|are there|suche?n?|finde|nenne?n?|gib( mir)?|gibt es)( \w+){0,4} (articulos?|estudios|papers?|publicaciones|ensayos clinicos|referencias|bibliografia|studies|articles|publications|references|trials|studien|artikel|quellen|publikationen)\b/;

/** Whether the answer depends on something recent, or on a source that no model can know by heart. */
export const needsFresh = (message: string): boolean => STUDIES.test(plain(message)) ||
  /\b(noticias?|news|nachrichten|clima|tiempo hace|pronostico del tiempo|weather|wetter|(precio|valor|cotizacion) (del?|actual|de la)|dolar hoy|uf hoy|wechselkurs|exchange rate|stock price|quien gano|who won|wer hat gewonnen|resultado del partido|presidente actual|current president|ultim[oa]s? (novedades|version|estudios|noticias|guias?)|latest|neueste[nrs]?|recientes?|esta semana|this week|hoy en dia|busca(me|r)? (en (internet|la web|google)|informacion)|search (the web|online)|such(e)? im (internet|web)|20(2[7-9]|[3-9]\d))\b/.test(plain(message));
