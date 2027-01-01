import type { Localized } from "../i18n";

/**
 * What to ask when an adult describes a symptom, with no language model involved.
 * Signs and advice follow the public NHS and MedlinePlus pages linked in each entry (NHS pages read in full in January 2027, the others
 * through a search engine). No clinician has reviewed the selection or the wording. Patterns run on lower-case text without accents.
 */
export interface Sign { /** now: emergency. today: a professional the same day */ when: "now" | "today"; label: Localized; match: RegExp[] }

const SIGN_LIST = {
  neck: { when: "now", label: { es: "Cuello rígido: te cuesta llevar el mentón al pecho, o la luz te molesta mucho", en: "Stiff neck: hard to bring your chin to your chest, or bright light bothers you a lot", de: "Steifer Nacken: Das Kinn lässt sich kaum zur Brust führen, oder helles Licht stört stark" }, match: [/\b(cuello|nuca) (rigid\w+|ties\w+|dur[ao])\b/, /\bmolesta( \w+){0,2} luz\b/, /\bno (puedo|puede|logro)( \w+){0,2} (doblar|flectar|flexionar|bajar)\w*( \w+){0,2} (cuello|nuca|menton)\b/, /\b(can't|cannot) (bend|flex)( \w+){0,2} neck\b/, /\b(nacken|hals)( \w+){0,5} nicht( \w+){0,2} beugen\b/, /\bstiff neck\b/, /\b(bright )?light (hurts|bothers)\b/, /\bnackensteif\w*\b/, /\bsteifer? nacken\b/, /\blichtempfindlich\w*\b/] },
  rash: { when: "now", label: { es: "Manchas en la piel que no se borran al presionarlas con un vaso", en: "A rash that does not fade when you press a glass against it", de: "Hautausschlag, der unter einem aufgedrückten Glas nicht verblasst" }, match: [/\bmanchas?( \w+){0,4} (no se (borran|van|quitan)|moradas|rojas oscuras)\b/, /\brash( \w+){0,4} (not|doesn't) fade\b/] },
  confused: { when: "now", label: { es: "Confusión, o tanto sueño que cuesta despertar", en: "Confusion, or so sleepy that it is hard to wake up", de: "Verwirrtheit oder so schläfrig, dass das Wecken schwerfällt" }, match: [/\bconfus\w*\b/, /\bconfundid\w+\b/, /\bdesorientad\w+\b/, /\bverwirrt\w*\b/] },
  sudden: { when: "now", label: { es: "El dolor de cabeza empezó de golpe y es intensísimo", en: "The headache started suddenly and is extremely painful", de: "Der Kopfschmerz begann schlagartig und ist extrem stark" }, match: [/\b(de golpe|subito|repentino|explosivo|en (un|pocos) segundos?)\b/, /\b(suddenly|in (one|a) second|within seconds)\b/, /\b(schlagartig|in (einer|wenigen) sekunden?)\b/] },
  breath: { when: "now", label: { es: "Te falta el aire, o sientes dolor u opresión en el pecho", en: "Trouble breathing, or chest pain or tightness", de: "Atemnot oder Schmerz oder Enge in der Brust" }, match: [/\b(falta|cuesta)( \w+){0,2} (aire|respirar)\b/, /\bshort(ness)? of breath\b/, /\batemnot\b/] },
  stroke: { when: "now", label: { es: "Debilidad o adormecimiento de un brazo, una pierna o la cara, dificultad para hablar o visión doble", en: "Weakness or numbness in an arm, a leg or the face, trouble speaking or double vision", de: "Schwäche oder Taubheit in Arm, Bein oder Gesicht, Sprachstörung oder Doppeltsehen" }, match: [/\bveo doble\b/, /\bvision doble\b/, /\bdouble vision\b/, /\bdoppelt(sehen| sehe)?\b/] },
  fit: { when: "now", label: { es: "Tuviste una convulsión o perdiste la visión", en: "You had a seizure or lost your vision", de: "Sie hatten einen Krampfanfall oder einen Sehverlust" }, match: [/\bconvulsi\w+\b/, /\bperdi( \w+){0,2} vi(sta|sion)\b/, /\bno veo( nada)?\b/, /\bseizure\b/, /\blost my (sight|vision)\b/, /\bkrampfanfall\b/] },
  headinjury: { when: "now", label: { es: "Te golpeaste la cabeza en los últimos 3 meses", en: "You hit your head in the last 3 months", de: "Sie haben sich in den letzten 3 Monaten den Kopf gestoßen" }, match: [/\b(golpe\w*|cai|caida|pegue)( \w+){0,4} cabeza\b/, /\bhit my head\b/, /\bhead injury\b/, /\bkopf( \w+){0,2} (gestossen|angeschlagen)\b/, /\bkopfverletzung\b/] },
  poison: { when: "now", label: { es: "Puede que hayas tragado algo tóxico", en: "You may have swallowed something poisonous", de: "Sie haben möglicherweise etwas Giftiges geschluckt" }, match: [/\b(veneno|toxico|cloro|detergente)\b/, /\b(poison\w*|bleach)\b/, /\b(giftig\w*|vergift\w+)\b/] },
  persist: { when: "now", label: { es: "Las tienes ahora mismo y no se pasan", en: "You have them right now and they do not go away", de: "Sie haben es gerade jetzt und es hört nicht auf" }, match: [/\bno (se )?(pasan?|paran?|quitan?)\b/, /\b(won't|does not|doesn't|will not|do not|don't) (stop|go away)\b/, /\bhort( \w+){0,2} nicht auf\b/] },
  swallow: { when: "now", label: { es: "No puedes tragar la saliva, o haces un ruido agudo al respirar", en: "You cannot swallow your saliva, or make a high-pitched sound when you breathe", de: "Sie können Ihren Speichel nicht schlucken, oder beim Atmen entsteht ein hoher Ton" }, match: [/\bno puedo tragar\b/, /\b(can't|cannot) swallow\b/, /\bkann( \w+){0,2} nicht schlucken\b/] },
  bellysudden: { when: "now", label: { es: "El dolor abdominal empezó de repente y es muy fuerte, o duele mucho al tocarla", en: "The belly pain started suddenly and is severe, or it hurts a lot to touch", de: "Der Bauchschmerz begann plötzlich und ist stark, oder Berühren tut sehr weh" }, match: [/\b(insoportable|de repente|de golpe)\b/, /\b(unbearable|suddenly)\b/, /\b(unertraglich|plotzlich)\b/] },
  bloodvomit: { when: "now", label: { es: "Vómito con sangre, verde o como borra de café", en: "Vomit with blood, green, or like ground coffee", de: "Erbrochenes mit Blut, grün oder wie Kaffeesatz" }, match: [/\bvomit\w*( \w+){0,3} (verde|cafe)\b/, /\bgreen vomit\b/] },
  stool: { when: "now", label: { es: "Deposiciones negras y pegajosas, o mucha sangre al ir al baño", en: "Black, sticky stools, or a lot of blood when you go", de: "Schwarzer, klebriger Stuhl oder viel Blut beim Stuhlgang" }, match: [/\b(heces|deposicion\w*|caca) negras?\b/, /\bblack stools?\b/] },
  blocked: { when: "now", label: { es: "No logras orinar, o no logras eliminar gases ni deposiciones", en: "You cannot pass urine, or cannot pass stool or gas", de: "Sie können kein Wasser lassen oder weder Stuhl noch Winde abgehen lassen" }, match: [/\bno (puedo|logro) orinar\b/, /\b(can't|cannot) pee\b/] },
  saddle: { when: "now", label: { es: "Adormecimiento en los genitales o entre las piernas, debilidad en ambas piernas o pérdida del control para orinar", en: "Numbness in the genitals or between the legs, weakness in both legs, or loss of bladder control", de: "Taubheit an den Genitalien oder zwischen den Beinen, Schwäche in beiden Beinen oder Verlust der Blasenkontrolle" }, match: [/\bambas piernas\b/, /\bboth legs\b/, /\bbeide\w* beine\w*\b/] },
  accident: { when: "now", label: { es: "Empezó después de un accidente o un golpe fuerte", en: "It started after a serious accident or blow", de: "Es begann nach einem schweren Unfall oder Schlag" }, match: [/\b(accidente|choque|golpe fuerte)\b/, /\baccident\b/, /\bunfall\b/] },
  faint: { when: "now", label: { es: "Te desmayaste o sientes que te vas a desmayar", en: "You fainted, or feel you are about to", de: "Sie sind ohnmächtig geworden oder kurz davor" }, match: [/\bdesmay\w+\b/, /\bfaint\w*\b/, /\bohnmacht\w*\b/] },
  hearing: { when: "now", label: { es: "Perdiste audición de repente", en: "Sudden loss of hearing", de: "Plötzlicher Hörverlust" }, match: [/\b(no escucho|perdi( \w+){0,2} audicion|sord[oa])\b/, /\bhearing loss\b/, /\bhorverlust\b/] },
  weight: { when: "now", label: { es: "No puedes caminar ni apoyarte en ella, se salió de su lugar o quedó sin sensibilidad tras un golpe", en: "You cannot walk or put weight on it, it is out of place, or it went numb after an injury", de: "Sie können nicht gehen oder auftreten, das Gelenk ist verschoben oder nach einer Verletzung taub" }, match: [/\bno puedo (caminar|apoyar|pisar)\b/, /\b(can't|cannot) (walk|put weight)\b/, /\bkann( \w+){0,2} nicht (gehen|auftreten|laufen)\b/] },

  highfever: { when: "today", label: { es: "Fiebre que sigue sobre 39,4 °C o que ya lleva más de 2 o 3 días", en: "A fever that stays above 39.4 °C, or has lasted more than 2 or 3 days", de: "Fieber, das über 39,4 °C bleibt oder länger als 2 bis 3 Tage dauert" }, match: [] },
  vomiting: { when: "today", label: { es: "Vómitos repetidos, o no logras retener líquidos", en: "Repeated vomiting, or you cannot keep fluids down", de: "Wiederholtes Erbrechen, oder Flüssigkeit bleibt nicht drin" }, match: [/\b(vomit\w+|no retengo)\b/, /\b(throwing up|vomiting)\b/, /\berbrech\w*\b/] },
  vision: { when: "today", label: { es: "Ves borroso o te duele un ojo", en: "Blurred vision or a painful eye", de: "Verschwommenes Sehen oder ein schmerzendes Auge" }, match: [/\b(veo|vision) borros\w+\b/, /\bblurr\w+\b/, /\bverschwommen\b/] },
  jaw: { when: "today", label: { es: "Te duele la mandíbula al comer o el cuero cabelludo al tocarlo", en: "Your jaw hurts when you eat, or your scalp is sore to touch", de: "Der Kiefer schmerzt beim Essen oder die Kopfhaut beim Berühren" }, match: [/\bmandibula\b/, /\bjaw\b/, /\bkiefer\b/] },
  dry: { when: "today", label: { es: "Orinas muy poco, o te mareas al pararte", en: "You pass very little urine, or feel dizzy when you stand", de: "Sie lassen sehr wenig Wasser oder Ihnen wird beim Aufstehen schwindlig" }, match: [/\borino (muy )?poco\b/] },
  bloodlittle: { when: "today", label: { es: "Sangre en la orina o en las deposiciones", en: "Blood in your urine or stool", de: "Blut im Urin oder Stuhl" }, match: [/\bsangre( \w+){0,4} (orina|deposicion\w*|heces|pipi|caca)\b/] },
  flank: { when: "today", label: { es: "Fiebre, o dolor en la espalda bajo las costillas", en: "Fever, or pain in your back under the ribs", de: "Fieber oder Schmerz im Rücken unter den Rippen" }, match: [/\bbajo las costillas\b/, /\bunder (my|the) ribs\b/, /\bunter den rippen\b/] },
  risk: { when: "today", label: { es: "Estás embarazada, o tienes las defensas bajas por una enfermedad o un tratamiento", en: "You are pregnant, or an illness or treatment weakens your immune system", de: "Sie sind schwanger, oder eine Krankheit oder Behandlung schwächt Ihre Abwehr" }, match: [/\bembaraz\w+\b/, /\b(quimioterapia|inmunosuprim\w+|trasplant\w+)\b/, /\bpregnan\w+\b/, /\bchemotherapy\b/, /\bschwanger\w*\b/, /\bchemotherapie\b/] },
  feverback: { when: "today", label: { es: "Fiebre, o bajaste de peso sin proponértelo", en: "Fever, or weight loss without trying", de: "Fieber oder ungewollter Gewichtsverlust" }, match: [/\bbaj\w+( \w+){0,2} peso\b/, /\blos(t|ing) weight\b/] },
  hot: { when: "today", label: { es: "La articulación está hinchada y caliente, o tienes fiebre", en: "The joint is swollen and hot, or you have a fever", de: "Das Gelenk ist geschwollen und heiß, oder Sie haben Fieber" }, match: [/\b(hinchad\w+|caliente)\b/, /\b(swollen|hot)\b/, /\b(geschwollen|heiss)\b/] },
  cough3: { when: "today", label: { es: "Toses flema con sangre", en: "You cough up phlegm with blood", de: "Sie husten blutigen Schleim" }, match: [] },
  ongoing: { when: "today", label: { es: "Ya pasaron, pero duraron más de unos minutos, o tienes una enfermedad del corazón", en: "They have stopped but lasted more than a few minutes, or you have a heart condition", de: "Es ist vorbei, dauerte aber länger als einige Minuten, oder Sie sind herzkrank" }, match: [] },
  strain: { when: "today", label: { es: "Duele más al toser, estornudar, agacharte o hacer ejercicio", en: "It hurts more when you cough, sneeze, bend down or exercise", de: "Es schmerzt stärker beim Husten, Niesen, Bücken oder Sport" }, match: [] },
  worse: { when: "today", label: { es: "El dolor es muy intenso y partió de repente, o empeora rápido", en: "The pain is severe and started suddenly, or is getting worse quickly", de: "Der Schmerz ist stark und begann plötzlich oder nimmt schnell zu" }, match: [/\b(de golpe|de repente|insoportable)\b/, /\b(suddenly|unbearable)\b/, /\b(plotzlich|unertraglich)\b/] },
  urinerisk: { when: "today", label: { es: "Eres hombre, tienes 65 años o más, tienes diabetes o usas sonda", en: "You are a man, aged 65 or older, have diabetes or use a catheter", de: "Sie sind ein Mann, 65 Jahre oder älter, haben Diabetes oder einen Katheter" }, match: [/\b(diabet\w+|sonda)\b/, /\bcatheter\b/, /\b(diabetes|diabetiker\w*|katheter)\b/] },
} satisfies Record<string, Sign>;

export type SignId = keyof typeof SIGN_LIST;
export const SIGNS: Record<SignId, Sign> = SIGN_LIST;

export interface Symptom {
  id: string;
  /** How the sentence "you have …" ends */
  name: Localized;
  match: RegExp[];
  /** Most important first: when several symptoms meet, the list is cut from the end */
  signs: SignId[];
  causes: Localized;
  care: Localized[];
  see: Localized;
  source: { label: string; url: string };
}

const WATER: Localized = { es: "Descansa y toma líquido de a poco durante el día.", en: "Rest, and drink small amounts through the day.", de: "Ruhen Sie sich aus und trinken Sie über den Tag verteilt." };
const PHARMACY: Localized = { es: "Pregunta en la farmacia qué remedio para el dolor o la fiebre puedes tomar. Cuenta tus otros remedios, alergias y enfermedades.", en: "Ask a pharmacist which medicine for pain or fever is safe for you. Mention your other medicines, allergies and conditions.", de: "Fragen Sie in der Apotheke, welches Mittel gegen Schmerz oder Fieber für Sie geeignet ist. Nennen Sie Ihre Medikamente, Allergien und Krankheiten." };

export const SYMPTOMS: Symptom[] = [
  {
    id: "headache", name: { es: "dolor de cabeza", en: "a headache", de: "Kopfschmerzen" },
    match: [/\b(dolor(es)?|duele|molestia|puntada\w*)( \w+){0,3} (cabeza|nuca|sien(es)?)\b/, /\bcabeza( \w+){0,2} duele\b/, /\b(cefalea|jaqueca|migrana)s?\b/, /\b(headaches?|migraines?)\b/, /\bhead (hurts|aches)\b/, /\bkopf(schmerz\w*|weh)\b/, /\bmigrane\b/, /\bkopf( \w+){0,2} (weh|schmerzt)\b/],
    signs: ["neck", "sudden", "confused", "stroke", "rash", "fit", "headinjury", "vomiting", "vision", "jaw", "strain"],
    causes: { es: "un resfrío o una gripe, tensión, dormir mal, saltarse comidas, tomar poca agua o usar analgésicos muy seguido", en: "a cold or flu, tension, poor sleep, skipped meals, too little water, or painkillers taken too often", de: "eine Erkältung oder Grippe, Verspannung, schlechter Schlaf, ausgelassene Mahlzeiten, zu wenig Wasser oder zu häufige Schmerzmittel" },
    care: [WATER, { es: "Evita usar analgésicos más de 10 días al mes: también pueden causar dolor de cabeza.", en: "Avoid painkillers on more than 10 days a month: they can cause headaches too.", de: "Nehmen Sie Schmerzmittel an höchstens 10 Tagen im Monat: Auch sie können Kopfschmerzen auslösen." }, PHARMACY],
    see: { es: "el dolor empeora, no cede con lo que probaste o vuelve seguido", en: "the pain gets worse, does not ease with what you tried or keeps coming back", de: "der Schmerz zunimmt, trotz Ihrer Maßnahmen bleibt oder immer wiederkehrt" },
    source: { label: "NHS, Headaches", url: "https://www.nhs.uk/symptoms/headaches/" },
  },
  {
    id: "fever", name: { es: "fiebre", en: "a fever", de: "Fieber" },
    match: [/\b(fiebre|afiebrad\w+|febril)\b/, /\b(3[89]|4[01])([.,]\d)? ?(°|grados|de temperatura)/, /\b(fever\w*|high temperature)\b/, /\bfieber\w*\b/],
    signs: ["neck", "rash", "confused", "breath", "fit", "highfever", "vomiting", "risk"],
    causes: { es: "una infección por virus, como un resfrío o una gripe", en: "a viral infection, such as a cold or flu", de: "eine Virusinfektion wie Erkältung oder Grippe" },
    care: [WATER, { es: "Usa ropa liviana y mide tu temperatura cada tantas horas. Anota los valores.", en: "Wear light clothes, take your temperature every few hours and write it down.", de: "Tragen Sie leichte Kleidung, messen Sie alle paar Stunden und notieren Sie die Werte." }, PHARMACY],
    see: { es: "la fiebre pasa de 2 o 3 días, sigue sobre 39,4 °C o aparece un síntoma nuevo", en: "the fever lasts more than 2 or 3 days, stays above 39.4 °C or a new symptom appears", de: "das Fieber länger als 2 bis 3 Tage dauert, über 39,4 °C bleibt oder ein neues Symptom dazukommt" },
    source: { label: "MedlinePlus, Fever", url: "https://medlineplus.gov/ency/article/003090.htm" },
  },
  {
    id: "throat", name: { es: "dolor de garganta o tos", en: "a sore throat or cough", de: "Halsschmerzen oder Husten" },
    match: [/\b(dolor|duele)( \w+){0,3} garganta\b/, /\b(tos|toso|tosiendo|resfri\w+|gripe)\b/, /\bsore throat\b/, /\bthroat (hurts|is sore)\b/, /\b(cough\w*|flu)\b/, /\bhalsschmerz\w*\b/, /\bhalsweh\b/, /\b(husten|huste|erkaltet|erkaltung|grippe)\b/],
    signs: ["breath", "swallow", "confused", "cough3", "highfever", "dry", "risk"],
    causes: { es: "una infección por virus que suele mejorar sola", en: "a viral infection that usually gets better by itself", de: "eine Virusinfektion, die meist von selbst abklingt" },
    care: [WATER, { es: "Prefiere comidas blandas o frías, y evita el humo.", en: "Choose soft or cool food, and avoid smoke.", de: "Essen Sie Weiches oder Kühles und meiden Sie Rauch." }, PHARMACY],
    see: { es: "la garganta no mejora en una semana o la tos pasa de tres semanas", en: "your throat is no better after a week, or the cough lasts more than three weeks", de: "der Hals nach einer Woche nicht besser ist oder der Husten länger als drei Wochen dauert" },
    source: { label: "NHS, Sore throat", url: "https://www.nhs.uk/symptoms/sore-throat/" },
  },
  {
    id: "belly", name: { es: "dolor abdominal", en: "stomach pain", de: "Bauchschmerzen" },
    match: [/\b(dolor(es)?|duele|puntada\w*|calambre\w*)( \w+){0,3} (guata|estomago|barriga|abdom\w+|vientre|panza)\b/, /\b(stomach|belly|tummy|abdominal) (ache|pain|hurts|cramps)\b/, /\bstomach-?ache\b/, /\bbauch(schmerz\w*|weh|krampf\w*)\b/, /\bbauch( \w+){0,2} (weh|schmerzt)\b/],
    signs: ["bellysudden", "bloodvomit", "stool", "blocked", "rash", "breath", "vomiting", "bloodlittle", "risk"],
    causes: { es: "gases, indigestión, estreñimiento o una infección intestinal", en: "trapped wind, indigestion, constipation or a stomach bug", de: "Blähungen, Verdauungsbeschwerden, Verstopfung oder ein Magen-Darm-Infekt" },
    care: [WATER, { es: "Come liviano y en porciones chicas.", en: "Eat light, small meals.", de: "Essen Sie leichte, kleine Mahlzeiten." }, { es: "Fíjate dónde duele y si se mueve de lugar: es lo primero que te preguntarán.", en: "Notice where it hurts and whether it moves: it is the first thing you will be asked.", de: "Achten Sie darauf, wo es schmerzt und ob es wandert: Danach wird man Sie zuerst fragen." }],
    see: { es: "el dolor empeora, no se va o vuelve seguido", en: "the pain gets worse, does not go away or keeps coming back", de: "der Schmerz zunimmt, bleibt oder immer wiederkehrt" },
    source: { label: "NHS, Stomach ache", url: "https://www.nhs.uk/symptoms/stomach-ache/" },
  },
  {
    id: "gastro", name: { es: "vómitos o diarrea", en: "vomiting or diarrhoea", de: "Erbrechen oder Durchfall" },
    match: [/\b(vomit\w+|diarrea|nauseas?|colitis)\b/, /\b(vomit\w*|throwing up|diarrh\w+|nausea|nauseous)\b/, /\b(erbrech\w*|erbroch\w+|durchfall|ubelkeit)\b/, /\bmir ist (ubel|schlecht)\b/],
    signs: ["bloodvomit", "bellysudden", "confused", "neck", "sudden", "breath", "poison", "stool", "dry", "vomiting", "bloodlittle", "risk"],
    causes: { es: "una infección intestinal o algo que comiste", en: "a stomach bug or something you ate", de: "ein Magen-Darm-Infekt oder etwas, das Sie gegessen haben" },
    care: [{ es: "Toma sorbos pequeños y seguidos. Si vomitas, espera 5 a 10 minutos y sigue más lento.", en: "Take small, frequent sips. If you vomit, wait 5 to 10 minutes and go slower.", de: "Trinken Sie oft kleine Schlucke. Nach Erbrechen 5 bis 10 Minuten warten, dann langsamer weiter." }, { es: "Pregunta en la farmacia por sales de rehidratación.", en: "Ask a pharmacist about rehydration salts.", de: "Fragen Sie in der Apotheke nach Elektrolytlösungen." }, { es: "Lávate bien las manos y quédate en casa hasta 48 horas después del último episodio.", en: "Wash your hands well and stay home until 48 hours after the last episode.", de: "Waschen Sie sich gründlich die Hände und bleiben Sie bis 48 Stunden nach dem letzten Mal zu Hause." }],
    see: { es: "los vómitos pasan de 2 días o la diarrea de 7", en: "the vomiting lasts more than 2 days or the diarrhoea more than 7", de: "das Erbrechen länger als 2 Tage oder der Durchfall länger als 7 Tage dauert" },
    source: { label: "NHS inform, Gastroenteritis", url: "https://www.nhsinform.scot/illnesses-and-conditions/stomach-liver-and-gastrointestinal-tract/gastroenteritis-in-adults/" },
  },
  {
    id: "back", name: { es: "dolor de espalda", en: "back pain", de: "Rückenschmerzen" },
    match: [/\b(dolor(es)?|duele|puntada\w*)( \w+){0,3} (espalda|lumbar|cintura)\b/, /\b(lumbago|ciatica)\b/, /\bback (pain|ache|hurts)\b/, /\bbackache\b/, /\bsciatica\b/, /\bruckenschmerz\w*\b/, /\brucken( \w+){0,2} (weh|schmerzt)\b/, /\bischias\b/],
    signs: ["saddle", "blocked", "breath", "accident", "worse", "feverback", "risk"],
    causes: { es: "un esfuerzo o una mala postura, y suele mejorar en unas semanas", en: "a strain or posture, and it usually improves within weeks", de: "Überlastung oder Haltung, und meist bessert es sich in einigen Wochen" },
    care: [{ es: "Sigue moviéndote dentro de lo que puedas: pasar días en cama lo empeora.", en: "Keep moving as much as you can: days in bed make it worse.", de: "Bleiben Sie in Bewegung, so gut es geht: Tagelange Bettruhe verschlimmert es." }, { es: "Prueba calor o frío envuelto en un paño.", en: "Try heat or cold wrapped in a cloth.", de: "Versuchen Sie Wärme oder Kälte, in ein Tuch gewickelt." }, PHARMACY],
    see: { es: "no mejora en unas 4 semanas o te impide tus actividades", en: "it is no better after about 4 weeks or stops your daily activities", de: "es nach etwa 4 Wochen nicht besser ist oder Ihren Alltag verhindert" },
    source: { label: "NHS, Back pain", url: "https://www.nhs.uk/conditions/back-pain/" },
  },
  {
    id: "dizzy", name: { es: "mareos", en: "dizziness", de: "Schwindel" },
    match: [/\b(mareo\w*|maread\w+|vertigo)\b/, /\b(dizz\w+|lightheaded|vertigo)\b/, /\bschwind(el\w*|lig)\b/],
    signs: ["stroke", "breath", "faint", "hearing", "sudden", "dry", "risk"],
    causes: { es: "pararse muy rápido, tomar poco líquido, un problema del oído interno o un remedio", en: "standing up too fast, too little fluid, an inner ear problem or a medicine", de: "zu schnelles Aufstehen, zu wenig Flüssigkeit, das Innenohr oder ein Medikament" },
    care: [{ es: "Recuéstate hasta que pase y levántate despacio.", en: "Lie down until it passes, then get up slowly.", de: "Legen Sie sich hin, bis es vorbei ist, und stehen Sie langsam auf." }, WATER, { es: "No manejes ni subas a alturas mientras dure.", en: "Do not drive or climb while it lasts.", de: "Fahren Sie nicht und steigen Sie nirgends hinauf, solange es anhält." }],
    see: { es: "no se va o vuelve seguido", en: "it does not go away or keeps coming back", de: "es nicht aufhört oder immer wiederkehrt" },
    source: { label: "NHS inform, Dizziness", url: "https://www.nhsinform.scot/illnesses-and-conditions/brain-nerves-and-spinal-cord/dizziness-lightheadedness/" },
  },
  {
    id: "urine", name: { es: "molestias al orinar", en: "trouble when you pass urine", de: "Beschwerden beim Wasserlassen" },
    match: [/\b(dolor|duele|ard\w+|arde|molest\w+)( \w+){0,3} (orinar|orina|pipi)\b/, /\borin\w+( \w+){0,3} (arde|duele|seguido)\b/, /\b(infeccion urinaria|cistitis)\b/, /\b(burn\w*|hurts|pain\w*)( \w+){0,4} (pee|peeing|urinat\w+)\b/, /\b(uti|cystitis|urinary infection)\b/, /\bbrenn\w*( \w+){0,3} (wasserlassen|urinieren|pinkeln)\b/, /\b(blasenentzundung|harnwegsinfekt\w*)\b/],
    signs: ["confused", "blocked", "flank", "bloodlittle", "urinerisk", "risk"],
    causes: { es: "una infección urinaria, que se confirma con un examen de orina", en: "a urinary infection, which a urine test can confirm", de: "ein Harnwegsinfekt, den ein Urintest bestätigen kann" },
    care: [WATER, { es: "No uses antibióticos que te sobraron de otra vez.", en: "Do not use antibiotics left over from before.", de: "Nehmen Sie keine übrig gebliebenen Antibiotika." }],
    see: { es: "las molestias siguen. Si eres hombre, consulta hoy aunque sean leves", en: "it continues. If you are a man, see someone today even if it is mild", de: "es anhält. Als Mann gehen Sie auch bei leichten Beschwerden heute zum Arzt" },
    source: { label: "NHS inform, UTI in adults", url: "https://www.nhsinform.scot/illnesses-and-conditions/kidneys-bladder-and-prostate/urinary-tract-infection-uti-in-adults/" },
  },
  {
    id: "palpitations", name: { es: "palpitaciones", en: "palpitations", de: "Herzklopfen" },
    match: [/\bpalpitacion\w*\b/, /\bcorazon( \w+){0,3} (rapido|acelerad\w+|fuerte|saltad\w+)\b/, /\bpalpitations?\b/, /\bheart( \w+){0,2} (racing|pounding|fluttering)\b/, /\bherz(klopfen|rasen|stolpern)\b/],
    signs: ["breath", "faint", "persist", "stroke", "ongoing", "risk"],
    causes: { es: "estrés, ejercicio, café, algunos remedios, anemia o la tiroides", en: "stress, exercise, coffee, some medicines, anaemia or the thyroid", de: "Stress, Bewegung, Kaffee, manche Medikamente, Blutarmut oder die Schilddrüse" },
    care: [{ es: "Siéntate y descansa. Toma tu pulso un minuto y anota el número y la hora.", en: "Sit and rest. Count your pulse for a minute and write down the number and the time.", de: "Setzen Sie sich und ruhen Sie. Zählen Sie eine Minute den Puls und notieren Sie Wert und Uhrzeit." }, { es: "Anota qué hacías cuando empezaron.", en: "Write down what you were doing when they started.", de: "Notieren Sie, was Sie beim Beginn getan haben." }],
    see: { es: "vuelven, empeoran o duran más de unos minutos", en: "they come back, get worse or last more than a few minutes", de: "es wiederkommt, schlimmer wird oder länger als einige Minuten dauert" },
    source: { label: "NHS, Heart palpitations", url: "https://www.nhs.uk/symptoms/heart-palpitations/" },
  },
  {
    id: "joint", name: { es: "dolor en una articulación o un músculo", en: "joint or muscle pain", de: "Gelenk- oder Muskelschmerzen" },
    match: [/\b(dolor(es)?|duele|torci)( \w+){0,3} (rodillas?|tobillos?|hombros?|caderas?|codos?|munecas?|articulacion\w*|musculos?|piernas?|brazos?|pies?|manos?)\b/, /\b(knee|ankle|shoulder|hip|elbow|wrist|joint|muscle|leg|foot|hand)s?( \w+){0,2} (pain|hurts?|aches?)\b/, /\b(knie|gelenk|schulter|huft|muskel)\w*schmerz\w*\b/, /\b(knie|knochel|schulter|hufte|ellbogen|handgelenk)( \w+){0,2} (weh|schmerzt)\b/],
    signs: ["weight", "accident", "breath", "hot", "risk"],
    causes: { es: "una lesión leve, sobrecarga o desgaste", en: "a minor injury, overuse or wear", de: "eine leichte Verletzung, Überlastung oder Abnutzung" },
    care: [{ es: "Descansa esa parte unos días sin dejarla quieta del todo.", en: "Rest that part for a few days without keeping it completely still.", de: "Schonen Sie die Stelle einige Tage, ohne sie ganz stillzulegen." }, { es: "Pon frío envuelto en un paño, hasta 20 minutos cada vez.", en: "Use ice wrapped in a cloth, up to 20 minutes at a time.", de: "Kühlen Sie mit Eis in einem Tuch, jeweils bis zu 20 Minuten." }, PHARMACY],
    see: { es: "no mejora después de 2 semanas de cuidados en casa", en: "it is no better after 2 weeks of care at home", de: "es nach 2 Wochen Selbsthilfe nicht besser ist" },
    source: { label: "NHS, Joint pain", url: "https://www.nhs.uk/symptoms/joint-pain/" },
  },
];

/** Used when someone feels ill and names no symptom from the list. */
export const UNWELL: Symptom = {
  id: "unwell", name: { es: "malestar", en: "feeling unwell", de: "Unwohlsein" },
  match: [/\b(me siento|me encuentro|estoy)( \w+){0,2} (mal|enferm\w+|pesim\w+|decaid\w+|raro|rara)\b/, /\bno me siento bien\b/, /\bme duele\b/, /\b(feel|feeling|i am|i'm)( \w+){0,2} (sick|ill|unwell|bad|awful|weird)\b/, /\bhurts\b/, /\b(mir geht es|ich fuhle mich)( \w+){0,2} (schlecht|krank|nicht gut|unwohl)\b/, /\bich bin krank\b/, /\btut( \w+){0,2} weh\b/],
  signs: ["breath", "stroke", "confused", "faint", "rash", "highfever", "risk"],
  causes: { es: "muchas cosas distintas, así que los detalles importan", en: "many different things, so the details matter", de: "viele verschiedene Dinge, deshalb zählen die Einzelheiten" },
  care: [WATER, { es: "Mide tu temperatura y anótala.", en: "Take your temperature and write it down.", de: "Messen Sie Ihre Temperatur und notieren Sie sie." }, { es: "Escríbeme qué sientes, dónde y desde cuándo.", en: "Tell me what you feel, where and since when.", de: "Schreiben Sie mir, was Sie spüren, wo und seit wann." }],
  see: { es: "no mejora en unos días o aparece algo nuevo", en: "you are no better in a few days or something new appears", de: "es in einigen Tagen nicht besser wird oder etwas Neues auftritt" },
  source: { label: "MedlinePlus, Fever", url: "https://medlineplus.gov/ency/article/003090.htm" },
};

export const symptomById = (id: string): Symptom | undefined => [...SYMPTOMS, UNWELL].find((s) => s.id === id);
/** The lists above are for adults. */
export const CHILD = /\b(mi|nuestr[oa]|el|la) (hij[oa]|bebe|guagua|niet[oa]|nin[oa]|sobrin[oa])\b|\b(guagua|bebe|nin[oa]) de \d+\b|\bmy (son|daughter|baby|child|kid|toddler)\b|\bmein\w* (sohn|tochter|baby|kind)\b/;
