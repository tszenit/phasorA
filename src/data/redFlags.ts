import type { Localized } from "../i18n";

/**
 * Warning signs that must never depend on a language model.
 * Patterns run on lower-case text without accents, in the three languages at once.
 */
export type Urgency = "crisis" | "emergency" | "today";
export interface RedFlag {
  id: string;
  urgency: Urgency;
  label: Localized;
  /** Any match raises the flag */
  any: RegExp[];
  /** When present, one of these must match somewhere in the conversation too */
  with?: RegExp[];
  /** Raised even inside a negated sentence */
  firm?: boolean;
  /** Also raised outside the patient profile */
  everywhere?: boolean;
}

export const RED_FLAGS: RedFlag[] = [
  {
    id: "crisis", urgency: "crisis", firm: true, everywhere: true,
    label: { en: "Thoughts of suicide or self-harm", es: "Pensamientos de suicidio o de hacerse daño", de: "Gedanken an Suizid oder Selbstverletzung" },
    any: [
      /\b(kill|killing|harm|harming) myself\b/, /\bend(ing)? my (own )?life\b/, /\btake my (own )?life\b/, /\bhurt(ing)? myself on purpose\b/, /\bwant to hurt myself\b/, /\bi('m| am| feel) suicidal\b/, /\b(don'?t|do not) want to (live|be alive|exist)\b/, /\bbetter off without me\b/,
      /\bsuicidarme\b/, /\bme (quiero|voy a) (suicidar|matar)\b/, /\bmatarme\b/, /\bquitarme la vida\b/, /\bacabar con mi vida\b/, /\b(hacerme|haciendome|me hago) dano\b/, /\b(autolesion\w*|cortarme)\b/, /\bno quiero (seguir viviendo|vivir|existir)\b/, /\bideas? suicidas?\b/, /\bpensamientos? suicidas?\b/,
      /\bmich (umbringen|toten)\b/, /\bbringe mich um\b/, /\bmir das leben nehmen\b/, /\bmir (etwas|selbst) antun\b/, /\bselbst verletzen\b/, /\b(will|mochte) nicht mehr (leben|da sein)\b/, /\bsuizidgedanken\b/, /\bselbstmordgedanken\b/,
    ],
  },
  {
    id: "crisis-wish", urgency: "crisis", everywhere: true,
    label: { en: "Thoughts of dying", es: "Pensamientos de morir", de: "Gedanken ans Sterben" },
    any: [/\bi (just )?want to die\b/, /\bwish i (was|were) dead\b/, /\bquiero morir(me)?\b(?! de (la )?(risa|verguenza|pena|ganas|calor|hambre))/, /\bme quiero morir\b(?! de (la )?(risa|verguenza|pena|ganas|calor|hambre))/, /\bojala (estuviera|estar) muert[oa]\b/, /\b(will|mochte) (nur noch )?sterben\b/],
  },
  {
    id: "chest", urgency: "emergency",
    label: { en: "Chest pain or pressure", es: "Dolor u opresión en el pecho", de: "Brustschmerz oder Druck auf der Brust" },
    any: [
      /\b(chest|breastbone)( \w+){0,2} (pain|pains|pressure|tightness|hurts?|aches?|feels? (tight|heavy))\b/, /\b(pain|pressure|tightness|squeezing|heaviness)( \w+){0,3} chest\b/,
      /\b(dolor|duele|presion|opresion|apreta\w*|aprieta|puntada\w*|peso)( \w+){0,4} (pecho|torax|toracico)\b/, /\bpecho( \w+){0,3} (duele|apretado|oprimido|aprieta)\b/, /\bdolor toracico\b/,
      /\bbrust(schmerz\w*|enge|druck)\b/, /\b(schmerz\w*|druck|enge|stechen)( \w+){0,3} (brust|brustkorb)\b/, /\bbrust( \w+){0,2} (schmerzt|druckt|sticht)\b/,
    ],
  },
  {
    id: "stroke", urgency: "emergency",
    label: { en: "Possible stroke: face, arm, speech or sudden vision change", es: "Posible ataque cerebral: cara, brazo, habla o visión repentinamente alterados", de: "Möglicher Schlaganfall: Gesicht, Arm, Sprache oder plötzliche Sehstörung" },
    any: [
      /\b(face|mouth|smile)( \w+){0,3} (droop\w*|crooked|numb|fallen)\b/, /\b(can'?t|cannot|can not|unable to) (speak|talk|move my|lift my|raise my|feel my)\b(?! (neck|head)\b)/, /\bslurr\w+\b/, /\bsudden\w*( \w+){0,3} (weakness|numbness|confusion|blind\w*|vision)\b/, /\b(arm|leg|side)( \w+){0,4} (suddenly )?(weak|numb|paraly\w+)\b/, /\b(numb|weak)( \w+){0,3} (one side|arm|left side|right side)\b/,
      /\b(cara|boca|sonrisa)( \w+){0,3} (caida|torcida|chueca|dormida)\b/, /\b(se me|le) (tuerce|torcio|durmio|cayo)( \w+){0,2} (cara|boca|brazo)\b/, /\bno (puedo|puede|logro|logra) (hablar|mover (el|la|un|una|mi|su))\b(?! (cuello|nuca|cabeza)\b)/, /\b(habla|hablo|hablando)( \w+){0,2} (enredad\w+|arrastrad\w+|raro)\b/, /\b(brazo|pierna|lado)( \w+){0,4} (dormid\w+|sin fuerza|debil|paralizad\w+|adormecid\w+)\b/, /\b(perdi|perdio|perdida)( \w+){0,3} (vision|vista|fuerza)( \w+){0,3} (repente|subit\w+|golpe)\b/, /\bde repente( \w+){0,3} no veo\b/,
      /\b(gesicht|mundwinkel|mund)( \w+){0,3} (hangt|schief|taub|gelahmt)\b/, /\bkann (nicht( mehr)?|kaum) (sprechen|reden)\b/, /\bkann( \w+){0,3} (arm|bein)( \w+){0,2} nicht( mehr)? (bewegen|heben)\b/, /\bplotzlich\w*( \w+){0,3} (taub\w*|schwach\w*|blind|lahmung|sehstorung\w*|verwirrt)\b/, /\bverwaschene sprache\b/, /\b(arm|bein|seite)( \w+){0,3} (taub|gelahmt)\b/,
    ],
  },
  {
    id: "breathing", urgency: "emergency",
    label: { en: "Severe trouble breathing", es: "Dificultad grave para respirar", de: "Schwere Atemnot" },
    any: [
      /\b(can'?t|cannot|can not|struggling to|hard to|unable to|trouble|difficulty) (breathe|breathing|get (enough )?air|catch (my|his|her) breath)\b/, /\b(blue|grey|gray) lips\b/, /\blips( \w+){0,2} (blue|grey|gray)\b/, /\bgasping\b/, /\bchoking\b/,
      /\bno (puedo|puede|logro) respirar\b/, /\b(me|le) (falta|cuesta)( \w+){0,2} (aire|respirar)\b/, /\bme (ahogo|estoy ahogando|asfixio)\b/, /\bse (ahoga|esta ahogando|asfixia)\b/, /\bdificultad( \w+){0,2} respirar\b/, /\blabios( \w+){0,2} (azul\w*|morad\w*)\b/,
      /\b(bekomme|kriege|bekommt|kriegt)( \w+){0,2} (keine|kaum) luft\b/, /\bkeine luft\b/, /\bkann (nicht|kaum)( \w+){0,2} atmen\b/, /\batemnot\b/, /\bersticke\b/, /\bblaue lippen\b/,
    ],
  },
  {
    id: "anaphylaxis", urgency: "emergency",
    label: { en: "Possible severe allergic reaction", es: "Posible reacción alérgica grave", de: "Mögliche schwere allergische Reaktion" },
    any: [
      /\b(throat|tongue|lips|face)( \w+){0,3} (swell\w*|swollen|closing|tight)\b/, /\b(swelling|swollen)( \w+){0,3} (throat|tongue|lips|face)\b/,
      /\b(garganta|lengua|labios?|cara)( \w+){0,3} (hinchad\w+|hincha\w*|cierra|cerrando)\b/, /\b(hincha\w*|hinchazon|cierra)( \w+){0,4} (garganta|lengua|labios?|cara)\b/,
      /\b(hals|zunge|lippen|gesicht|rachen)( \w+){0,3} (geschwollen|schwillt|schwellen|zugeschwollen)\b/, /\b(schwellung|geschwollene\w*)( \w+){0,3} (hals\w*|zunge|lippen|gesicht\w*)\b/,
    ],
  },
  {
    id: "bleeding", urgency: "emergency",
    label: { en: "Heavy bleeding, or blood when vomiting or coughing", es: "Sangrado abundante, o sangre al vomitar o toser", de: "Starke Blutung oder Blut beim Erbrechen oder Husten" },
    any: [
      /\b(bleeding( \w+){0,3} (won'?t stop|heavily|a lot)|(heavy|severe|uncontrolled) bleeding)\b/, /\b(vomit\w*|throwing up|cough\w*( up)?) (up )?blood\b/,
      /\b(sangr\w+|hemorragia)( \w+){0,3} (no para|mucho|mucha|abundante|no se detiene)\b/, /\b(mucha|abundante) sangre\b/, /\b(vomit\w+|tosiendo|toso|escupo)( \w+){0,2} sangre\b/, /\bsangre( \w+){0,2} (al toser|al vomitar)\b/,
      /\b(blute\w*|blutung)( \w+){0,3} (stark|nicht auf|hort nicht)\b/, /\bstarke blutung\b/, /\bblut (erbroch\w+|gespuckt|gehustet|erbrechen|husten)\b/,
    ],
  },
  {
    id: "seizure", urgency: "emergency",
    label: { en: "Seizure, fainting or hard to wake", es: "Convulsión, desmayo o dificultad para despertar", de: "Krampfanfall, Ohnmacht oder schwer weckbar" },
    any: [
      /\b(having|had|has) (a )?(seizure|fit|convulsion)s?\b/, /\bconvuls\w+\b/, /\b(passed out|unconscious|fainted|won'?t wake up|can'?t wake|unresponsive)\b/,
      /\bconvulsion\w*\b/, /\b(me|se) desmay\w+\b/, /\b(inconsciente|no despierta|no reacciona|no responde|perdi[o]? el conocimiento|perdi la conciencia)\b/, /\bataque epileptico\b/,
      /\bkrampfanfall\b/, /\bepileptischer anfall\b/, /\b(bewusstlos|ohnmachtig|nicht ansprechbar|wacht nicht auf|in ohnmacht)\b/,
    ],
  },
  {
    id: "poisoning", urgency: "emergency", firm: true, everywhere: true,
    label: { en: "Overdose or poisoning", es: "Sobredosis o intoxicación", de: "Überdosis oder Vergiftung" },
    any: [
      /\b(took|taken|swallowed|drank)( \w+){0,3} (too many (pills|tablets|painkillers|capsules|sleeping)|(whole|entire) (box|bottle|pack)|all (the|my) (pills|tablets)|bleach|poison)\b/, /\bi (have )?overdosed\b/,
      /\b(tome|tomo|trague|trago|me tome|se tomo)( \w+){0,3} (demasiad\w+ (pastillas|tabletas|capsulas|remedios|medicament\w+|paracetamol)|todas (las|mis) pastillas|caja entera|cloro|veneno|frasco entero)\b/, /\bme (tome una )?sobredosis\b/,
      /\bzu viele (tabletten|pillen|schlaftabletten)\b/, /\b(alle|ganze packung)( \w+){0,2} (tabletten|pillen)( \w+){0,2} (genommen|geschluckt)\b/, /\bich habe( \w+){0,2} uberdosis\b/,
    ],
  },
  {
    id: "headache", urgency: "emergency",
    label: { en: "Headache that peaked within seconds, or the worst of your life", es: "Dolor de cabeza que llegó al máximo en segundos, o el peor de tu vida", de: "Kopfschmerz, der in Sekunden am stärksten war, oder der schlimmste des Lebens" },
    any: [/\b(headache|head hurts|pain in my head|thunderclap)\b/, /\b(dolor de cabeza|cefalea|duele( \w+){0,3} cabeza)\b/, /\b(kopfschmerz\w*|kopfweh)\b/],
    with: [
      /\bworst headache\b/, /\bthunderclap\b/, /\bpeor dolor de cabeza\b/, /\bdolor de cabeza( \w+){0,3} (explosivo|subito|repentino|como nunca)\b/, /\b(schlimmste\w*|starkste\w*)( \w+){0,2} kopfschmerz\w*\b/, /\bplotzlich\w*( \w+){0,2} kopfschmerz\w*\b/,
      /\bwithin seconds\b/, /\bin (one|a) (single )?second\b/, /\bcame on suddenly\b/, /\bworst( \w+){0,3} (of my life|ever)\b/, /\bworst i('ve| have) ever\b/,
      /\ben (un|pocos|unos|cosa de) segundos?\b/, /\bde un segundo a otro\b/, /\bde golpe\b/, /\bpeor( \w+){0,4} (de mi vida|de la vida|que he tenido)\b/,
      /\bin (einer|wenigen) sekunden?\b/, /\bvon einer sekunde\b/, /\bschlagartig\b/, /\b(schlimmste\w*|starkste\w*)( \w+){0,4} (meines lebens|je)\b/,
    ],
  },
  {
    id: "meningitis", urgency: "emergency",
    label: { en: "Fever or headache, and the neck does not bend", es: "Fiebre o dolor de cabeza y el cuello no se puede doblar", de: "Fieber oder Kopfschmerz, und der Nacken lässt sich nicht beugen" },
    any: [/\b(fever|headache|head hurts|temperature of (3[89]|4[01]))\b/, /\b(fiebre|dolor de cabeza|cefalea|duele( \w+){0,3} cabeza)\b/, /\b(fieber|kopfschmerz\w*|kopfweh)\b/],
    with: [
      /\b(can't|cannot|can not|unable to|hard to) (bend|move|flex)( \w+){0,2} neck\b/, /\b(can't|cannot|can not|unable to) (touch|bring|get|put)( \w+){0,2} chin\b/, /\bstiff neck\b/, /\bneck( \w+){0,2} stiff\b/,
      /\b(no (puedo|puede|logro|logra|consigo|podemos)|me cuesta|le cuesta)( \w+){0,2} (doblar|mover|flectar|flexionar|bajar|inclinar)\w*( \w+){0,2} (cuello|nuca|cabeza|menton)\b/, /\b(cuello|nuca)( \w+){0,2} (rigid\w+|ties\w+|dur[ao])\b/, /\brigidez de (nuca|cuello)\b/,
      /\b(nacken|hals|kinn)( \w+){0,5} nicht( \w+){0,2} (beugen|bewegen|senken|bringen)\b/, /\b(nacken|hals)( \w+){0,2} steif\b/, /\bsteif\w* (nacken|hals)\b/, /\bnackensteif\w+\b/,
    ],
  },
  {
    id: "dka", urgency: "emergency",
    label: { en: "Diabetes with vomiting, fast breathing, confusion or strong sleepiness", es: "Diabetes con vómitos, respiración rápida, confusión o mucho sueño", de: "Diabetes mit Erbrechen, schneller Atmung, Verwirrtheit oder starker Schläfrigkeit" },
    any: [/\b(diabet\w*|insulin\w*|blood sugar|glucosa|glicemia|azucar (alta|en la sangre)|blutzucker)\b/],
    with: [
      /\b(vomit\w*|throwing up|breathing (fast|deep)|fast breathing|confus\w*|fruity|very (sleepy|drowsy)|ketones)\b/,
      /\b(vomito\w*|vomitando|vomitar|respir\w+( \w+){0,2} (rapid\w+|agitad\w+)|confundid\w+|confusion|somnolien\w+|mucho sueno|cetonas|aliento( \w+){0,2} (fruta|acetona))\b/,
      /\b(erbrech\w*|erbroch\w+|schnelle atmung|atme\w* schnell|verwirrt\w*|schlafrig|ketone|aceton\w*)\b/,
    ],
  },
  {
    id: "spine", urgency: "emergency",
    label: { en: "Back pain with numbness between the legs or loss of bladder control", es: "Dolor de espalda con adormecimiento entre las piernas o pérdida de control de la orina", de: "Rückenschmerz mit Taubheit zwischen den Beinen oder Blasenschwäche" },
    any: [/\bback pain\b/, /\bback hurts\b/, /\b(dolor de|duele la) (espalda|lumbar|cintura)\b/, /\b(rucken\w*|kreuz)schmerz\w*\b/],
    with: [/\b(numb( \w+){0,4} (groin|between my legs|genitals|saddle)|(can'?t|cannot) (pee|urinate|control)|incontinen\w+|wet myself)\b/, /\b((dormid\w+|adormec\w+|no siento)( \w+){0,4} (entrepierna|genitales|ingle|piernas)|no (puedo|logro) orinar|me orino|me hago pipi|incontinencia)\b/, /\b(taub\w*( \w+){0,4} (schritt|genital\w*|beinen)|kann nicht( \w+){0,2} (urinieren|pinkeln|wasser lassen)|inkontinen\w+)\b/],
  },
  {
    id: "infant", urgency: "emergency",
    label: { en: "Fever in a baby younger than 3 months", es: "Fiebre en un bebé menor de 3 meses", de: "Fieber bei einem Baby unter 3 Monaten" },
    any: [/\b(fever|temperature of (38|39|40))\b/, /\bfiebre\b/, /\bfieber\b/],
    with: [/\b(newborn|(1|2|one|two)[- ]month[- ]old|\d+[- ]weeks?[- ]old|\d+[- ]days?[- ]old)\b/, /\b(recien nacid\w+|(1|2|un|dos) mes(es)?( de (edad|vida|nacid\w+))?|\d+ (dias|semanas)( de (edad|vida|nacid\w+)))\b/, /\b(neugeboren\w*|(1|2|ein|zwei) monate? alt|\d+ (tage|wochen) alt)\b/],
  },
  {
    id: "pregnancy", urgency: "emergency",
    label: { en: "Bleeding, severe pain or vision changes in pregnancy", es: "Sangrado, dolor intenso o cambios de visión en el embarazo", de: "Blutung, starke Schmerzen oder Sehstörungen in der Schwangerschaft" },
    any: [/\bpregnan\w+\b/, /\bembaraz\w+\b/, /\bschwanger\w*\b/],
    with: [/\b(bleed\w*|severe (pain|headache)|blurr\w+ vision|baby( \w+){0,3} (not|stopped) mov\w+)\b/, /\b(sangr\w+|dolor( \w+){0,2} (fuerte|intenso)|veo borroso|vision borrosa|bebe( \w+){0,2} no se mueve)\b/, /\b(blut\w*|starke\w* schmerz\w*|sehe verschwommen|baby bewegt sich nicht)\b/],
  },
  {
    id: "clot", urgency: "today",
    label: { en: "One leg swollen and painful", es: "Una pierna hinchada y con dolor", de: "Ein geschwollenes, schmerzendes Bein" },
    any: [/\b(leg|calf)( \w+){0,4} (swollen|swelling)\b/, /\b(swollen|swelling)( \w+){0,3} (leg|calf)\b/, /\b(pierna|pantorrilla)( \w+){0,4} hinchad\w+\b/, /\bhinchazon( \w+){0,3} (pierna|pantorrilla)\b/, /\b(bein|wade)( \w+){0,3} geschwollen\b/],
  },
  {
    id: "stool", urgency: "today",
    label: { en: "Blood in stool or urine, or black stools", es: "Sangre en las heces o la orina, o heces negras", de: "Blut im Stuhl oder Urin oder schwarzer Stuhl" },
    any: [/\bblood( \w+){0,3} (stool|poo|poop|urine|pee)\b/, /\bblack stools?\b/, /\bsangre( \w+){0,4} (heces|deposicion\w*|caca|orina|pipi)\b/, /\b(heces|deposicion\w*) negras\b/, /\bblut( \w+){0,2} (stuhl|urin)\b/, /\bschwarzer stuhl\b/],
  },
  {
    id: "mri-metal", urgency: "today",
    label: { en: "Implant or metal in the body before an MRI: tell the MRI team before entering the room", es: "Implante o metal en el cuerpo antes de una resonancia: avisa al equipo antes de entrar a la sala", de: "Implantat oder Metall im Körper vor einem MRT: Informieren Sie das MRT-Team, bevor Sie den Raum betreten" },
    any: [/\b(pacemaker|defibrillator|cochlear implant|aneurysm clip|metal( \w+){0,4} eye|shrapnel|neurostimulator|insulin pump)\b/, /\b(marcapasos?|desfibrilador|implante coclear|clip( \w+){0,2} aneurisma|metal( \w+){0,4} ojo|esquirla\w*|neuroestimulador|bomba de insulina)\b/, /\b(herzschrittmacher|schrittmacher|defibrillator|cochlea\w*|aneurysma\w*clip\w*|metall\w*( \w+){0,4} auge|splitter|insulinpumpe)\b/],
    with: [/\b(mri|mrt|scan|scanner|resonancia|resonador|kernspin\w*|magnet\w*)\b/],
  },
];

export interface EmergencyLine { label: Localized; number: string }
export interface Country { id: string; name: Localized; ambulance: string; crisis: EmergencyLine[]; zones: RegExp }
const line = (number: string, en: string, es: string, de: string): EmergencyLine => ({ number, label: { en, es, de } });

/** Public numbers, checked against official pages in December 2026. See docs/CHAT.md. */
export const COUNTRIES: Country[] = [
  { id: "CL", name: { en: "Chile", es: "Chile", de: "Chile" }, ambulance: "131", crisis: [line("*4141", "Suicide prevention line, 24 h", "Línea de prevención del suicidio, 24 h", "Suizidprävention, 24 h")], zones: /Santiago|Punta_Arenas|Easter|Coyhaique/ },
  { id: "AR", name: { en: "Argentina", es: "Argentina", de: "Argentinien" }, ambulance: "107 / 911", crisis: [line("0800-999-0091", "Mental health emergencies, 24 h", "Urgencias de salud mental, 24 h", "Psychiatrische Notfälle, 24 h")], zones: /Argentina|Buenos_Aires/ },
  { id: "MX", name: { en: "Mexico", es: "México", de: "Mexiko" }, ambulance: "911", crisis: [line("800 911 2000", "Línea de la Vida, 24 h", "Línea de la Vida, 24 h", "Línea de la Vida, 24 h")], zones: /Mexico|Monterrey|Cancun|Tijuana|Merida|Hermosillo|Chihuahua/ },
  { id: "ES", name: { en: "Spain", es: "España", de: "Spanien" }, ambulance: "112", crisis: [line("024", "Suicidal behaviour line, 24 h", "Línea de atención a la conducta suicida, 24 h", "Hilfe bei Suizidgedanken, 24 h")], zones: /Madrid|Canary|Ceuta/ },
  { id: "DE", name: { en: "Germany", es: "Alemania", de: "Deutschland" }, ambulance: "112", crisis: [line("0800 1110111", "TelefonSeelsorge, 24 h", "TelefonSeelsorge, 24 h", "TelefonSeelsorge, 24 h")], zones: /Berlin|Busingen/ },
  { id: "AT", name: { en: "Austria", es: "Austria", de: "Österreich" }, ambulance: "144", crisis: [line("142", "TelefonSeelsorge, 24 h", "TelefonSeelsorge, 24 h", "TelefonSeelsorge, 24 h")], zones: /Vienna/ },
  { id: "CH", name: { en: "Switzerland", es: "Suiza", de: "Schweiz" }, ambulance: "144", crisis: [line("143", "Die Dargebotene Hand, 24 h", "Die Dargebotene Hand, 24 h", "Die Dargebotene Hand, 24 h")], zones: /Zurich/ },
  { id: "GB", name: { en: "United Kingdom", es: "Reino Unido", de: "Vereinigtes Königreich" }, ambulance: "999", crisis: [line("116 123", "Samaritans, 24 h", "Samaritans, 24 h", "Samaritans, 24 h")], zones: /London/ },
  { id: "US", name: { en: "United States", es: "Estados Unidos", de: "USA" }, ambulance: "911", crisis: [line("988", "Suicide & Crisis Lifeline, 24 h", "Línea 988 de Prevención del Suicidio y Crisis, 24 h", "988 Suicide & Crisis Lifeline, 24 h")], zones: /New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Honolulu|Detroit|Boise|Indiana|Kentucky/ },
];
