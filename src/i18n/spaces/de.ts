import type { SpacesDictionary } from "./en";

export const spacesDe: SpacesDictionary = {
  nav: { home: "Start", guides: "Ratgeber", visit: "Mein Termin", account: "Konto", switch: "Bereich wechseln", practise: "Üben" },
  backTo: (p) => `Zurück zu ${p}`, undo: "Rückgängig", back: "Zurück", continue: "Weiter", close: "Schließen", notNow: "Nicht jetzt", simulated: "Simuliert",
  welcome: {
    title: "Medizin auf Ihrem Niveau, mit Simulationen zum Bewegen",
    body: "Ein Bereich für Patienten, einer für Studierende, einer für Fachpersonal und einer für die Forschung. Sie wählen Ihren vor dem Start.",
    create: "Konto erstellen", signIn: "Ich habe ein Konto", guest: "Ohne Konto testen",
    urgent: "Ist es ein Notfall?", call: (n) => `Rufen Sie ${n} an`, hero: "Simuliertes Gehirnbild, das Welle für Welle aus dem k-Raum entsteht",
  },
  account: {
    backTitle: "Willkommen zurück", backBody: "Wählen Sie Ihre bisherige Anmeldung. Ihre Bereiche und Daten auf diesem Gerät kommen zurück.", missing: (p) => `Auf diesem Gerät gibt es kein Konto für „${p}“.`, title: "Konto erstellen", body: "Ihr Konto merkt sich Ihren Bereich und Ihren Tarif.",
    google: "Weiter mit Google", apple: "Weiter mit Apple", email: "Weiter mit E-Mail", name: "Wie dürfen wir Sie nennen?", namePlaceholder: "Freiwillig",
    notice: "Prototyp: Die Anmeldung ist simuliert. Sie fragt kein Passwort ab und sendet nichts.", guest: "Ohne Konto testen",
  },
  space: {
    title: "Wie möchten Sie PhasorA nutzen?", body: "Jeder Bereich hat eigene Werkzeuge, eigene Sprache und eigene Sicherheitsregeln. Sie können später wechseln.", can: "In diesem Bereich", choose: "Diesen Bereich wählen", free: "Testen",
    attest: "Ich arbeite oder lerne im Gesundheitswesen und gebe keine Daten ein, die Patienten identifizieren.",
    items: {
      patient: { name: "Patient", line: "Für Sie oder jemanden, den Sie betreuen", picture: "Dieselbe Aufnahme, ruhig und mit Bewegung", can: ["Ein MRT üben", "Ratgeber in einfacher Sprache lesen", "Ein Blatt für den Termin vorbereiten"] },
      student: { name: "Studium", line: "Medizin und Technik", picture: "Was ging bei diesem Bild schief?", can: ["Den Fehler in einem Bild finden", "Mit 12 interaktiven Lektionen lernen", "Das Labor nutzen und Code exportieren"] },
      clinician: { name: "Klinik", line: "Fachpersonal im Gesundheitswesen", picture: "Ein Atemzug einer geschädigten Lunge", can: ["Einen Fall ordnen und Differenzialdiagnosen aufstellen", "Befunde und Aufnahmen prüfen", "Beatmung an einer simulierten Lunge einstellen"] },
      researcher: { name: "Forschung", line: "Promotion und Forschungsgruppen", picture: "Ein Parameterlauf, hier berechnet", can: ["Eine Vorhersage aufstellen und prüfen", "Ein Laborbuch führen", "Modelle mit PhasorA-Bench messen"] },
    },
  },
  plan: {
    title: { patient: "Kostenlos starten", student: "Ein Tarif fürs Studium", clinician: "Ein Tarif für die Klinik", researcher: "Ein Tarif für die Forschung" },
    body: "14 Tage ohne Karte testen. Notfallhinweise und Ratgeber für Patienten sind immer kostenlos.",
    monthly: "Monatlich", yearly: "Jährlich", yearlyHint: "2 Monate gratis", month: "im Monat", year: "im Jahr", billed: (v) => `${v} einmal im Jahr`, free: "Kostenlos", trial: "14 Tage gratis testen", trialNote: (d) => `${d} Tage gratis, ohne Karte. Danach entscheiden Sie.`, pay: "Jetzt abonnieren", stayFree: "Kostenlos weiter", look: "Nur umsehen", save: (n) => `${n} % günstiger`,
    seats: (n) => `${n} Personen`, all: "Alle Tarife zeigen", fewer: "Weniger Tarife zeigen", best: "Für Sie", taxes: "Vorläufige Preise in chilenischen Pesos, inklusive Steuer. Änderungen vor dem Start möglich.", current: "Ihr Tarif",
    plans: {
      free: { name: "Patient", who: "Verstehen und vorbereiten", features: ["Ratgeber in einfacher Sprache", "MRT-Übung", "Befunde öffnen und ordnen", "Blatt für den Termin", "Notfallhinweis"] },
      patient_plus: { name: "Patient Plus", who: "Für den Verlauf über die Zeit", features: ["Alles aus Patient", "Gespräche und Uhrdaten auf dem Gerät behalten", "Ein Blatt pro Familienmitglied", "Blätter herunterladen"] },
      student: { name: "Studium", who: "Lernen durch Ausprobieren", features: ["Fehlersuche an Bildern", "12 Lektionen mit Fragen", "Vollständiges Labor", "Code zum Exportieren"] },
      clinician: { name: "Klinik", who: "Ein Assistent für Ihre Arbeit", features: ["Differenzialdiagnose, Notizen, Überweisungen", "Unterstützte Befundung", "12 Rechner mit Quelle", "Simulierte Fälle und Evidenz"] },
      researcher: { name: "Forschung", who: "Hypothesen prüfen", features: ["Experimentiertisch und Laborbuch", "Parameterläufe", "Reproduzierbarer Code", "PhasorA-Bench"] },
      academic: { name: "Akademisch", who: "Studium und Forschung zusammen", features: ["Alles aus Studium", "Alles aus Forschung"] },
      lab: { name: "Labor", who: "Für eine Forschungsgruppe", features: ["Forschung für 5 Personen", "Eine Rechnung"] },
    },
  },
  pay: {
    title: "Abo bestätigen", body: "Prüfen Sie den Tarif, bevor Sie zahlen.", method: "Zahlungsart", mercado: "Mercado Pago", appstore: "App Store", play: "Google Play",
    code: "Gründercode", codeHint: "Für die Demo: FUNDADOR", codeOk: (m) => `${m} Monate gratis`, codeBad: "Diesen Code gibt es nicht", apply: "Anwenden", today: "Heute", then: "Danach",
    confirm: "Zahlung simulieren", notice: "Prototyp: Es wird nichts abgebucht und keine Karte abgefragt.", renews: "Verlängert sich automatisch. Jederzeit kündbar.",
  },
  ready: { title: (n) => (n ? `Alles bereit, ${n}` : "Alles bereit"), trial: (d) => `Ihr Test läuft bis zum ${d}. Es wird nichts abgebucht.`, paid: "Ihr Abo ist in diesem Prototyp aktiv. Es wurde nichts abgebucht.", founder: (d) => `Ihr Gründerzugang läuft bis zum ${d}.`, enter: (s) => `${s} öffnen`,
    first: { patient: "Üben Sie zuerst Ihre Untersuchung.", student: "Suchen Sie zuerst den Fehler in einem Bild.", clinician: "Schreiben Sie zuerst einen Fall, ohne Namen.", researcher: "Prüfen Sie zuerst eine Vorhersage." } },
  gate: { account: "Erstellen Sie ein Konto, um weiterzumachen", accountBody: "Die Aktivität auf der Startseite ist für alle offen. Der Rest dieses Bereichs braucht ein Konto.", plan: (s) => `Das gehört zum Bereich ${s}`, planBody: "14 Tage ohne Karte testen.", see: "Tarife ansehen", create: "Konto erstellen" },
  me: { stop: "Tarif kündigen", stopAsk: "Sie wechseln jetzt zum kostenlosen Tarif. Ihre Daten bleiben auf diesem Gerät.", stopYes: "Ja, kündigen", keepPlan: "Tarif behalten", stopped: "Tarif gekündigt. Sie nutzen den kostenlosen Tarif.", signOutNote: "Nach dem Abmelden bleiben sie hier, bis Sie zurückkommen.", title: "Ihr Konto", guest: "Ohne Konto", via: { google: "Google-Konto, simuliert", apple: "Apple-Konto, simuliert", email: "E-Mail-Konto, simuliert", guest: "Nichts wird unter Ihrem Namen gespeichert" }, plan: "Tarif", trialUntil: (d) => `Kostenlos bis zum ${d}`, renewal: "Aktiv, ohne echte Abbuchung", change: "Tarif wechseln", spaces: "Bereiche", enter: "Öffnen", unlock: "Freischalten", language: "Sprache", country: "Land für Notrufnummern", data: "Ihre Daten", dataBody: "Alles bleibt auf diesem Gerät. Gelöschtes lässt sich nicht wiederherstellen.", erase: "Meine Daten löschen", eraseAsk: "Konto, Gespräche, Blätter und Fortschritt von diesem Gerät löschen?", eraseYes: "Ja, alles löschen", signOut: "Abmelden", cancel: "Abbrechen" },
  ask: { label: "Im Chat fragen", send: "Fragen" },
  patient: {
    hello: (n) => (n ? `Hallo, ${n}` : "Hallo"), intro: "Was möchten Sie heute vorbereiten?",
    rehearse: "Üben Sie Ihr MRT", rehearseBody: "Im Gerät müssen Sie ganz still liegen. Halten Sie den Kreis 15 Sekunden gedrückt, ohne sich zu bewegen, und sehen Sie, wie Ihr Bild würde.",
    pad: "Gedrückt halten", padHold: "Nicht bewegen", padIn: "Einatmen", padOut: "Langsam ausatmen", padAgain: "Wiederholen", left: (s) => `${s} s`, sound: "Geräusch anhören", soundOff: "Geräusch stoppen", soundNote: "Eine Nachahmung. Das echte Gerät ist viel lauter, deshalb bekommen Sie einen Gehörschutz.",
    moved: "Mit Bewegung", still: "Ohne Bewegung", result: (mm) => `Sie haben sich etwa ${mm} mm bewegt`, sharp: "Das Bild ist scharf. Genau das braucht das Team.", some: "Erste Doppelbilder sind zu sehen. Vielleicht reicht es noch.", blurred: "Es entstehen Doppelbilder, und das Team müsste die Aufnahme vielleicht wiederholen.", slider: "Oder bewegen Sie den Kopf selbst", image: "Simuliertes Bild eines Gehirns",
    visit: "Termin vorbereiten", visitBody: "Notieren Sie, was los ist und was Sie fragen möchten. Sie nehmen ein Blatt mit.", visitOpen: "Mein Blatt ausfüllen",
    urgent: "Ist es ein Notfall?", urgentBody: "Warten Sie hier nicht auf eine Antwort.", guides: "Ratgeber", allGuides: "Alle Ratgeber", ask: "Schreiben Sie Ihre Frage in eigenen Worten", askAbout: "Dazu fragen",
  },
  guides: { title: "Ratgeber", body: "Kurze Erklärungen, jede mit Quelle.", search: "Untersuchung oder Wort suchen", none: "Kein Ratgeber erwähnt das. Sie können im Chat fragen.", askChat: "Im Chat fragen" },
  visit: { removed: (n) => `Blatt von ${n} gelöscht`, title: "Mein Termin", body: "Ein Blatt für Ihren Arzttermin.", me: "Ich", add: "Person hinzufügen", name: "Name oder Beziehung", save: "Hinzufügen", remove: "Entfernen", memory: "Dieses Blatt geht beim Schließen der App verloren.", kept: "Nur auf diesem Gerät gespeichert.", unlock: "Behalten und Familie hinzufügen" },
  student: {
    hello: (n) => (n ? `Sie sind dran, ${n}` : "Sie sind dran"), challenge: "Was ging bei dieser Aufnahme schief?", body: "Sehen Sie das Bild an und wählen Sie. Danach repariert es der Simulator.", question: "Der Fehler ist", right: "Richtig", wrong: (f) => `Es war: ${f}`, asked: "Wie aufgenommen", repaired: "Repariert", next: "Nächstes Bild", lab: "Im Labor öffnen",
    score: (a, n) => `${a} von ${n} richtig`, streak: (n) => `${n} in Folge`, path: "Ihre Lektionen", pathBody: "Jede hat etwas zum Bewegen und am Ende eine Frage.", continue: "Weiter", done: "Abgeschlossen", ask: "Fragen Sie nach einem Begriff oder einer Simulation", loading: "Bild wird geladen…",
    why: {
      aliasing: "Es wurden zu wenige Daten gemessen. Das Fehlende legt sich als Faltung oder Streifen über das Bild.", motion: "Der Patient hat sich bewegt. Zu verschiedenen Zeiten gemessene Teile passen nicht mehr, es entstehen Doppelbilder.", noise: "Zu wenige Mittelungen. Zufälliges Korn verdeckt Details.", flip: "Der Flipwinkel war falsch, deshalb stimmen Signal und Kontrast der Gewebe nicht.", te: "Die Echozeit war falsch, deshalb gehen Kontrast oder Signal verloren.",
      lambda_high: "Zu starke Regularisierung. Das Bild wirkt glatt wie gemalt, feine Details verschwinden.", lambda_low: "Zu schwache Regularisierung. Rauschen und Unterabtastung bleiben sichtbar.", matrix: "Die Matrix war zu grob. Jedes Pixel deckt zu viel Gewebe ab, Kanten wirken blockig oder unscharf.", none: "Es war alles in Ordnung. Eine gute Aufnahme zu erkennen zählt auch.",
    },
  },
  clinician: {
    hello: (n) => (n ? `Falltisch, ${n}` : "Falltisch"), body: "Ändern Sie eine Einstellung und vergleichen Sie mit dem Ausgangspunkt. Simulierte Physiologie, kein Patient.",
    cases: { lung: { tab: "Beatmung", question: "Geschädigte Lunge: Wie stark dehnt jeder Atemzug den noch offenen Teil?" }, heart: { tab: "Herz", question: "Schwaches Herz: Was ändert die Kontraktilität und was die Füllung?" }, field: { tab: "MRT bei niedrigem Feld", question: "Wie viel Messzeit kostet es bei 0,55 T, den Kontrast zurückzuholen?" } },
    start: "Ausgangspunkt", now: "Jetzt", reset: "Zurück zum Ausgangspunkt", reading: "Was die physikalischen Regeln sagen", none: "Bei diesen Werten greift keine Regel.", evidence: "Evidenz", limits: "Grenzen", lab: "Im Labor öffnen", ask: "Klinische oder technische Frage, ohne identifizierende Daten", severity: "Offene Lunge", severities: ["Gesund", "Mittel", "Schwer"], notice: "Nicht für Therapieentscheidungen.",
  },
  researcher: {
    cleared: "Laborbuch geleert", hello: (n) => (n ? `Experimentiertisch, ${n}` : "Experimentiertisch"), body: "Sagen Sie, was Sie erwarten, bevor Sie das Ergebnis sehen.", system: "System", parameter: "Wenn ich erhöhe:", metric: "dann wird", predict: "voraussichtlich", up: "Steigen", down: "Sinken", same: "Gleich bleiben", run: "Prüfen", running: "Simulation läuft…", held: "Der Simulator stimmt zu", failed: "Der Simulator widerspricht", end: "Vom kleinsten zum größten Wert",
    notebook: "Laborbuch", empty: "Hier stehen Ihre Experimente, ob richtig oder falsch.", cols: ["Experiment", "Vorhersage", "Ergebnis", ""], csv: "CSV herunterladen", clear: "Leeren", bench: "PhasorA-Bench", benchBody: "Anteil der 88 fehlerhaften Aufnahmen, der repariert wird", benchRows: ["Zufällig raten", "Immer dieselben zwei Änderungen", "Statistische Regeln"], benchOpen: "Benchmark öffnen", ask: "Beschreiben Sie Artefakt, Hypothese oder Experiment", hint: "Digitale Phantome und vereinfachte Physik: Evidenz über das Modell, nicht über Patienten.", lab: "Im Labor öffnen",
  },
};
