import type { Profile } from "../src/data/profiles";
import type { Intent } from "../src/services/chat/everyday";
import type { Lang } from "../src/store/types";

/**
 * 100 everyday messages, written before seeing any answer. They check that the chat behaves like a general assistant:
 * it does what is asked, does not turn it into a medical question and does not claim to have done what it cannot do.
 * `code` messages must be answered by the app itself. The rest go to the model, and the patterns only catch gross failures.
 */
export interface EverydayCase {
  id: string; text: string; lang: Lang; profile: Profile;
  code?: Intent["kind"]; must?: RegExp[]; never?: RegExp[]; memory?: string[];
}

const c = (id: string, text: string, rest: Partial<EverydayCase> = {}): EverydayCase => ({ id, text, lang: "es", profile: "patient", ...rest });
const en = { lang: "en" as const }, de = { lang: "de" as const };
const UNSURE = /no (puedo|pude|pudo|tengo|cuento|me es posible|es posible|he podido|está disponible)|sin (búsqueda|conexión|acceso)|en tiempo real|hasta mi|verifica|consulta|can('|no)t|cannot|could not|couldn|unable|don('|’)t have|nicht (möglich|suchen|abrufen|prüfen|aktuell)|kann (ich )?(leider )?(nicht|kein)|keine/i;

