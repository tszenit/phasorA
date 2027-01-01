import type { SpacesDictionary } from "./en";

export const spacesDe: SpacesDictionary = {
  nav: { assistant: "Klinischer Assistent", experiments: "Experimente", skills: "Fachgebiete", memory: "Gedächtnis", guides: "Ratgeber", visit: "Mein Termin", account: "Konto", switch: "Bereich wechseln", practise: "Üben", detail: "Ansicht", simple: "Einfach", full: "Vollständig" },
  backTo: (p) => `Zurück zu ${p}`, undo: "Rückgängig", back: "Zurück", close: "Schließen", simulated: "Simuliert",
  welcome: {
    title: "Eine KI für alles, spezialisiert auf Medizin",
    body: "Fragen Sie, was Sie brauchen. Bei Gesundheitsthemen prüft sie Warnzeichen, zeigt ihre Quellen und sagt, wann Sie zum Arzt sollten.",
    create: "Konto erstellen", signIn: "Ich habe ein Konto", guest: "Ohne Konto testen",
    urgent: "Ist es ein Notfall?", call: (n) => `Rufen Sie ${n} an`,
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
      patient: { name: "Patient", line: "Für Sie oder jemanden, den Sie betreuen", picture: "Alles fragen und Termine vorbereiten", can: ["Über alles sprechen, mit einem Gedächtnis, das Sie steuern", "Symptome, Befunde und Berichte verstehen", "Ein Blatt für den Termin vorbereiten"] },
      student: { name: "Studium", line: "Medizin und Technik", picture: "Verstehen, üben und sich prüfen", can: ["Erklärungen, Quiz und Lernpläne", "12 interaktive Lektionen", "Ein Labor zum Simulieren und Exportieren von Code"] },
      clinician: { name: "Klinik", line: "Fachpersonal im Gesundheitswesen", picture: "Ein geordneter Fall mit Quellen", can: ["Einen Fall ordnen und Differenzialdiagnosen aufstellen", "Befunde prüfen und Notizen entwerfen", "12 Rechner mit Quelle"] },
      researcher: { name: "Forschung", line: "Promotion und Forschungsgruppen", picture: "Von der Hypothese zum Experiment", can: ["Literatur suchen und Annahmen prüfen", "Vorhersagen mit Simulationen testen", "Ein Laborbuch führen und Code exportieren"] },
    },
  },
  plan: {
    title: { patient: "Kostenlos starten", student: "Ein Tarif fürs Studium", clinician: "Ein Tarif für die Klinik", researcher: "Ein Tarif für die Forschung" },
    body: "14 Tage ohne Karte testen. Notfallhinweise und Ratgeber für Patienten sind immer kostenlos.",
    monthly: "Monatlich", yearly: "Jährlich", yearlyHint: "2 Monate gratis", month: "im Monat", year: "im Jahr", billed: (v) => `${v} einmal im Jahr`, free: "Kostenlos", trial: "14 Tage gratis testen", pay: "Jetzt abonnieren", stayFree: "Kostenlos weiter", look: "Nur umsehen", save: (n) => `${n} % günstiger`,
    seats: (n) => `${n} Personen`, all: "Alle Tarife zeigen", fewer: "Weniger Tarife zeigen", best: "Für Sie", taxes: "Vorläufige Preise in chilenischen Pesos, inklusive Steuer. Änderungen vor dem Start möglich.", current: "Ihr Tarif",
    plans: {
      free: { name: "Patient", who: "Verstehen und vorbereiten", features: ["Chat mit Gedächtnis auf Ihrem Gerät", "Befunde öffnen und ordnen", "Ratgeber in einfacher Sprache", "Blatt für den Termin", "Notfallhinweis"] },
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
    first: { patient: "Stellen Sie Ihre erste Frage, zur Gesundheit oder zu allem anderen.", student: "Bitten Sie um eine Erklärung, ein Quiz oder einen Lernplan.", clinician: "Schreiben Sie einen Fall, ohne Namen, oder stellen Sie eine Frage.", researcher: "Stellen Sie eine Frage oder beschreiben Sie Ihr Experiment." } },
  gate: { account: "Erstellen Sie ein Konto, um weiterzumachen", accountBody: "Den Chat können Sie ohne Konto ansehen. Zum Schreiben brauchen Sie in diesem Bereich eines.", plan: (s) => `Das gehört zum Bereich ${s}`, planBody: "14 Tage ohne Karte testen.", see: "Tarife ansehen", create: "Konto erstellen" },
  me: { stop: "Tarif kündigen", stopAsk: "Sie wechseln jetzt zum kostenlosen Tarif. Ihre Daten bleiben auf diesem Gerät.", stopYes: "Ja, kündigen", keepPlan: "Tarif behalten", stopped: "Tarif gekündigt. Sie nutzen den kostenlosen Tarif.", signOutNote: "Nach dem Abmelden bleiben sie hier, bis Sie zurückkommen.", title: "Ihr Konto", guest: "Ohne Konto", via: { google: "Google-Konto, simuliert", apple: "Apple-Konto, simuliert", email: "E-Mail-Konto, simuliert", guest: "Nichts wird unter Ihrem Namen gespeichert" }, plan: "Tarif", trialUntil: (d) => `Kostenlos bis zum ${d}`, renewal: "Aktiv, ohne echte Abbuchung", change: "Tarif wechseln", spaces: "Bereiche", enter: "Öffnen", unlock: "Freischalten", language: "Sprache", country: "Land für Notrufnummern", data: "Ihre Daten", dataBody: "Alles bleibt auf diesem Gerät. Gelöschtes lässt sich nicht wiederherstellen.", erase: "Meine Daten löschen", eraseAsk: "Konto, Gespräche, Blätter und Fortschritt von diesem Gerät löschen?", eraseYes: "Ja, alles löschen", signOut: "Abmelden", cancel: "Abbrechen" },
  ask: { label: "Im Chat fragen", send: "Fragen" },
  patient: { urgent: "Ist es ein Notfall?", urgentBody: "Warten Sie hier nicht auf eine Antwort.", askAbout: "Dazu fragen" },
  samples: {
    title: "Beispiel", source: "Quelle", calculated: "Per Code berechnet",
    patient: { q: "Mein LDL liegt bei 162. Ist das schlimm?", a: "Der Wert ist hoch: Bei Erwachsenen gelten 160 bis 189 mg/dL als hoch. Ein Notfall ist es nicht. Wie wichtig er ist, hängt von Alter, Blutdruck, Rauchen und Vorgeschichte ab. Nehmen Sie ihn zur nächsten Kontrolle mit und fragen Sie nach Ihrem Herz-Kreislauf-Risiko.", from: "MedlinePlus" },
    student: { q: "Warum führt kartesische Unterabtastung zu Einfaltungen?", a: "Wer Zeilen im k-Raum auslässt, vergrößert Δk, und das Sichtfeld schrumpft: FOV = 1/Δk. Was außerhalb liegt, faltet sich über das Bild. Sollen wir es mit R = 3 simulieren?", from: null },
    clinician: { q: "CURB-65: 78-jähriger Mann, verwirrt, Harnstoff 9 mmol/L, AF 24, RR 118/70", a: "CURB-65 = 3: Verwirrtheit, Harnstoff über 7 mmol/L und Alter ab 65. Hohes Risiko: stationär, Intensivpflicht prüfen. Sie entscheiden.", from: "calc" },
    researcher: { q: "Kann ein hohes λ kleine Läsionen verdecken?", a: "Ja. Starke Regularisierung glättet feine Details, und der mittlere Fehler zeigt das womöglich nicht. Ich schlage vor, λ zu variieren und neben dem PSNR den Kontrast eines kleinen Details zu messen.", from: null },
  },
  guides: { title: "Ratgeber", body: "Kurze Erklärungen, jede mit Quelle.", search: "Untersuchung oder Wort suchen", none: "Kein Ratgeber erwähnt das. Sie können im Chat fragen.", askChat: "Im Chat fragen" },
  visit: { removed: (n) => `Blatt von ${n} gelöscht`, title: "Mein Termin", body: "Ein Blatt für Ihren Arzttermin.", me: "Ich", add: "Person hinzufügen", name: "Name oder Beziehung", save: "Hinzufügen", remove: "Entfernen", memory: "Dieses Blatt geht beim Schließen der App verloren.", kept: "Nur auf diesem Gerät gespeichert.", unlock: "Behalten und Familie hinzufügen" },
  student: {
    challenge: "Was ging bei dieser Aufnahme schief?", body: "Sehen Sie das Bild an und wählen Sie. Danach repariert es der Simulator.", question: "Der Fehler ist", right: "Richtig", wrong: (f) => `Es war: ${f}`, asked: "Wie aufgenommen", repaired: "Repariert", next: "Nächstes Bild", lab: "Im Labor öffnen",
    score: (a, n) => `${a} von ${n} richtig`, streak: (n) => `${n} in Folge`, loading: "Bild wird geladen…",
    why: {
      aliasing: "Es wurden zu wenige Daten gemessen. Das Fehlende legt sich als Faltung oder Streifen über das Bild.", motion: "Der Patient hat sich bewegt. Zu verschiedenen Zeiten gemessene Teile passen nicht mehr, es entstehen Doppelbilder.", noise: "Zu wenige Mittelungen. Zufälliges Korn verdeckt Details.", flip: "Der Flipwinkel war falsch, deshalb stimmen Signal und Kontrast der Gewebe nicht.", te: "Die Echozeit war falsch, deshalb gehen Kontrast oder Signal verloren.",
      lambda_high: "Zu starke Regularisierung. Das Bild wirkt glatt wie gemalt, feine Details verschwinden.", lambda_low: "Zu schwache Regularisierung. Rauschen und Unterabtastung bleiben sichtbar.", matrix: "Die Matrix war zu grob. Jedes Pixel deckt zu viel Gewebe ab, Kanten wirken blockig oder unscharf.", none: "Es war alles in Ordnung. Eine gute Aufnahme zu erkennen zählt auch.",
    },
  },
  clinician: {
    body: "Ändern Sie eine Einstellung und vergleichen Sie mit dem Ausgangspunkt. Simulierte Physiologie, kein Patient.",
    cases: { lung: { tab: "Beatmung", question: "Geschädigte Lunge: Wie stark dehnt jeder Atemzug den noch offenen Teil?" }, heart: { tab: "Herz", question: "Schwaches Herz: Was ändert die Kontraktilität und was die Füllung?" }, field: { tab: "MRT bei niedrigem Feld", question: "Wie viel Messzeit kostet es bei 0,55 T, den Kontrast zurückzuholen?" } },
    start: "Ausgangspunkt", now: "Jetzt", reset: "Zurück zum Ausgangspunkt", reading: "Was die physikalischen Regeln sagen", none: "Bei diesen Werten greift keine Regel.", evidence: "Evidenz", limits: "Grenzen", lab: "Im Labor öffnen", severity: "Offene Lunge", severities: ["Gesund", "Mittel", "Schwer"], notice: "Nicht für Therapieentscheidungen.",
  },
  researcher: {
    cleared: "Laborbuch geleert", title: "Experimentiertisch", body: "Sagen Sie, was Sie erwarten, bevor Sie das Ergebnis sehen.", system: "System", parameter: "Wenn ich erhöhe:", metric: "dann wird", predict: "voraussichtlich", up: "Steigen", down: "Sinken", same: "Gleich bleiben", run: "Prüfen", running: "Simulation läuft…", held: "Der Simulator stimmt zu", failed: "Der Simulator widerspricht", end: "Vom kleinsten zum größten Wert",
    notebook: "Laborbuch", empty: "Hier stehen Ihre Experimente, ob richtig oder falsch.", cols: ["Experiment", "Vorhersage", "Ergebnis", ""], csv: "CSV herunterladen", clear: "Leeren", bench: "PhasorA-Bench", benchBody: "Anteil der 88 fehlerhaften Aufnahmen, der repariert wird", benchRows: ["Zufällig raten", "Immer dieselben zwei Änderungen", "Statistische Regeln"], benchOpen: "Benchmark öffnen", hint: "Digitale Phantome und vereinfachte Physik: Evidenz über das Modell, nicht über Patienten.", lab: "Im Labor öffnen",
  },
};
