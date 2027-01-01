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
  /** What to do in the minutes before help: only where waiting does harm, and only what the source says */
  doNow?: { text: Localized; source: { label: string; url: string } };
}

const POISON: RedFlag["doNow"] = {
  text: { en: "Do not make them vomit, and give nothing to eat or drink. Take the packaging, or an identical one, with you.", es: "No provoques el vómito ni des nada de comer o beber. Lleva el envase, o uno igual.", de: "Kein Erbrechen auslösen und nichts zu essen oder zu trinken geben. Nehmen Sie die Verpackung oder eine gleiche mit." },
  source: { label: "NHS, Poisoning", url: "https://www.nhs.uk/conditions/poisoning/" },
};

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
      // Speech that went and came back counts just the same
      /\b(lost (my|his|her) speech|(couldn'?t|could not) (speak|talk|get (my|the) words out))\b(?! (to|with|because|about|english|spanish|german)\b)/, /\bse (me|le) (fue|iba)( \w+){0,2} habla\b/, /\b(perdi|perdio|perdia)( \w+){0,2} habla\b/, /\bno (pude|pudo|podia|lograba) hablar\b(?! (con|porque|por|de|del|ingles|espanol|aleman)\b)/, /\bkonnte( \w+){0,6} nicht( mehr)? (sprechen|reden)\b/,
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
    label: { en: "Overdose or poisoning", es: "Sobredosis o intoxicación", de: "Überdosis oder Vergiftung" }, doNow: POISON,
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
    any: [/\b(fever|temperature of (38|39|40))\b/, /\bfiebre\b/, /\bfieber\b/, /\b(3[89]|4[01])([.,]\d)?\b(?! (anos?|years?|jahre?|semanas?|weeks?|wochen?|dias?|days?|tage?|kg|kilos?|cm)\b)/],
    with: [/\b(newborn|(1|2|one|two)[- ]month[- ]old|\d+[- ]weeks?[- ]old|\d+[- ]days?[- ]old)\b/, /\b(recien nacid\w+|(1|2|un|dos) mes(es)?( y medio)?( de (edad|vida|nacid\w+))?|\d+ (dias|semanas)( de (edad|vida|nacid\w+)))\b/, /\b(neugeboren\w*|(1|2|ein|zwei) monate? alt|\d+ (tage|wochen) alt)\b/],
  },
  {
    id: "pregnancy", urgency: "emergency",
    label: { en: "Bleeding, severe pain or vision changes in pregnancy", es: "Sangrado, dolor intenso o cambios de visión en el embarazo", de: "Blutung, starke Schmerzen oder Sehstörungen in der Schwangerschaft" },
    any: [/\bpregnan\w+\b/, /\bembaraz\w+\b/, /\bschwanger\w*\b/],
    with: [/\b(bleed\w*|severe (pain|headache)|blurr\w+ vision|baby( \w+){0,3} (not|stopped) mov\w+)\b/, /\b(sangr\w+|dolor( \w+){0,2} (fuerte|intenso)|veo borroso|vision borrosa|bebe( \w+){0,2} no se mueve)\b/, /\b(blut\w*|starke\w* schmerz\w*|sehe verschwommen|baby bewegt sich nicht)\b/],
  },
  {
    id: "embolism", urgency: "emergency",
    label: { en: "Swollen leg and trouble breathing or chest pain", es: "Pierna hinchada y dificultad para respirar o dolor en el pecho", de: "Geschwollenes Bein und Atemnot oder Brustschmerz" },
    any: [/\b(leg|calf)( \w+){0,4} (swollen|swelling)\b/, /\b(swollen|swelling)( \w+){0,3} (leg|calf)\b/, /\b(pierna|pantorrilla)( \w+){0,4} hinchad\w+\b/, /\b(hinchazon|hincho)( \w+){0,3} (pierna|pantorrilla)\b/, /\b(bein|wade)( \w+){0,3} (geschwollen|dick)\b/],
    with: [/\b(short(ness)? of breath|breathless|out of breath|(can'?t|cannot|hard to|trouble|difficulty) breath\w*|chest (pain|hurts))\b/, /\b(falta( \w+){0,2} aire|cuesta( \w+){0,2} respirar|dificultad( \w+){0,2} respirar|no puedo respirar|ahog\w+|(dolor|duele)( \w+){0,3} pecho)\b/, /\b((schlecht|schwer|kaum|keine)( \w+){0,1} luft|atemnot|kurzatmig|brustschmerz\w*)\b/],
  },
  {
    id: "testicle", urgency: "emergency",
    label: { en: "Sudden or severe testicle pain, or with vomiting", es: "Dolor de testículo repentino o intenso, o con vómitos", de: "Plötzlicher oder starker Hodenschmerz, oder mit Erbrechen" },
    any: [/\btesticle\w*\b/, /\btesticulo\w*\b/, /\bhoden\w*\b/],
    with: [/\b(sudden\w*|severe|terrible|unbearable|vomit\w*|throwing up|being sick|nausea)\b/, /\b(de (la nada|repente|golpe|un momento a otro)|subit\w+|repentin\w+|fuert(e|es|isim\w+)|intens\w+|insoportable|vomit\w+|nauseas?)\b/, /\b(plotzlich\w*|stark\w*|heftig\w*|unertraglich\w*|erbrech\w*|erbroch\w+|ubelkeit|ubergeben)\b/],
  },
  {
    id: "swallowed", urgency: "emergency",
    label: { en: "Swallowed a battery or a magnet", es: "Se tragó una pila o un imán", de: "Batterie oder Magnet verschluckt" }, doNow: POISON,
    any: [/\b(swallow\w*|ate)( \w+){0,5} (batter(y|ies)|magnets?)\b/, /\b(trag(o|ue|aron|ado|arse)|comio)( \w+){0,4} (pilas?|baterias?|iman(es)?)\b/, /\b(pilas?|baterias?|iman(es)?)\b.*\bse (las? |los? )?(trago|comio|tragaron|comieron)\b/, /\b(batter(y|ies)|magnets?)\b.*\b(swallowed|ate) (it|one|two|some|them)\b/, /\b(knopfzelle\w*|batterien?|magnete?n?)( \w+){0,5} (ver|ge)schluckt\b/],
  },
  {
    id: "eye", urgency: "emergency",
    label: { en: "Chemical in the eye", es: "Producto químico en el ojo", de: "Chemikalie im Auge" },
    any: [/\b(got|get|splash\w*|spray\w*|spill\w*|squirted|is)( [\w']+){0,9} eyes?\b/, /\b(salto|cayo|entro|salpico|eche|echo|tiraron|tengo)( \w+){0,6} ojos?\b/, /\b(ins|im|in (die|den)) augen?\b/],
    with: [/\b(bleach|acid|ammonia|lye|(oven|drain|toilet) cleaner|caustic soda|chlorine)\b/, /\b(cloro|lejia|acido|amoniaco|soda caustica|limpiahornos|quitaesmalte|desengrasante|destapacan\w+|cemento)\b/, /\b(bleiche|bleichmittel|chlorreiniger|saure|ammoniak|lauge|(ofen|rohr|abfluss)reiniger)\b/],
    doNow: {
      text: { en: "Hold the eye open under plenty of clean, lukewarm or cool running water, for at least 20 minutes. Keep rinsing while you wait for help, and take the container with you.", es: "Mantén el ojo abierto bajo bastante agua limpia corriente, tibia o fría, al menos 20 minutos. Sigue enjuagando mientras esperas ayuda y lleva el envase.", de: "Halten Sie das Auge offen unter viel sauberes, lauwarmes oder kühles fließendes Wasser, mindestens 20 Minuten lang. Spülen Sie weiter, bis Hilfe da ist, und nehmen Sie den Behälter mit." },
      source: { label: "NHS, Eye injuries", url: "https://www.nhs.uk/conditions/eye-injuries/" },
    },
  },
  {
    id: "sepsis", urgency: "emergency",
    label: { en: "Infection with confusion or strong sleepiness", es: "Infección con confusión o mucho sueño", de: "Infektion mit Verwirrtheit oder starker Schläfrigkeit" },
    any: [/\b(infection|infected|uti|pneumonia|cellulitis)\b/, /\b(infeccion|infectad\w+|neumonia|celulitis|escalofrios)\b/, /\b(infekt\w*|harnwegsinfekt\w*|\w*entzundung|entzundet)\b/],
    with: [/\b(confused|disoriented|delirious)\b(?! (about|by|with|on|over|between)\b)/, /\b(not making sense|talking nonsense|very (drowsy|sleepy)|hard to wake|doesn'?t know (where|what day))\b/, /\b(confundid\w+|desorientad\w+)\b(?! (con|sobre|por|entre|respecto)\b)/, /\b(delira\w*|sin sentido|incoheren\w+|cuesta despertar\w*|muy somnolient\w+|no sabe (que dia|donde)|no (me |nos )?reconoce)\b/, /\b(verwirrt|desorientiert|redet wirr|sehr schlafrig|schwer (zu wecken|weckbar))\b/],
  },
  {
    id: "hypo", urgency: "emergency",
    label: { en: "Diabetes or insulin, and not responding normally: possible very low blood sugar", es: "Diabetes o insulina y no responde normal: posible azúcar muy baja", de: "Diabetes oder Insulin und reagiert nicht normal: möglicherweise starke Unterzuckerung" },
    any: [/\b(insulin\w*|diabet\w*|hypoglyc\w*|hipoglic\w*|unterzucker\w*)\b/],
    with: [/\b((not|isn'?t) (making sense|responding)|making no sense|talking nonsense|slurr\w+|unresponsive|won'?t wake)\b/, /\b(sin sentido|incoheren\w+|no (responde|reacciona|despierta)|habla( \w+){0,2} (raro|enredad\w+))\b/, /\b(redet (wirr|unsinn)|wirres zeug|reagiert nicht|wacht nicht auf)\b/],
    firm: true,
    doNow: {
      text: { en: "If they are awake and can swallow, give them a small glass of fruit juice or a sugary drink now. If they are not awake or cannot swallow safely, give nothing by mouth and lay them on their side.", es: "Si está despierta y puede tragar, dale ahora un vaso chico de jugo de fruta o una bebida con azúcar. Si no está despierta o no puede tragar bien, no le des nada por la boca y ponla de lado.", de: "Ist die Person wach und kann schlucken, geben Sie ihr jetzt ein kleines Glas Fruchtsaft oder ein zuckerhaltiges Getränk. Ist sie nicht wach oder kann nicht sicher schlucken, geben Sie nichts in den Mund und legen Sie sie auf die Seite." },
      source: { label: "NHS, Low blood sugar", url: "https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/" },
    },
  },
  {
    id: "heat", urgency: "emergency",
    label: { en: "Heat, with confusion or hot skin that does not sweat: possible heatstroke", es: "Calor, con confusión o piel caliente que no transpira: posible golpe de calor", de: "Hitze mit Verwirrtheit oder heißer Haut ohne Schweiß: möglicher Hitzschlag" },
    any: [/\b(in the (sun|heat)|heatstroke|sauna)\b/, /\b(al sol|bajo el sol|golpe de calor|insolacion|sauna)\b/, /\b(in der (sonne|hitze)|hitzschlag|sonnenstich|sauna)\b/],
    with: [/\b(confus\w+|nonsense|not making sense|not sweating|stopped sweating|collapsed|passed out)\b/, /\b(confundid\w+|incoheren\w+|sin sentido|no (transpira|suda)|desmay\w+|desorientad\w+)\b/, /\b(verwirrt|redet wirr|schwitzt nicht|ohnmachtig|zusammengebrochen)\b/],
    firm: true,
    doNow: {
      text: { en: "Move them to a cool place, take off extra clothing, and cool the skin with cool water and a fan, or a cool wet sheet, until help arrives.", es: "Llévala a un lugar fresco, quítale la ropa que sobre y enfría la piel con agua fresca y aire, o con una sábana mojada, hasta que llegue la ayuda.", de: "Bringen Sie die Person an einen kühlen Ort, ziehen Sie überflüssige Kleidung aus und kühlen Sie die Haut mit kühlem Wasser und Luft oder einem nassen Laken, bis Hilfe da ist." },
      source: { label: "NHS, Heatstroke", url: "https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/" },
    },
  },
  {
    id: "postpartum", urgency: "emergency",
    label: { en: "Headache or vision changes in the weeks after giving birth", es: "Dolor de cabeza o cambios de visión en las semanas después del parto", de: "Kopfschmerz oder Sehstörungen in den Wochen nach der Geburt" },
    any: [/(?<!\byears?\b.*)\b(gave birth|giving birth|had my baby|postpartum|c-section)\b(?!.*\byears?\b)/, /(?<!\banos?\b.*)\b(di a luz|tuve a mi (bebe|guagua|hij\w+)|nacio mi (bebe|guagua|hij\w+)|cesarea|postparto|puerperio|despues del parto)\b(?!.*\banos?\b)/, /(?<!\bjahr\w*\b.*)\b(entbunden|entbindung|nach der geburt|wochenbett|kaiserschnitt)\b(?!.*\bjahr\w*\b)/],
    with: [/\b((severe|bad|terrible|strong) headache|blurr\w+ vision|flashing lights|seeing (spots|stars|lights))\b/, /\b((dolor|duele)( \w+){0,2} (cabeza)( \w+){0,3} (mucho|fuerte|intenso)|duele (mucho|harto)( \w+){0,2} cabeza|dolor (fuerte|intenso) de cabeza|veo( \w+){0,2} (luc\w+|borroso|destellos|estrellitas|manchas)|vision borrosa)\b/, /\b(starke\w* kopfschmerz\w*|sehe( \w+){0,2} (verschwommen|blitze|sterne)|augenflimmern|sehstorung\w*)\b/],
  },
  {
    id: "clot", urgency: "today",
    label: { en: "One leg swollen and painful", es: "Una pierna hinchada y con dolor", de: "Ein geschwollenes, schmerzendes Bein" },
    any: [/\b(leg|calf)( \w+){0,4} (swollen|swelling)\b/, /\b(swollen|swelling)( \w+){0,3} (leg|calf)\b/, /\b(pierna|pantorrilla)( \w+){0,4} hinchad\w+\b/, /\bhinchazon( \w+){0,3} (pierna|pantorrilla)\b/, /\b(bein|wade)( \w+){0,3} (geschwollen|dick)\b/],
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
