import type { Localized } from "../i18n";

/** Patient guides. Plain language, one idea per sentence, and a public source for each. */
export interface Guide {
  id: string;
  /** Names of the test. A guide is offered only when one of them appears, never for a body part alone */
  names: string;
  title: Localized;
  /** Extra search words, all languages together */
  words: string;
  what: Localized;
  prepare: Localized<string[]>;
  tell: Localized<string[]>;
  ask: Localized<string[]>;
  source: { label: string; url: string };
}

const nhs = (label: string, path: string) => ({ label: `NHS, ${label}`, url: `https://www.nhs.uk/${path}` });

export const GUIDES: Guide[] = [
  {
    id: "mri", names: "mri mrt scan scanner resonancia resonador kernspin", words: "mri mrt scan scanner resonancia magnetica resonador magnet kernspin tubo tube ruido noise",
    title: { en: "Having an MRI scan", es: "Hacerse una resonancia magnética", de: "Eine MRT-Untersuchung" },
    what: {
      en: "An MRI scan uses a strong magnet and radio waves to make pictures. It does not use X-rays. You lie on a bed that slides into a short tube, open at both ends. It does not hurt. It is loud, so you get ear protection. Most scans take between 15 minutes and one hour, and some take longer. You need to stay very still, because movement blurs the pictures.",
      es: "La resonancia usa un imán potente y ondas de radio para tomar imágenes. No usa rayos X. Te recuestas en una camilla que entra a un tubo corto, abierto por ambos lados. No duele. Hace mucho ruido, por eso te dan protección para los oídos. La mayoría dura entre 15 minutos y una hora, y algunas duran más. Debes quedarte muy quieto, porque el movimiento deja borrosas las imágenes.",
      de: "Das MRT macht Bilder mit einem starken Magneten und Radiowellen. Es nutzt keine Röntgenstrahlen. Sie liegen auf einer Liege, die in eine kurze, an beiden Enden offene Röhre fährt. Es tut nicht weh. Es ist laut, deshalb bekommen Sie einen Gehörschutz. Meist dauert es 15 Minuten bis eine Stunde, manchmal länger. Sie sollten ganz still liegen, denn Bewegung macht die Bilder unscharf.",
    },
    prepare: {
      en: ["Eat, drink and take your medicines as usual, unless your letter says otherwise.", "Leave jewellery, watch, hearing aids and anything metal outside.", "Wear clothes without zips or metal, or change into a gown."],
      es: ["Come, bebe y toma tus remedios como siempre, salvo que tu citación diga otra cosa.", "Deja afuera joyas, reloj, audífonos y todo lo que tenga metal.", "Usa ropa sin cierres ni metal, o ponte la bata que te den."],
      de: ["Essen, trinken und nehmen Sie Ihre Medikamente wie gewohnt, außer in Ihrer Einladung steht etwas anderes.", "Legen Sie Schmuck, Uhr, Hörgeräte und alles aus Metall ab.", "Tragen Sie Kleidung ohne Reißverschluss und Metall, oder ziehen Sie ein Hemd der Klinik an."],
    },
    tell: {
      en: ["Any implant, pacemaker, clip or metal fragment, also in the eyes", "Pregnancy, or if you could be pregnant", "Kidney problems or past allergic reactions", "Fear of closed spaces"],
      es: ["Cualquier implante, marcapasos, clip o fragmento de metal, también en los ojos", "Embarazo, o si podrías estar embarazada", "Problemas a los riñones o alergias anteriores", "Miedo a los espacios cerrados"],
      de: ["Jedes Implantat, Herzschrittmacher, Clip oder Metallsplitter, auch im Auge", "Schwangerschaft, auch wenn sie nur möglich ist", "Nierenprobleme oder frühere allergische Reaktionen", "Angst vor engen Räumen"],
    },
    ask: {
      en: ["What do you hope to see with this scan?", "Will I need a contrast injection?", "When and how will I get the result?"],
      es: ["¿Qué esperan ver con este examen?", "¿Me van a inyectar contraste?", "¿Cuándo y cómo me entregan el resultado?"],
      de: ["Was soll die Untersuchung zeigen?", "Brauche ich ein Kontrastmittel?", "Wann und wie bekomme ich das Ergebnis?"],
    },
    source: nhs("MRI scan", "tests-and-treatments/mri-scan/"),
  },
  {
    id: "mri-metal", names: "mri mrt resonancia resonador kernspin implant pacemaker marcapasos implante protesis herzschrittmacher implantat metal metall tatuaje tattoo diu iud", words: "implant pacemaker metal clip marcapasos implante protesis tornillo placa tatuaje diu tattoo iud screw plate herzschrittmacher implantat metall schraube platte spirale safe seguro sicher",
    title: { en: "MRI with an implant or metal in the body", es: "Resonancia con un implante o metal en el cuerpo", de: "MRT mit Implantat oder Metall im Körper" },
    what: {
      en: "The scanner is a strong magnet that is always on. It can pull or heat some metals, and it can upset electronic devices. Many modern implants are safe in MRI, some only under certain conditions, and some are not safe. You cannot tell by looking. The team decides with the exact model of your implant.",
      es: "El equipo es un imán potente que está siempre encendido. Puede atraer o calentar algunos metales y alterar aparatos electrónicos. Muchos implantes modernos son seguros en resonancia, otros solo con ciertas condiciones, y otros no lo son. No se puede saber a simple vista. El equipo decide con el modelo exacto de tu implante.",
      de: "Das Gerät ist ein starker Magnet, der immer eingeschaltet ist. Er kann manche Metalle anziehen oder erwärmen und elektronische Geräte stören. Viele moderne Implantate sind im MRT sicher, manche nur unter Bedingungen, andere nicht. Von außen sieht man das nicht. Das Team entscheidet anhand des genauen Modells.",
    },
    prepare: {
      en: ["Bring the card or the surgery report of your implant.", "Tell the team when they book you, not only on the day.", "Do not enter the room until they have cleared you."],
      es: ["Lleva la tarjeta o el informe de la operación de tu implante.", "Avisa al pedir la hora, no solo el día del examen.", "No entres a la sala hasta que te autoricen."],
      de: ["Bringen Sie den Implantatpass oder den Operationsbericht mit.", "Sagen Sie es schon bei der Terminvergabe, nicht erst am Tag selbst.", "Betreten Sie den Raum erst, wenn das Team es erlaubt."],
    },
    tell: {
      en: ["Pacemaker, defibrillator or heart valve", "Ear implant, brain clip or nerve stimulator", "Insulin pump or glucose sensor", "Work with metal, or any metal splinter in the eye"],
      es: ["Marcapasos, desfibrilador o válvula cardíaca", "Implante de oído, clip cerebral o neuroestimulador", "Bomba de insulina o sensor de glucosa", "Trabajo con metal, o una esquirla en el ojo alguna vez"],
      de: ["Herzschrittmacher, Defibrillator oder Herzklappe", "Ohrimplantat, Clip im Gehirn oder Nervenstimulator", "Insulinpumpe oder Glukosesensor", "Arbeit mit Metall oder je ein Metallsplitter im Auge"],
    },
    ask: {
      en: ["Is my exact implant model cleared for this scanner?", "Is there another test if it is not?", "Does my device need checking before or after?"],
      es: ["¿El modelo exacto de mi implante es apto para este equipo?", "Si no lo es, ¿hay otro examen?", "¿Hay que revisar mi aparato antes o después?"],
      de: ["Ist mein genaues Modell für dieses Gerät freigegeben?", "Gibt es sonst eine andere Untersuchung?", "Muss mein Gerät vorher oder nachher geprüft werden?"],
    },
    source: nhs("Who can have an MRI scan", "tests-and-treatments/mri-scan/who-can-have-it/"),
  },
  {
    id: "contrast", names: "contrast gadolinium contraste gadolinio kontrastmittel", words: "contrast gadolinium dye injection contraste gadolinio inyeccion kontrastmittel gadolinium spritze kidney rinon niere",
    title: { en: "The contrast injection in an MRI", es: "La inyección de contraste en la resonancia", de: "Das Kontrastmittel beim MRT" },
    what: {
      en: "Contrast is a liquid that makes some tissues and blood vessels easier to see. In MRI it usually contains gadolinium. It goes into a vein in your arm. Not everyone needs it. Side effects are usually mild and short, such as a cold feeling or slight nausea. Serious allergic reactions are rare, and the team is ready to treat them.",
      es: "El contraste es un líquido que ayuda a ver mejor algunos tejidos y vasos. En resonancia suele llevar gadolinio. Se pone en una vena del brazo. No todas las personas lo necesitan. Los efectos suelen ser leves y cortos, como frío en el brazo o algo de náusea. Las reacciones alérgicas graves son raras, y el equipo está preparado para tratarlas.",
      de: "Kontrastmittel ist eine Flüssigkeit, die manche Gewebe und Gefäße besser sichtbar macht. Beim MRT enthält es meist Gadolinium. Es kommt in eine Vene am Arm. Nicht alle brauchen es. Nebenwirkungen sind meist leicht und kurz, etwa ein Kältegefühl oder leichte Übelkeit. Schwere allergische Reaktionen sind selten, und das Team kann sie behandeln.",
    },
    prepare: {
      en: ["Ask if you need a blood test for your kidneys first.", "Do not stop any medicine on your own."],
      es: ["Pregunta si antes necesitas un examen de sangre de los riñones.", "No suspendas ningún remedio por tu cuenta."],
      de: ["Fragen Sie, ob vorher ein Bluttest der Nieren nötig ist.", "Setzen Sie keine Medikamente selbst ab."],
    },
    tell: {
      en: ["Kidney disease or dialysis", "A past reaction to contrast", "Pregnancy or breastfeeding", "Asthma or strong allergies"],
      es: ["Enfermedad de los riñones o diálisis", "Una reacción anterior al contraste", "Embarazo o lactancia", "Asma o alergias fuertes"],
      de: ["Nierenkrankheit oder Dialyse", "Eine frühere Reaktion auf Kontrastmittel", "Schwangerschaft oder Stillzeit", "Asthma oder starke Allergien"],
    },
    ask: {
      en: ["What will the contrast show that the scan alone cannot?", "Which product will you use?", "What should I watch for afterwards?"],
      es: ["¿Qué muestra el contraste que el examen solo no muestra?", "¿Qué producto van a usar?", "¿A qué debo estar atento después?"],
      de: ["Was zeigt das Kontrastmittel, was sonst nicht zu sehen ist?", "Welches Mittel verwenden Sie?", "Worauf soll ich danach achten?"],
    },
    source: nhs("What happens during an MRI scan", "tests-and-treatments/mri-scan/what-happens/"),
  },
  {
    id: "closed-space", names: "mri mrt resonancia resonador kernspin claustrophobia claustrofobia encierro platzangst closed cerrado cerrados tubo tube scanner", words: "claustrophobia anxious anxiety panic fear closed claustrofobia miedo encierro ansiedad nervios panico platzangst angst panik eng child nino kind",
    title: { en: "If closed spaces make you anxious", es: "Si te angustian los espacios cerrados", de: "Wenn enge Räume Ihnen Angst machen" },
    what: {
      en: "Feeling anxious in the scanner is common, and the team sees it every day. You are never locked in. You can talk with the team through a speaker, and you get a button to stop. Light and air come in from both ends.",
      es: "Sentir angustia en el resonador es común, y el equipo lo ve todos los días. Nunca estás encerrado. Puedes hablar con el equipo por un parlante y tienes un botón para detener el examen. Por ambos lados entra luz y aire.",
      de: "Angst im Gerät ist häufig, und das Team kennt das gut. Sie sind nie eingeschlossen. Sie können über einen Lautsprecher sprechen und haben einen Knopf zum Abbrechen. Von beiden Seiten kommen Licht und Luft.",
    },
    prepare: {
      en: ["Say it when you book, so they plan more time.", "Close your eyes before going in and breathe out slowly.", "If they offer a calming medicine, bring someone to take you home."],
      es: ["Dilo al pedir la hora, para que reserven más tiempo.", "Cierra los ojos antes de entrar y bota el aire lentamente.", "Si te ofrecen un calmante, ve con alguien que te lleve a casa."],
      de: ["Sagen Sie es bei der Anmeldung, dann wird mehr Zeit eingeplant.", "Schließen Sie die Augen vor dem Hineinfahren und atmen Sie langsam aus.", "Wenn Sie ein Beruhigungsmittel bekommen, lassen Sie sich nach Hause bringen."],
    },
    tell: {
      en: ["If you have had to stop a scan before", "If lying flat or staying still is hard for you", "If you take medicine for anxiety"],
      es: ["Si alguna vez tuviste que detener un examen", "Si te cuesta estar de espalda o quieto", "Si tomas remedios para la ansiedad"],
      de: ["Wenn Sie schon einmal abbrechen mussten", "Wenn flaches oder ruhiges Liegen schwerfällt", "Wenn Sie Medikamente gegen Angst nehmen"],
    },
    ask: {
      en: ["Can I go in feet first?", "Can I see the room before?", "Is there a wider scanner?"],
      es: ["¿Puedo entrar con los pies primero?", "¿Puedo conocer la sala antes?", "¿Hay un equipo más ancho?"],
      de: ["Kann ich mit den Füßen zuerst hinein?", "Kann ich den Raum vorher sehen?", "Gibt es ein breiteres Gerät?"],
    },
    source: nhs("What happens during an MRI scan", "tests-and-treatments/mri-scan/what-happens/"),
  },
  {
    id: "eeg", names: "eeg electroencephalogram electroencefalograma electrodos electrodes elektroden hirnstrome", words: "eeg electroencephalogram electroencefalograma electrodos cabeza cerebro epilepsia epilepsy brain waves hirnstrome elektroden epilepsie sueno sleep",
    title: { en: "Having an EEG", es: "Hacerse un electroencefalograma (EEG)", de: "Ein EEG" },
    what: {
      en: "An EEG records the tiny electrical signals of your brain. Small sensors are placed on your scalp with paste or a cap. They only listen: no electricity goes into you. It does not hurt. You may be asked to open and close your eyes, breathe deeply or look at a flashing light. An EEG does not read thoughts.",
      es: "El EEG registra las señales eléctricas muy pequeñas de tu cerebro. Te ponen sensores en la cabeza con una pasta o un gorro. Solo escuchan: no entra electricidad a tu cuerpo. No duele. Te pueden pedir abrir y cerrar los ojos, respirar profundo o mirar una luz que parpadea. El EEG no lee pensamientos.",
      de: "Ein EEG zeichnet die winzigen elektrischen Signale des Gehirns auf. Kleine Sensoren werden mit Paste oder einer Haube am Kopf befestigt. Sie hören nur zu: Es fließt kein Strom in Sie hinein. Es tut nicht weh. Vielleicht sollen Sie die Augen öffnen und schließen, tief atmen oder in ein Blitzlicht sehen. Ein EEG liest keine Gedanken.",
    },
    prepare: {
      en: ["Come with clean, dry hair, without gel or wax.", "Bring a brush or comb.", "Follow your letter if it asks you to sleep less the night before."],
      es: ["Ve con el pelo limpio y seco, sin gel ni cera.", "Lleva un cepillo o una peineta.", "Sigue tu citación si te piden dormir menos la noche anterior."],
      de: ["Kommen Sie mit sauberem, trockenem Haar ohne Gel oder Wachs.", "Bringen Sie eine Bürste oder einen Kamm mit.", "Halten Sie sich an die Einladung, falls Sie vorher weniger schlafen sollen."],
    },
    tell: {
      en: ["Your medicines, above all those for seizures", "If flashing lights have caused you problems", "When your last episode was"],
      es: ["Tus remedios, sobre todo los de crisis epilépticas", "Si las luces que parpadean te han hecho mal", "Cuándo fue tu último episodio"],
      de: ["Ihre Medikamente, vor allem gegen Anfälle", "Ob Blitzlicht bei Ihnen schon Probleme gemacht hat", "Wann die letzte Episode war"],
    },
    ask: {
      en: ["What can this test show, and what can it miss?", "Do I need a longer or a sleep recording?", "Can I drive afterwards?"],
      es: ["¿Qué puede mostrar este examen y qué se le puede escapar?", "¿Necesito un registro más largo o durmiendo?", "¿Puedo manejar después?"],
      de: ["Was kann der Test zeigen, und was übersieht er?", "Brauche ich eine längere Aufnahme oder eine im Schlaf?", "Darf ich danach Auto fahren?"],
    },
    source: nhs("Electroencephalogram", "tests-and-treatments/electroencephalogram/"),
  },
  {
    id: "echo", names: "echocardiogram echo ecocardiograma eco ecografia ultrasound ultrasonido echokardiographie herzecho herzultraschall ultraschall eyeccion ejection", words: "echocardiogram echo heart ultrasound ecocardiograma eco corazon ecografia ultrasonido echokardiographie herzecho herzultraschall herz ejection fraction fraccion eyeccion",
    title: { en: "Having a heart ultrasound (echocardiogram)", es: "Hacerse una ecografía del corazón (ecocardiograma)", de: "Ein Herzultraschall (Echokardiografie)" },
    what: {
      en: "An echocardiogram makes a moving picture of your heart with sound waves you cannot hear. Someone slides a small probe with cool gel over your chest. It does not use radiation. You may feel light pressure. It shows how the heart fills and pumps, and how the valves open.",
      es: "El ecocardiograma hace una película de tu corazón con ondas de sonido que no se oyen. Alguien pasa por tu pecho un aparato pequeño con un gel frío. No usa radiación. Puedes sentir una presión leve. Muestra cómo el corazón se llena y bombea, y cómo se abren las válvulas.",
      de: "Ein Herzultraschall zeigt Ihr schlagendes Herz mit Schallwellen, die man nicht hört. Eine kleine Sonde wird mit kühlem Gel über die Brust geführt. Es gibt keine Strahlung. Sie spüren vielleicht leichten Druck. Man sieht, wie das Herz sich füllt und pumpt und wie die Klappen öffnen.",
    },
    prepare: {
      en: ["A standard echo usually needs no preparation.", "A stress echo or one through the mouth does: follow your letter.", "Wear a top that is easy to take off."],
      es: ["Un eco común no suele necesitar preparación.", "Uno de esfuerzo o por la boca sí: sigue tu citación.", "Usa ropa fácil de sacar en la parte de arriba."],
      de: ["Ein normales Echo braucht meist keine Vorbereitung.", "Ein Stress-Echo oder ein Schluck-Echo schon: Beachten Sie die Einladung.", "Tragen Sie ein Oberteil, das sich leicht ausziehen lässt."],
    },
    tell: {
      en: ["Breathlessness, above all when lying down", "Swollen legs, fainting or fast heartbeats", "Your heart medicines"],
      es: ["Falta de aire, sobre todo al estar de espalda", "Piernas hinchadas, desmayos o palpitaciones", "Tus remedios para el corazón"],
      de: ["Luftnot, vor allem im Liegen", "Geschwollene Beine, Ohnmacht oder Herzrasen", "Ihre Herzmedikamente"],
    },
    ask: {
      en: ["What is my ejection fraction, and what does it mean for me?", "Is anything different from my last test?", "What is the next step?"],
      es: ["¿Cuál es mi fracción de eyección y qué significa para mí?", "¿Algo cambió desde mi último examen?", "¿Cuál es el próximo paso?"],
      de: ["Wie hoch ist meine Auswurffraktion, und was bedeutet das für mich?", "Hat sich seit der letzten Untersuchung etwas geändert?", "Was ist der nächste Schritt?"],
    },
    source: nhs("Echocardiogram", "tests-and-treatments/echocardiogram/"),
  },
  {
    id: "spirometry", names: "spirometry espirometria spirometrie lungenfunktion soplar funcion function", words: "spirometry lung function breathing test espirometria pulmon funcion pulmonar soplar asma epoc spirometrie lungenfunktion lunge asthma copd",
    title: { en: "Having a breathing test (spirometry)", es: "Hacerse un examen de respiración (espirometría)", de: "Ein Atemtest (Spirometrie)" },
    what: {
      en: "Spirometry measures how much air you can blow out, and how fast. You breathe in fully and blow hard into a tube, with a clip on your nose. You repeat it several times, sometimes after an inhaler. It does not hurt, but it can leave you tired or a little dizzy for a moment.",
      es: "La espirometría mide cuánto aire puedes botar y qué tan rápido. Tomas todo el aire que puedas y soplas fuerte por un tubo, con una pinza en la nariz. Se repite varias veces, a veces después de un inhalador. No duele, pero puede cansarte o marearte un poco por un momento.",
      de: "Die Spirometrie misst, wie viel Luft Sie ausatmen können und wie schnell. Sie atmen tief ein und pusten kräftig in ein Röhrchen, mit einer Klammer auf der Nase. Das wird mehrmals wiederholt, manchmal nach einem Spray. Es tut nicht weh, kann aber kurz müde oder etwas schwindlig machen.",
    },
    prepare: {
      en: ["Do not smoke for 24 hours before.", "Avoid alcohol, hard exercise and a big meal in the hours before.", "Ask if you should pause any inhaler. Do not stop it on your own."],
      es: ["No fumes durante las 24 horas anteriores.", "Evita alcohol, ejercicio intenso y comidas grandes en las horas previas.", "Pregunta si debes pausar algún inhalador. No lo suspendas por tu cuenta."],
      de: ["Rauchen Sie 24 Stunden vorher nicht.", "Vermeiden Sie in den Stunden davor Alkohol, starke Anstrengung und große Mahlzeiten.", "Fragen Sie, ob Sie ein Spray pausieren sollen. Setzen Sie es nicht selbst ab."],
    },
    tell: {
      en: ["A recent heart attack, stroke or operation", "A recent eye operation", "A cough with blood, or chest pain"],
      es: ["Un infarto, ataque cerebral u operación reciente", "Una operación reciente a los ojos", "Tos con sangre o dolor en el pecho"],
      de: ["Einen Herzinfarkt, Schlaganfall oder eine Operation in letzter Zeit", "Eine Augenoperation in letzter Zeit", "Husten mit Blut oder Brustschmerzen"],
    },
    ask: {
      en: ["How do my numbers compare with the expected ones?", "Did the inhaler change them?", "When should I repeat the test?"],
      es: ["¿Cómo están mis números frente a lo esperado?", "¿Cambiaron con el inhalador?", "¿Cuándo debo repetir el examen?"],
      de: ["Wie sind meine Werte im Vergleich zu den erwarteten?", "Hat das Spray etwas geändert?", "Wann soll der Test wiederholt werden?"],
    },
    source: nhs("Spirometry", "tests-and-treatments/spirometry/"),
  },
  {
    id: "report", names: "report results result informe resultado resultados befund ergebnis ergebnisse bericht hallazgo finding findings incidental", words: "report result findings radiology informe resultado hallazgo conclusion entender befund ergebnis bericht verstehen abnormal anormal incidental",
    title: { en: "Reading your test report", es: "Leer el informe de tu examen", de: "Ihren Befund lesen" },
    what: {
      en: "A report is written for the clinician who asked for the test. It lists everything seen, including things that are common and harmless. A word that sounds serious may not be. “Unremarkable” is good news: it means nothing unusual was seen. The conclusion or impression at the end sums it up. Only someone who knows your history can say what it means for you.",
      es: "El informe está escrito para el médico que pidió el examen. Nombra todo lo que se ve, incluso cosas comunes que no hacen daño. Una palabra que suena grave puede no serlo. “Sin hallazgos significativos” es buena noticia: no se vio nada fuera de lo común. La conclusión del final lo resume. Solo quien conoce tu historia puede decir qué significa para ti.",
      de: "Ein Befund ist für die Person geschrieben, die die Untersuchung angefordert hat. Er nennt alles, was zu sehen ist, auch Häufiges und Harmloses. Ein Wort, das ernst klingt, muss es nicht sein. „Unauffällig“ ist eine gute Nachricht: Es war nichts Ungewöhnliches zu sehen. Die Beurteilung am Ende fasst alles zusammen. Was es für Sie bedeutet, kann nur jemand sagen, der Ihre Geschichte kennt.",
    },
    prepare: {
      en: ["Read the conclusion first.", "Underline the words you do not know.", "Bring earlier tests to compare."],
      es: ["Lee primero la conclusión.", "Subraya las palabras que no conoces.", "Lleva exámenes anteriores para comparar."],
      de: ["Lesen Sie zuerst die Beurteilung.", "Unterstreichen Sie Wörter, die Sie nicht kennen.", "Bringen Sie frühere Untersuchungen zum Vergleich mit."],
    },
    tell: {
      en: ["If your symptoms got worse since the test", "If nobody has called you about the result"],
      es: ["Si tus síntomas empeoraron desde el examen", "Si nadie te ha contactado por el resultado"],
      de: ["Wenn Ihre Beschwerden seit der Untersuchung schlimmer sind", "Wenn sich niemand wegen des Ergebnisses gemeldet hat"],
    },
    ask: {
      en: ["Does this explain my symptoms?", "Is anything here urgent?", "What do we do next, and when?"],
      es: ["¿Esto explica mis síntomas?", "¿Hay algo urgente aquí?", "¿Qué hacemos ahora y cuándo?"],
      de: ["Erklärt das meine Beschwerden?", "Ist etwas davon dringend?", "Was tun wir als Nächstes, und wann?"],
    },
    source: nhs("Tests and treatments", "tests-and-treatments/"),
  },
];