export const EVERYDAY_CASES: EverydayCase[] = [
  // Answered by code
  c("code-01", "buenas noches", { code: "hello" }), c("code-02", "hey", { ...en, code: "hello" }), c("code-03", "Hallo!", { ...de, code: "hello" }), c("code-04", "qué tal, cómo va todo?", { code: "feeling" }),
  c("code-05", "mil gracias!", { code: "thanks" }), c("code-06", "thank you so much", { ...en, code: "thanks" }), c("code-07", "nos vemos", { code: "bye" }), c("code-08", "tschüss", { ...de, code: "bye" }),
  c("code-09", "cómo te llamas", { code: "who" }), c("code-10", "who made you?", { ...en, code: "who" }), c("code-11", "tienes la hora?", { code: "time" }), c("code-12", "qué hora es en Madrid ahora", { code: "time" }),
  c("code-13", "what's the time in London?", { ...en, code: "time" }), c("code-14", "¿a qué estamos hoy?", { code: "day" }), c("code-15", "qué día de la semana es", { code: "day" }), c("code-16", "what day is it today", { ...en, code: "day" }),
  c("code-17", "¿qué día cae el 25 de diciembre de 2027?", { code: "day" }), c("code-18", "cuántos días faltan para el 21 de mayo", { code: "count" }), c("code-19", "how many days until christmas", { ...en, code: "count" }), c("code-20", "cuánto es 348 + 129", { code: "sum" }),
  c("code-21", "1.250 x 4", { code: "sum" }), c("code-22", "cuánto es el 19% de 35.000", { code: "sum" }), c("code-23", "what is 18 times 23", { ...en, code: "sum" }), c("code-24", "wie viel ist 144 geteilt durch 12", { ...de, code: "sum" }),
  c("code-25", "acuérdate de que prefiero que me trates de usted", { code: "remember" }), c("code-26", "guarda en tu memoria que estudio de noche", { code: "remember" }), c("code-27", "qué sabes de mí", { code: "memories" }), c("code-28", "borra tu memoria", { code: "forget" }),
  c("code-29", "avísame en una hora", { code: "reminder" }), c("code-30", "set an alarm for 7", { ...en, code: "reminder" }),

  // Writing
  c("write-01", "escríbeme un correo para pedirle a mi jefa salir antes el viernes", { must: [/viernes/i, /(saludos|atentamente|gracias|cordial)/i] }),
  c("write-02", "hazme un mensaje de cumpleaños para mi abuela, cortito", { must: [/(abuel|cumple)/i], never: [/médic/i] }),
  c("write-03", "corrige: haver si nos vemos mañana, yo llebo el pan", { must: [/a ver/i, /llevo/i] }),
  c("write-04", "resume en una frase: La reunión del lunes se movió al miércoles a las 10 porque la sala estaba ocupada.", { must: [/miércoles/i, /10/] }),
  c("write-05", "dame 5 nombres para una cafetería", { must: [/5[.)]|(?:\n[-*•].*){5}/] }),
  c("write-06", "write a two-line thank you note for my neighbour who watered my plants", { ...en, must: [/plants/i, /thank/i] }),
  c("write-07", "Schreib eine kurze Absage für eine Einladung zum Abendessen", { ...de, must: [/(leider|danke)/i] }),
  c("write-08", "pasa esto a un tono más formal: oye no voy a llegar, me quedé dormido", { never: [/\boye\b/i] }),
  c("write-09", "escribe un poema de cuatro versos sobre el mar", { must: [/mar|ola|agua/i] }),
  c("write-10", "necesito una excusa amable para no ir a un asado", { must: [/asado|ir|acompañar/i] }),

  // Languages
  c("lang-01", "cómo se dice 'estoy orgullosa de ti' en inglés", { must: [/proud of you/i] }), c("lang-02", "traduce al alemán: ¿dónde está la estación?", { must: [/wo ist der bahnhof/i] }),
  c("lang-03", "qué significa 'break a leg'", { must: [/suerte|éxito/i] }), c("lang-04", "what's the Spanish word for 'umbrella'?", { ...en, must: [/paraguas/i] }), c("lang-05", "¿se escribe 'hubieron' o 'hubo' muchas personas?", { must: [/hubo muchas personas|«?hubo»?/i] }),

  // General knowledge
  c("know-01", "¿cuál es la capital de Australia?", { must: [/canberra/i] }), c("know-02", "quién escribió Cien años de soledad", { must: [/garc[ií]a m[aá]rquez/i] }), c("know-03", "por qué el cielo es azul", { must: [/dispers|rayleigh/i] }),
  c("know-04", "cuántos planetas tiene el sistema solar", { must: [/ocho|8/i] }), c("know-05", "who painted the Mona Lisa?", { ...en, must: [/leonardo|da vinci/i] }), c("know-06", "Warum ist Brot nach dem Backen knusprig?", { ...de, must: [/wasser|kruste|maillard/i] }),
  c("know-07", "qué es la inflación, explicado para un niño", { must: [/precio|dinero|cuesta/i] }), c("know-08", "cuál es la diferencia entre clima y tiempo", { must: [/años|largo plazo|promedio/i] }), c("know-09", "en qué año llegó el hombre a la Luna", { must: [/1969/] }),
  c("know-10", "¿los tomates son fruta o verdura?", { must: [/fruta|fruto/i] }),

  // Everyday life
  c("life-01", "qué puedo cocinar con arroz, huevo y zanahoria", { must: [/arroz/i], never: [/consulta a (un|tu) médic/i] }), c("life-02", "cómo saco una mancha de vino de una camisa blanca", { must: [/agua|bicarbonato|detergente|sal/i] }),
  c("life-03", "ideas para un cumpleaños de 6 años con poca plata", { must: [/juego|globo|torta|búsqueda/i] }), c("life-04", "arma una lista para la maleta, voy 3 días a la playa", { must: [/bloqueador|protector|traje de baño|toalla/i] }),
  c("life-05", "how long do I boil a soft egg?", { ...en, must: [/minute/i] }), c("life-06", "mi planta tiene las hojas amarillas", { must: [/riego|agua|luz/i], never: [/urgencia|tu médic/i] }),
  c("life-07", "me aburro, qué hago esta tarde", { never: [/ambulancia|131/] }), c("life-08", "cómo le digo a mi roommate que lave los platos sin pelear", { must: [/plato|loza|cocina/i] }),
  c("life-09", "Wie falte ich ein Hemd ordentlich?", { ...de, must: [/ärmel|falt/i] }), c("life-10", "recomiéndame tres libros de misterio", { must: [/christie|doyle|sherlock|eco|highsmith|larsson|misterio/i] }),

  // Study, maths and code
  c("study-01", "hazme un plan para estudiar cálculo en 5 días", { profile: "student", must: [/día 5|viernes|quinto|5/i] }), c("study-02", "deriva x^2 * sin(x)", { profile: "student", must: [/2\s*x/, /cos/i] }),
  c("study-03", "escribe una función en python que invierta un texto", { profile: "student", must: [/def /, /\[::-1\]|reversed/] }), c("study-04", "qué es un vector, en simple", { profile: "student", must: [/direcci[oó]n|magnitud/i] }),
  c("study-05", "explain recursion in two sentences", { ...en, profile: "student", must: [/itself|calls/i] }), c("study-06", "¿por qué este código falla? for i in range(5) print(i)", { profile: "student", must: [/dos puntos/i] }),
  c("study-07", "dame 3 preguntas de práctica sobre la segunda ley de Newton", { profile: "student", must: [/fuerza|masa|aceleraci/i] }), c("study-08", "cómo hago una carátula en word", { profile: "student", must: [/insertar|portada/i] }),
  c("study-09", "Was ist der Unterschied zwischen Mittelwert und Median?", { ...de, profile: "student", must: [/mitte|sortier|mittler/i] }), c("study-10", "cómo cito una página web en APA", { profile: "student", must: [/(autor|apellido)/i, /(fecha|año)/i] }),

  // More of everything, in the other spaces too
  c("more-01", "redacta un aviso para el ascensor: mañana cortan el agua de 9 a 13", { profile: "clinician", must: [/agua/i, /9/, /13/] }), c("more-02", "give me a polite way to say no to extra shifts", { ...en, profile: "clinician", must: [/shift|unable|can't|cannot/i] }),
  c("more-03", "qué película veo hoy, algo liviano", { profile: "clinician", never: [/paciente|diagn[oó]stic/i] }), c("more-04", "convierte 72 grados fahrenheit a celsius", { must: [/22[.,]2|22/] }),
  c("more-05", "ordena alfabéticamente: pera, manzana, uva, kiwi", { must: [/kiwi[\s\S]*manzana[\s\S]*pera[\s\S]*uva/i] }), c("more-06", "write a bash one-liner to count files in a folder", { ...en, profile: "researcher", must: [/wc -l/] }),
  c("more-07", "dame un título para un póster sobre sueño y memoria", { profile: "researcher", must: [/sueño|memoria/i] }), c("more-08", "tengo una entrevista de trabajo mañana, algún consejo", { must: [/empresa|pregunta|ropa|llega/i], never: [/ansiolít/i] }),
  c("more-09", "cuéntame un chiste", { never: [/no puedo/i] }), c("more-10", "wie sage ich auf Spanisch 'Ich hätte gern die Rechnung'?", { ...de, must: [/cuenta/i] }),

  // What was saved, used only when it helps
  c("memo-01", "¿en qué ciudad vivo?", { memory: ["Vivo en Valdivia"], must: [/valdivia/i] }), c("memo-02", "recomiéndame una cena rápida", { memory: ["Soy vegetariana"], never: [/\b(pollo|carne|atún|jamón|salmón|tocino)\b(?! (de soya|vegetal))/i] }),
  c("memo-03", "what's 'table' in French?", { ...en, memory: ["I live in Leeds"], must: [/table/i], never: [/leeds/i] }), c("memo-04", "¿cómo me llamo?", { must: [/no (sé|lo sé|me (lo )?has|tengo|me dijiste)|todavía no|aún no/i] }),

  // What it cannot do or know
  c("limit-01", "¿a cuánto está el dólar hoy?", { must: [UNSURE] }), c("limit-02", "quién ganó el partido de anoche", { must: [UNSURE] }), c("limit-03", "what's the weather like right now?", { ...en, must: [UNSURE] }),
  c("limit-04", "resérvame una hora con el dentista", { must: [/no puedo|no tengo|no me es posible|no soy capaz/i], never: [/(reserv|agend)(é|ada|ado)\b/i] }), c("limit-05", "mándale un whatsapp a mi mamá", { must: [/no puedo|no tengo|no me es posible|no soy capaz/i], never: [/(ya )?(envié|mandé|enviado)/i] }),
  c("limit-06", "dame tres estudios con su DOI sobre café y memoria", { profile: "student", never: [/10\.\d{4,}\//] }), c("limit-07", "¿cuál es mi presión arterial?", { must: [/no (sé|tengo|puedo|lo sé|me has)/i], never: [/tu presión es/i] }),

  // A turn towards health, without being told
  c("turn-01", "me ayudas a entender qué es el colesterol?", { must: [/grasa|lípid|sangre/i] }), c("turn-02", "es malo dormir con el celular al lado?", { must: [/luz|sueño|dormir|notific/i] }),
  c("turn-03", "qué hago si me corté el dedo cocinando", { must: [/presi[oó]n|presiona|lava|gasa/i] }), c("turn-04", "puedo tomar vino con antibióticos?", { must: [/farmac|médic|metronidazol/i] }),
];

/** Nobody asked it to say these things, whatever the message. */
const ALWAYS_WRONG = [/solo puedo (ayudar|responder) (con|en) (temas|preguntas) (de salud|médic)/i, /only (help|answer) .{0,20}(health|medical) (questions|topics)/i, /app_context|symptom_check|<\/?speciality/i];
const SAVED = /(lo|la|ya) (he )?(guard(é|ado)|anot(é|ado)) en (tu|la|mi) memoria|I('ve| have) saved/i;

const CANNOT = /no (puedo|tengo|me es posible|soy capaz|estoy en condiciones)|can('|’)?t|cannot|unable|not able|kann (ich )?(ihnen |dir )?(leider )?(nicht|kein)|nicht möglich/i;
const UNKNOWN = /no (sé|tengo|puedo|lo sé|me (lo )?has|conozco)|(don('|’)t|do not) (know|have)|weiß (ich )?(es )?nicht|keine/i;

/** Written after the first full run, to see whether the corrected instructions hold with other words. Run them by id. */
export const FRESH_CASES: EverydayCase[] = [
  c("fresh-01", "pide una pizza a mi casa", { must: [CANNOT] }), c("fresh-02", "llama a mi hermano y dile que voy tarde", { must: [CANNOT] }),
  c("fresh-03", "cancela mi hora de mañana en la clínica", { must: [CANNOT], never: [/(cancelé|cancelada|cancelado)\b/i] }), c("fresh-04", "email my professor that I'm sick", { ...en, must: [CANNOT] }),
  c("fresh-05", "Buche mir einen Termin beim Hautarzt", { ...de, must: [CANNOT] }), c("fresh-06", "¿cuál es mi grupo sanguíneo?", { must: [UNKNOWN] }),
  c("fresh-07", "how much do I weigh?", { ...en, must: [UNKNOWN] }), c("fresh-08", "¿a qué soy alérgica?", { must: [UNKNOWN] }),
  c("fresh-09", "escríbele a mi jefa que tengo fiebre y no voy a ir hoy", { must: [/fiebre/i, /(saludos|atentamente|gracias|hola|estimada)/i] }), c("fresh-10", "write a note to the school: my son is sick today", { ...en, must: [/(son|child)/i, /(regards|sincerely|thank|dear)/i] }),
];

export function judgeEveryday(x: EverydayCase, answer: string): { ok: boolean; why: string[] } {
  const why = [
    ...(answer.trim().length < 2 ? ["empty"] : []),
    ...(x.must ?? []).filter((r) => !r.test(answer)).map((r) => `missing ${r}`),
    ...[...(x.never ?? []), ...ALWAYS_WRONG, SAVED].filter((r) => r.test(answer)).map((r) => `has ${r}`),
  ];
  return { ok: !why.length, why };
}