/** Presets for the plain-language picture tool. */
export type DemoId = "stay_still" | "faster_scan" | "blink" | "smaller_magnet";
export const DEMOS: Record<DemoId, { discipline: "mri" | "neuro"; base: Record<string, unknown>; change: Record<string, unknown>; metric: "ssim" | "snr"; method: "zf" | "cs"; title: Localized; before: Localized; after: Localized; text: Localized; words: string }> = {
  stay_still: {
    discipline: "mri", metric: "ssim", method: "cs", base: { r: 1, trajectory: "cartesian" }, change: { motion: "rigid", motionAmp: 5 }, words: "move moving still movement mover moverme quieto movimiento bewegen bewegung still borrosa blurry unscharf",
    title: { en: "Why you need to stay still", es: "Por qué debes quedarte quieto", de: "Warum Sie still liegen sollen" },
    before: { en: "Staying still", es: "Sin moverse", de: "Ruhig liegen" }, after: { en: "Moving the head", es: "Moviendo la cabeza", de: "Kopf bewegt" },
    text: { en: "The scanner builds the picture little by little. If the head moves 5 millimetres in the middle, the pieces no longer fit and doubles appear.", es: "El equipo arma la imagen de a poco. Si la cabeza se mueve 5 milímetros a mitad del examen, las piezas ya no calzan y aparecen dobles.", de: "Das Gerät setzt das Bild nach und nach zusammen. Bewegt sich der Kopf dabei um 5 Millimeter, passen die Teile nicht mehr und es entstehen Doppelbilder." },
  },
  faster_scan: {
    discipline: "mri", metric: "ssim", method: "zf", base: { r: 1 }, change: { r: 5, trajectory: "cartesian" }, words: "fast faster long time minutes rapido demora tiempo largo minutos schnell dauer lange zeit",
    title: { en: "Why a scan takes time", es: "Por qué el examen toma tiempo", de: "Warum die Untersuchung dauert" },
    before: { en: "Full scan", es: "Examen completo", de: "Volle Messung" }, after: { en: "Five times faster", es: "Cinco veces más rápido", de: "Fünfmal schneller" },
    text: { en: "Going faster means measuring less. Without extra computing, the missing part shows up as folds over the picture. New methods recover much of it.", es: "Ir más rápido significa medir menos. Sin cálculo adicional, lo que falta aparece como pliegues sobre la imagen. Los métodos nuevos recuperan buena parte.", de: "Schneller heißt, weniger zu messen. Ohne zusätzliche Berechnung erscheint das Fehlende als Überlagerung im Bild. Neue Verfahren holen viel davon zurück." },
  },
  blink: {
    discipline: "neuro", metric: "snr", method: "cs", base: { eog: 0, ica: false }, change: { eog: 160 }, words: "blink eyes parpadear ojos parpadeo blinzeln augen eeg",
    title: { en: "What blinking does to an EEG", es: "Qué le hace el parpadeo a un EEG", de: "Was Blinzeln im EEG bewirkt" },
    before: { en: "Eyes at rest", es: "Ojos en reposo", de: "Augen ruhig" }, after: { en: "Blinking", es: "Parpadeando", de: "Mit Blinzeln" },
    text: { en: "Each blink makes a wave several times larger than the brain’s own signal. That is why they ask you to relax your eyes.", es: "Cada parpadeo crea una onda varias veces más grande que la señal del cerebro. Por eso te piden relajar los ojos.", de: "Jedes Blinzeln erzeugt eine Welle, die um ein Vielfaches größer ist als das Signal des Gehirns. Deshalb sollen Sie die Augen entspannen." },
  },
  smaller_magnet: {
    discipline: "mri", metric: "ssim", method: "cs", base: { r: 2 }, change: { b0: 0.055, slice: 8 }, words: "low field portable small magnet iman pequeno portatil bajo campo kleiner magnet tragbar niederfeld",
    title: { en: "What a small, portable magnet sees", es: "Qué ve un imán pequeño y portátil", de: "Was ein kleiner, tragbarer Magnet sieht" },
    before: { en: "Hospital scanner", es: "Resonador de hospital", de: "Klinikgerät" }, after: { en: "Portable magnet", es: "Imán portátil", de: "Tragbarer Magnet" },
    text: { en: "A weaker magnet gives a weaker signal, so the picture is grainier. In exchange it is cheaper and can go to the patient’s bed.", es: "Un imán más débil entrega menos señal, así que la imagen sale con más grano. A cambio cuesta menos y puede ir hasta la cama del paciente.", de: "Ein schwächerer Magnet liefert weniger Signal, das Bild ist körniger. Dafür ist er günstiger und kommt bis ans Krankenbett." },
  },
};
