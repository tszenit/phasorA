import type { Localized } from "../i18n";
import type { ReconMethod } from "../engines/mri/types";
import type { AppState, Discipline, Level, Params } from "../store/types";

export type ExperimentId = "kspace" | "speed" | "contrast" | "sparsity" | "rhythm" | "filter" | "ica" | "decoder" | "pump" | "tissue" | "wall" | "pinn";

export interface Lesson {
  id: string;
  discipline: Discipline;
  level: Level;
  minutes: number;
  title: Localized;
  lead: Localized;
  /** Paragraphs; **double asterisks** mark key terms */
  body: Localized<string[]>;
  equation?: string;
  experiment: ExperimentId;
  question: { prompt: Localized; options: Localized<[string, string, string]>; answer: 0 | 1 | 2; why: Localized };
  scenario: { patch: Partial<Params[Discipline]>; method?: ReconMethod; viewMode?: AppState["viewMode"] };
}

export const LESSONS: Lesson[] = [
  {
    id: "k-space", discipline: "mri", level: 1, minutes: 5, experiment: "kspace",
    title: { en: "How k-space builds a brain image", es: "Cómo el espacio-k construye una imagen del cerebro", de: "Wie der k-Raum ein Gehirnbild aufbaut" },
    lead: { en: "The scanner never takes a photograph. It listens to waves.", es: "El resonador nunca toma una fotografía. Escucha ondas.", de: "Der Scanner fotografiert nie. Er hört Wellen zu." },
    body: {
      en: ["An MRI scanner records how much of each spatial wave is present in the head. All those answers are stored on a grid called **k-space**, and a Fourier transform turns the grid into a picture.", "The **centre** holds slow waves: brightness, overall shape and contrast. The **edges** hold fast waves: borders, folds and fine detail. Every point affects the entire image, so nothing in k-space looks like a brain.", "Move the slider and rebuild the brain from the centre outwards."],
      es: ["Un resonador registra cuánto hay de cada onda espacial en la cabeza. Todas esas respuestas se guardan en una grilla llamada **espacio-k**, y una transformada de Fourier convierte la grilla en una imagen.", "El **centro** guarda las ondas lentas: brillo, forma general y contraste. Los **bordes** guardan las ondas rápidas: límites, pliegues y detalle fino. Cada punto afecta a toda la imagen, por eso nada en el espacio-k parece un cerebro.", "Mueve el control y reconstruye el cerebro desde el centro hacia afuera."],
      de: ["Ein MRT-Gerät zeichnet auf, wie stark jede räumliche Welle im Kopf vertreten ist. Alle Antworten landen in einem Gitter, dem **k-Raum**, und eine Fourier-Transformation macht daraus ein Bild.", "Die **Mitte** enthält langsame Wellen: Helligkeit, Form und Kontrast. Die **Ränder** enthalten schnelle Wellen: Kanten, Furchen und feine Details. Jeder Punkt beeinflusst das ganze Bild, deshalb sieht nichts im k-Raum wie ein Gehirn aus.", "Bewegen Sie den Regler und bauen Sie das Gehirn von der Mitte nach außen auf."],
    },
    question: {
      prompt: { en: "A fault records only the centre of k-space. What will the image look like?", es: "Una falla registra solo el centro del espacio-k. ¿Cómo se verá la imagen?", de: "Durch einen Fehler wird nur die Mitte des k-Raums erfasst. Wie sieht das Bild aus?" },
      options: {
        en: ["Black with random noise", "Blurry, with normal contrast", "Sharp, with inverted contrast"],
        es: ["Negra con ruido aleatorio", "Borrosa, con contraste normal", "Nítida, con contraste invertido"],
        de: ["Schwarz mit zufälligem Rauschen", "Unscharf, mit normalem Kontrast", "Scharf, mit umgekehrtem Kontrast"],
      },
      answer: 1,
      why: { en: "The centre carries contrast and shape. Without the edges there are no fast waves left to draw sharp borders.", es: "El centro lleva el contraste y la forma. Sin los bordes no quedan ondas rápidas que dibujen límites nítidos.", de: "Die Mitte trägt Kontrast und Form. Ohne die Ränder fehlen die schnellen Wellen für scharfe Kanten." },
    },
    scenario: { patch: { matrix: 64, r: 1, trajectory: "cartesian" }, method: "zf" },
  },
  {
    id: "speed", discipline: "mri", level: 1, minutes: 5, experiment: "speed",
    title: { en: "Why skipping data makes ghosts", es: "Por qué saltarse datos crea fantasmas", de: "Warum ausgelassene Daten Geisterbilder erzeugen" },
    lead: { en: "Scans are slow because k-space is filled one line at a time.", es: "Los exámenes son lentos porque el espacio-k se llena línea por línea.", de: "Messungen dauern lange, weil der k-Raum Zeile für Zeile gefüllt wird." },
    body: {
      en: ["Skipping lines saves time. With **undersampling** R = 4 the scan takes a quarter as long, but three quarters of the answers are missing.", "If lines are skipped **regularly**, the image folds onto itself and you see copies. If points are skipped **at random**, the damage spreads out and looks like grain. Grain is much easier to clean.", "Change the speed, then switch the pattern and compare."],
      es: ["Saltarse líneas ahorra tiempo. Con **submuestreo** R = 4 el examen dura la cuarta parte, pero faltan tres cuartos de las respuestas.", "Si se saltan líneas de forma **regular**, la imagen se pliega sobre sí misma y ves copias. Si se saltan puntos **al azar**, el daño se reparte y parece grano. El grano es mucho más fácil de limpiar.", "Cambia la velocidad, después cambia el patrón y compara."],
      de: ["Zeilen auszulassen spart Zeit. Mit **Unterabtastung** R = 4 dauert die Messung ein Viertel, aber drei Viertel der Antworten fehlen.", "Lässt man Zeilen **regelmäßig** aus, faltet sich das Bild auf sich selbst und Kopien erscheinen. Lässt man Punkte **zufällig** aus, verteilt sich der Schaden und sieht wie Körnung aus. Körnung lässt sich viel leichter entfernen.", "Ändern Sie die Geschwindigkeit, dann das Muster, und vergleichen Sie."],
    },
    question: {
      prompt: { en: "Two scans skip the same amount of data. Which one can software repair best?", es: "Dos exámenes se saltan la misma cantidad de datos. ¿Cuál puede reparar mejor un programa?", de: "Zwei Messungen lassen gleich viele Daten aus. Welche kann Software besser reparieren?" },
      options: {
        en: ["The one with evenly spaced lines", "Both equally, the amount is the same", "The one with random points"],
        es: ["La de líneas a distancia regular", "Las dos igual, la cantidad es la misma", "La de puntos al azar"],
        de: ["Die mit gleichmäßig verteilten Zeilen", "Beide gleich gut, die Menge ist gleich", "Die mit zufälligen Punkten"],
      },
      answer: 2,
      why: { en: "Random gaps turn aliasing into something like noise, and an algorithm can tell noise from anatomy. Regular gaps create copies that look like real anatomy.", es: "Los huecos al azar convierten el aliasing en algo parecido al ruido, y un algoritmo distingue el ruido de la anatomía. Los huecos regulares crean copias que parecen anatomía real.", de: "Zufällige Lücken machen Einfaltungen rauschähnlich, und ein Algorithmus kann Rauschen von Anatomie trennen. Regelmäßige Lücken erzeugen Kopien, die wie echte Anatomie aussehen." },
    },
    scenario: { patch: { r: 4, trajectory: "cartesian" }, method: "zf" },
  },
  {
    id: "contrast", discipline: "mri", level: 2, minutes: 8, experiment: "contrast",
    title: { en: "Contrast is a design decision", es: "El contraste es una decisión de diseño", de: "Kontrast ist eine Entwurfsentscheidung" },
    lead: { en: "TR, TE and B₀ decide which tissue is bright.", es: "TR, TE y B₀ deciden qué tejido brilla.", de: "TR, TE und B₀ entscheiden, welches Gewebe hell ist." },
    body: {
      en: ["After each pulse, magnetisation recovers along the field with time constant **T1** and the measurable signal decays with **T2**. A short TR penalises tissues that recover slowly; a long TE penalises tissues that decay quickly.", "T1 grows with field strength while T2 changes little. That is why a protocol copied from 3 T to 0.55 T gives the wrong contrast: at low field T1 is shorter, and TR can be shorter too.", "The curves use published relaxation times for each field. Find the TE where grey and white matter separate most."],
      es: ["Después de cada pulso, la magnetización se recupera a lo largo del campo con constante **T1**, y la señal medible decae con **T2**. Un TR corto castiga a los tejidos que se recuperan lento; un TE largo castiga a los que decaen rápido.", "T1 crece con el campo y T2 cambia poco. Por eso un protocolo copiado de 3 T a 0,55 T da un contraste equivocado: a bajo campo T1 es más corto, y TR también puede serlo.", "Las curvas usan tiempos de relajación publicados para cada campo. Busca el TE donde más se separan la sustancia gris y la blanca."],
      de: ["Nach jedem Puls erholt sich die Magnetisierung entlang des Feldes mit der Zeitkonstante **T1**, das messbare Signal zerfällt mit **T2**. Ein kurzes TR benachteiligt Gewebe mit langsamer Erholung, ein langes TE solche mit schnellem Zerfall.", "T1 wächst mit der Feldstärke, T2 ändert sich kaum. Darum liefert ein von 3 T auf 0,55 T kopiertes Protokoll den falschen Kontrast: Bei niedrigem Feld ist T1 kürzer, und TR darf es auch sein.", "Die Kurven verwenden publizierte Relaxationszeiten für jedes Feld. Finden Sie das TE, bei dem sich graue und weiße Substanz am stärksten trennen."],
    },
    equation: String.raw`S_\mathrm{SE}=\rho\,\big(1-e^{-T_R/T_1(B_0)}\big)\,e^{-T_E/T_2}`,
    question: {
      prompt: { en: "You move a T1-weighted protocol from 3 T to 0.55 T and keep the same T1 contrast. What should happen to TR?", es: "Llevas un protocolo ponderado en T1 de 3 T a 0,55 T y quieres mantener el contraste. ¿Qué haces con TR?", de: "Sie übertragen ein T1-gewichtetes Protokoll von 3 T auf 0,55 T und wollen den Kontrast erhalten. Was geschieht mit TR?" },
      options: {
        en: ["Shorten it, because T1 is shorter", "Lengthen it, because the signal is weaker", "Leave it, contrast depends only on TE"],
        es: ["Acortarlo, porque T1 es más corto", "Alargarlo, porque la señal es más débil", "Dejarlo igual, el contraste depende solo de TE"],
        de: ["Verkürzen, weil T1 kürzer ist", "Verlängern, weil das Signal schwächer ist", "Beibehalten, der Kontrast hängt nur von TE ab"],
      },
      answer: 0,
      why: { en: "T1 weighting depends on TR/T1. When T1 falls, TR has to fall with it. The time saved can be spent on averages to recover SNR.", es: "La ponderación T1 depende de TR/T1. Si T1 baja, TR debe bajar con él. El tiempo ahorrado puede gastarse en promedios para recuperar SNR.", de: "Die T1-Gewichtung hängt von TR/T1 ab. Sinkt T1, muss TR mitsinken. Die gesparte Zeit kann in Mittelungen fließen, um SNR zurückzugewinnen." },
    },
    scenario: { patch: { b0: 0.55, tr: 400, te: 14, r: 1, trajectory: "cartesian", averages: 2 }, method: "zf" },
  },
  {
    id: "sparsity", discipline: "mri", level: 3, minutes: 12, experiment: "sparsity",
    title: { en: "Compressed sensing as an inverse problem", es: "Compressed sensing como problema inverso", de: "Compressed Sensing als inverses Problem" },
    lead: { en: "λ trades fidelity to the data against belief about the image.", es: "λ equilibra la fidelidad a los datos con lo que creemos sobre la imagen.", de: "λ wägt Datentreue gegen Vorwissen über das Bild ab." },
    body: {
      en: ["With R > 1 the encoding operator Mℱ has a null space: infinitely many images reproduce the data exactly. **Total variation** selects the one with the sparsest gradients, which suits piecewise-smooth anatomy.", "The solver is FISTA with a warm-started dual proximal step. The sweep shows error against λ for the same data. The minimum moves right as noise grows, and it cannot be located without a reference: in a real scan you need the discrepancy principle, cross-validation or SURE.", "Note the bias. PSNR can be highest where fine texture has already disappeared, so inspect the error map and not only the number."],
      es: ["Con R > 1 el operador de codificación Mℱ tiene núcleo: infinitas imágenes reproducen los datos exactamente. La **variación total** elige la de gradientes más dispersos, lo que calza con una anatomía suave por partes.", "El solver es FISTA con un paso proximal dual en arranque tibio. El barrido muestra el error según λ para los mismos datos. El mínimo se mueve a la derecha cuando crece el ruido, y no se puede ubicar sin una referencia: en un examen real necesitas el principio de discrepancia, validación cruzada o SURE.", "Atención al sesgo. El PSNR puede ser máximo donde la textura fina ya desapareció, así que revisa el mapa de error y no solo el número."],
      de: ["Bei R > 1 hat der Kodieroperator Mℱ einen Nullraum: Unendlich viele Bilder reproduzieren die Daten exakt. **Totalvariation** wählt das Bild mit den dünnsten Gradienten, passend zu stückweise glatter Anatomie.", "Der Löser ist FISTA mit warm gestartetem dualem Proximalschritt. Die Kurve zeigt den Fehler über λ für dieselben Daten. Das Minimum wandert mit steigendem Rauschen nach rechts und lässt sich ohne Referenz nicht finden: In der Praxis braucht man das Diskrepanzprinzip, Kreuzvalidierung oder SURE.", "Achten Sie auf den Bias. Das PSNR kann dort am höchsten sein, wo feine Textur schon verschwunden ist. Prüfen Sie daher die Fehlerkarte und nicht nur die Zahl."],
    },
    equation: String.raw`\hat x=\arg\min_x\;\tfrac12\lVert M\mathcal F x-y\rVert_2^2+\lambda\sum_i\lVert(\nabla x)_i\rVert_2`,
    question: {
      prompt: { en: "Noise doubles while R and the mask stay the same. What happens to the best λ?", es: "El ruido se duplica y R y la máscara no cambian. ¿Qué pasa con el mejor λ?", de: "Das Rauschen verdoppelt sich, R und Maske bleiben gleich. Was geschieht mit dem besten λ?" },
      options: {
        en: ["It stays, λ depends only on the mask", "It grows, the data deserve less trust", "It shrinks, to protect detail"],
        es: ["Se mantiene, λ depende solo de la máscara", "Crece, los datos merecen menos confianza", "Baja, para proteger el detalle"],
        de: ["Es bleibt gleich, λ hängt nur von der Maske ab", "Es wächst, die Daten verdienen weniger Vertrauen", "Es sinkt, um Details zu schützen"],
      },
      answer: 1,
      why: { en: "In the Bayesian reading λ scales with noise variance over the prior scale. Noisier data shift the balance towards the prior.", es: "En la lectura bayesiana, λ escala con la varianza del ruido sobre la escala del prior. Datos más ruidosos mueven el equilibrio hacia el prior.", de: "Bayesianisch gelesen skaliert λ mit der Rauschvarianz relativ zur Skala des Priors. Verrauschtere Daten verschieben das Gewicht zum Prior." },
    },
    scenario: { patch: { r: 4, trajectory: "poisson", b0: 0.55, lambda: 0.02 }, method: "cs", viewMode: "secondary" },
  },
  {
    id: "rhythm", discipline: "neuro", level: 1, minutes: 5, experiment: "rhythm",
    title: { en: "Intention sounds like silence", es: "La intención suena a silencio", de: "Absicht klingt wie Stille" },
    lead: { en: "Imagining a movement makes part of the brain go quiet.", es: "Imaginar un movimiento hace callar a una parte del cerebro.", de: "Eine vorgestellte Bewegung lässt einen Teil des Gehirns verstummen." },
    body: {
      en: ["Resting neurons in the motor cortex tend to fire together. That shared beat appears in the EEG as the **mu rhythm**, about 10 waves per second.", "When you imagine moving your **right** hand, the **left** side of the motor cortex breaks the beat, and power at electrode C3 falls. For the left hand it happens at C4.", "Increase the strength of the imagery and watch one of the two peaks shrink."],
      es: ["En reposo, las neuronas de la corteza motora tienden a disparar juntas. Ese pulso compartido aparece en el EEG como el **ritmo mu**, unas 10 ondas por segundo.", "Cuando imaginas mover la mano **derecha**, el lado **izquierdo** de la corteza motora rompe el pulso, y cae la potencia en el electrodo C3. Con la mano izquierda ocurre en C4.", "Aumenta la fuerza de la imaginación y mira cómo se achica uno de los dos picos."],
      de: ["Ruhende Neuronen im motorischen Kortex feuern gern gemeinsam. Dieser Takt erscheint im EEG als **Mu-Rhythmus**, etwa 10 Wellen pro Sekunde.", "Stellen Sie sich eine Bewegung der **rechten** Hand vor, verliert die **linke** Seite des motorischen Kortex den Takt, und die Leistung an Elektrode C3 sinkt. Bei der linken Hand geschieht es an C4.", "Erhöhen Sie die Stärke der Vorstellung und beobachten Sie, wie eine der beiden Spitzen schrumpft."],
    },
    question: {
      prompt: { en: "Mu power drops at C4. Which movement is the person imagining?", es: "La potencia mu cae en C4. ¿Qué movimiento imagina la persona?", de: "Die Mu-Leistung sinkt an C4. Welche Bewegung stellt sich die Person vor?" },
      options: { en: ["The left hand", "The right hand", "None, C4 is a visual electrode"], es: ["La mano izquierda", "La mano derecha", "Ninguno, C4 es un electrodo visual"], de: ["Die linke Hand", "Die rechte Hand", "Keine, C4 ist eine visuelle Elektrode"] },
      answer: 0,
      why: { en: "C4 sits over the right hemisphere, which controls the left side of the body.", es: "C4 está sobre el hemisferio derecho, que controla el lado izquierdo del cuerpo.", de: "C4 liegt über der rechten Hemisphäre, und diese steuert die linke Körperseite." },
    },
    scenario: { patch: { intent: "left", erd: 0.8, eog: 40, emg: 4 } },
  },
  {
    id: "filter", discipline: "neuro", level: 1, minutes: 5, experiment: "filter",
    title: { en: "Filters: keep the voice, drop the hum", es: "Filtros: conservar la voz, quitar el zumbido", de: "Filter: Stimme behalten, Brummen entfernen" },
    lead: { en: "Brain signals are about a hundred thousand times weaker than a battery.", es: "Las señales del cerebro son cien mil veces más débiles que una pila.", de: "Hirnsignale sind hunderttausendmal schwächer als eine Batterie." },
    body: {
      en: ["Power lines, eye blinks and muscles all reach the electrodes too. A **filter** keeps a range of frequencies and removes the rest.", "The **low cut** removes slow drift. The **high cut** removes muscle buzz. A **notch** removes one frequency: 50 Hz in Chile and Europe, 60 Hz in the United States.", "Filters are blind, though. They remove your signal just as happily if it lies outside the range."],
      es: ["La red eléctrica, los parpadeos y los músculos también llegan a los electrodos. Un **filtro** conserva un rango de frecuencias y elimina el resto.", "El **corte inferior** quita la deriva lenta. El **corte superior** quita el zumbido muscular. Un **notch** quita una sola frecuencia: 50 Hz en Chile y Europa, 60 Hz en Estados Unidos.", "Pero los filtros son ciegos. También eliminan tu señal si queda fuera del rango."],
      de: ["Stromnetz, Lidschläge und Muskeln erreichen die Elektroden ebenfalls. Ein **Filter** behält einen Frequenzbereich und entfernt den Rest.", "Die **untere Grenze** entfernt langsame Drift. Die **obere Grenze** entfernt Muskelbrummen. Ein **Kerbfilter** entfernt eine einzelne Frequenz: 50 Hz in Europa und Chile, 60 Hz in den USA.", "Filter sind aber blind. Liegt Ihr Signal außerhalb des Bereichs, verschwindet es genauso."],
    },
    question: {
      prompt: { en: "You set the band to 14–45 Hz for a motor-imagery study. What did you lose?", es: "Fijas la banda en 14–45 Hz para un estudio de imaginación motora. ¿Qué perdiste?", de: "Sie wählen 14–45 Hz für eine Studie zur Bewegungsvorstellung. Was geht verloren?" },
      options: { en: ["Only mains noise", "The mu rhythm", "Nothing, beta is enough"], es: ["Solo el ruido eléctrico", "El ritmo mu", "Nada, con beta basta"], de: ["Nur das Netzbrummen", "Der Mu-Rhythmus", "Nichts, Beta genügt"] },
      answer: 1,
      why: { en: "Mu lies between 8 and 13 Hz. It carries most of the information about which hand is imagined.", es: "Mu está entre 8 y 13 Hz. Lleva la mayor parte de la información sobre qué mano se imagina.", de: "Mu liegt zwischen 8 und 13 Hz und trägt den Großteil der Information darüber, welche Hand gemeint ist." },
    },
    scenario: { patch: { notch: 0, highCut: 70, ica: false, eog: 60, emg: 14 } },
  },
  {
    id: "ica", discipline: "neuro", level: 2, minutes: 9, experiment: "ica",
    title: { en: "Unmixing eleven voices with ICA", es: "Separar once voces con ICA", de: "Elf Stimmen mit ICA trennen" },
    lead: { en: "When artefact and signal share frequencies, use geometry.", es: "Cuando el artefacto y la señal comparten frecuencias, usa la geometría.", de: "Teilen Artefakt und Signal die Frequenzen, hilft die Geometrie." },
    body: {
      en: ["Each electrode records a mixture of the same sources, weighted by distance and orientation: **x = A s**. Blinks overlap delta and theta, so no filter can separate them.", "**ICA** looks for an unmixing matrix W whose outputs are as non-Gaussian, and therefore as independent, as possible. Each column of A is a scalp map. Blinks give a frontal map and high kurtosis; muscle gives a focal map and a flat, high-frequency spectrum.", "Set those components to zero, project back, and the cortex remains. ICA needs a high-pass near 1 Hz and enough samples, roughly 20–30 times the square of the number of channels."],
      es: ["Cada electrodo registra una mezcla de las mismas fuentes, ponderada por distancia y orientación: **x = A s**. Los parpadeos se superponen con delta y theta, así que ningún filtro los separa.", "**ICA** busca una matriz de separación W cuyas salidas sean lo menos gaussianas, y por lo tanto lo más independientes, posible. Cada columna de A es un mapa del cuero cabelludo. El parpadeo da un mapa frontal y alta curtosis; el músculo da un mapa focal y un espectro plano de alta frecuencia.", "Anula esos componentes, proyecta de vuelta y queda la corteza. ICA necesita un pasa alto cercano a 1 Hz y suficientes muestras, unas 20–30 veces el cuadrado del número de canales."],
      de: ["Jede Elektrode misst eine Mischung derselben Quellen, gewichtet nach Abstand und Orientierung: **x = A s**. Lidschläge überlappen mit Delta und Theta, kein Filter kann sie trennen.", "**ICA** sucht eine Entmischungsmatrix W, deren Ausgänge möglichst wenig gaußförmig und damit möglichst unabhängig sind. Jede Spalte von A ist eine Kopfhautkarte. Lidschläge ergeben eine frontale Karte und hohe Kurtosis, Muskeln eine fokale Karte und ein flaches, hochfrequentes Spektrum.", "Diese Komponenten auf null setzen, zurückprojizieren, und der Kortex bleibt. ICA braucht einen Hochpass nahe 1 Hz und genug Werte, etwa das 20- bis 30-Fache des Quadrats der Kanalzahl."],
    },
    equation: String.raw`\mathbf x=A\mathbf s,\quad \hat{\mathbf s}=W\mathbf x,\quad \hat{\mathbf x}=A\,\mathrm{diag}(m_1,\dots,m_n)\,W\mathbf x`,
    question: {
      prompt: { en: "A component has a frontal map, high kurtosis and power below 4 Hz. What is it?", es: "Un componente tiene mapa frontal, alta curtosis y potencia bajo 4 Hz. ¿Qué es?", de: "Eine Komponente hat eine frontale Karte, hohe Kurtosis und Leistung unter 4 Hz. Was ist sie?" },
      options: { en: ["Frontal theta", "Mains interference", "Blinks"], es: ["Theta frontal", "Interferencia eléctrica", "Parpadeos"], de: ["Frontales Theta", "Netzbrummen", "Lidschläge"] },
      answer: 2,
      why: { en: "Blinks are rare, large and frontal. High kurtosis separates them from an ongoing rhythm such as theta.", es: "Los parpadeos son escasos, grandes y frontales. La alta curtosis los distingue de un ritmo continuo como theta.", de: "Lidschläge sind selten, groß und frontal. Die hohe Kurtosis unterscheidet sie von einem fortlaufenden Rhythmus wie Theta." },
    },
    scenario: { patch: { eog: 120, emg: 20, ica: true }, viewMode: "secondary" },
  },
  {
    id: "decoder", discipline: "neuro", level: 3, minutes: 11, experiment: "decoder",
    title: { en: "How much should you trust a decoder?", es: "¿Cuánto confiar en un decodificador?", de: "Wie sehr kann man einem Dekoder trauen?" },
    lead: { en: "Accuracy without an interval and a chance level is not a result.", es: "Una exactitud sin intervalo ni nivel de azar no es un resultado.", de: "Eine Trefferquote ohne Intervall und Zufallsniveau ist kein Ergebnis." },
    body: {
      en: ["The decoder is a shrinkage **LDA** on log band power at C3 and C4, evaluated with 6-fold cross-validation over 72 trials. With so few trials the interval is wide: a measured 45 % is compatible with 34–57 %.", "Theoretical chance is 33 %, but a decoder without any information can score 40 % by luck. Compare against the upper limit of the binomial distribution or a permutation test, not against 33 %.", "Leakage is the other trap. Filters, ICA and channel selection must not see the test trials. Here the calibration trials are a separate recording."],
      es: ["El decodificador es un **LDA** con contracción sobre el logaritmo de la potencia en C3 y C4, evaluado con validación cruzada de 6 particiones en 72 ensayos. Con tan pocos ensayos el intervalo es ancho: un 45 % medido es compatible con 34–57 %.", "El azar teórico es 33 %, pero un decodificador sin ninguna información puede sacar 40 % por suerte. Compáralo con el límite superior de la binomial o con una prueba de permutación, no con 33 %.", "La fuga de datos es la otra trampa. Filtros, ICA y selección de canales no deben ver los ensayos de prueba. Aquí los ensayos de calibración son un registro aparte."],
      de: ["Der Dekoder ist eine regularisierte **LDA** auf logarithmischer Bandleistung an C3 und C4, geprüft mit 6-facher Kreuzvalidierung über 72 Durchgänge. Bei so wenigen Durchgängen ist das Intervall breit: Gemessene 45 % sind mit 34–57 % vereinbar.", "Das theoretische Zufallsniveau liegt bei 33 %, doch ein Dekoder ganz ohne Information kann zufällig 40 % erreichen. Vergleichen Sie mit der oberen Grenze der Binomialverteilung oder einem Permutationstest, nicht mit 33 %.", "Datenlecks sind die zweite Falle. Filter, ICA und Kanalauswahl dürfen Testdurchgänge nicht sehen. Hier stammen die Kalibrierungsdurchgänge aus einer eigenen Aufnahme."],
    },
    equation: String.raw`\hat y=\arg\max_c\;\mathbf w_c^{\top}\mathbf z+b_c,\qquad \mathbf w_c=\big[(1-\gamma)\hat\Sigma+\gamma\nu I\big]^{-1}\hat{\boldsymbol\mu}_c`,
    question: {
      prompt: { en: "A paper reports 44 % accuracy for three classes with 30 trials. What do you conclude?", es: "Un artículo reporta 44 % de exactitud en tres clases con 30 ensayos. ¿Qué concluyes?", de: "Eine Arbeit berichtet 44 % Trefferquote bei drei Klassen und 30 Durchgängen. Was folgt daraus?" },
      options: {
        en: ["It works, 44 % is above 33 %", "Not distinguishable from chance", "It fails, below 50 % is useless"],
        es: ["Funciona, 44 % supera 33 %", "No se distingue del azar", "Falla, bajo 50 % no sirve"],
        de: ["Es funktioniert, 44 % liegt über 33 %", "Vom Zufall nicht unterscheidbar", "Es versagt, unter 50 % ist nutzlos"],
      },
      answer: 1,
      why: { en: "With 30 trials the 95 % interval runs from about 27 % to 61 %, which includes 33 %.", es: "Con 30 ensayos el intervalo del 95 % va de cerca de 27 % a 61 %, e incluye 33 %.", de: "Bei 30 Durchgängen reicht das 95-%-Intervall von etwa 27 % bis 61 % und enthält 33 %." },
    },
    scenario: { patch: { erd: 0.15, eog: 40, emg: 6 } },
  },
  {
    id: "pump", discipline: "bio", level: 1, minutes: 5, experiment: "pump",
    title: { en: "One heartbeat in one loop", es: "Un latido en un solo lazo", de: "Ein Herzschlag in einer Schleife" },
    lead: { en: "Plot pressure against volume and every beat draws a rectangle.", es: "Grafica presión contra volumen y cada latido dibuja un rectángulo.", de: "Druck gegen Volumen aufgetragen, zeichnet jeder Schlag ein Rechteck." },
    body: {
      en: ["Start at the lower right: the ventricle is full. It squeezes and pressure climbs with both valves shut. The aortic valve opens, blood leaves and volume falls. Then the muscle relaxes and fills again.", "The **width** of the loop is the blood pumped per beat. Dividing it by the full volume gives the **ejection fraction**, normally above about 50 %.", "Weaken the muscle and watch the left edge move right: more blood stays behind."],
      es: ["Empieza abajo a la derecha: el ventrículo está lleno. Se contrae y la presión sube con las dos válvulas cerradas. Se abre la válvula aórtica, sale sangre y baja el volumen. Después el músculo se relaja y vuelve a llenarse.", "El **ancho** del lazo es la sangre bombeada por latido. Al dividirla por el volumen lleno obtienes la **fracción de eyección**, que normalmente supera el 50 %.", "Debilita el músculo y mira cómo el borde izquierdo se mueve a la derecha: queda más sangre adentro."],
      de: ["Beginnen Sie unten rechts: Der Ventrikel ist voll. Er zieht sich zusammen, und der Druck steigt bei geschlossenen Klappen. Die Aortenklappe öffnet, Blut strömt aus, das Volumen sinkt. Dann erschlafft der Muskel und füllt sich wieder.", "Die **Breite** der Schleife ist das pro Schlag gepumpte Blut. Geteilt durch das volle Volumen ergibt sie die **Ejektionsfraktion**, normalerweise über etwa 50 %.", "Schwächen Sie den Muskel und sehen Sie, wie der linke Rand nach rechts wandert: Mehr Blut bleibt zurück."],
    },
    question: {
      prompt: { en: "A failing heart has a much wider ventricle but the same loop width. What happened to its ejection fraction?", es: "Un corazón insuficiente tiene un ventrículo mucho más grande y el mismo ancho de lazo. ¿Qué pasó con su fracción de eyección?", de: "Ein insuffizientes Herz hat einen viel größeren Ventrikel, aber dieselbe Schleifenbreite. Was geschah mit der Ejektionsfraktion?" },
      options: { en: ["It fell", "It stayed the same", "It rose"], es: ["Bajó", "Se mantuvo", "Subió"], de: ["Sie sank", "Sie blieb gleich", "Sie stieg"] },
      answer: 0,
      why: { en: "The same stroke volume is divided by a larger full volume, so the fraction is smaller.", es: "El mismo volumen sistólico se divide por un volumen lleno más grande, así que la fracción es menor.", de: "Dasselbe Schlagvolumen wird durch ein größeres volles Volumen geteilt, der Anteil ist also kleiner." },
    },
    scenario: { patch: { contractility: 1.2, preload: 14 } },
  },
  {
    id: "tissue", discipline: "bio", level: 1, minutes: 5, experiment: "tissue",
    title: { en: "Why soft tissue stiffens when you pull it", es: "Por qué el tejido blando se endurece al estirarlo", de: "Warum weiches Gewebe beim Dehnen steifer wird" },
    lead: { en: "Pull your earlobe: easy at first, then it stops.", es: "Tira del lóbulo de tu oreja: al principio cede, después se detiene.", de: "Ziehen Sie am Ohrläppchen: erst leicht, dann ist Schluss." },
    body: {
      en: ["Metal stretches in proportion to force. Tissue does not. Its fibres are wavy at rest, and only pull once they have straightened. This is **hyperelasticity**.", "Direction matters too. Heart muscle is far stiffer **along** its fibres than across them.", "Tissue also loses some energy in each cycle, because fluid moves inside it. That is the gap between the loading and unloading curves."],
      es: ["El metal se estira en proporción a la fuerza. El tejido no. En reposo sus fibras están onduladas, y solo tiran cuando ya se enderezaron. Eso es la **hiperelasticidad**.", "La dirección también importa. El músculo cardíaco es mucho más rígido **a lo largo** de sus fibras que a través de ellas.", "Además, el tejido pierde algo de energía en cada ciclo porque hay fluido que se mueve en su interior. Esa es la distancia entre las curvas de carga y descarga."],
      de: ["Metall dehnt sich proportional zur Kraft. Gewebe nicht. Seine Fasern sind in Ruhe gewellt und ziehen erst, wenn sie gestreckt sind. Das ist **Hyperelastizität**.", "Auch die Richtung zählt. Herzmuskel ist **entlang** seiner Fasern viel steifer als quer dazu.", "Außerdem verliert Gewebe in jedem Zyklus etwas Energie, weil sich Flüssigkeit darin bewegt. Das ist der Abstand zwischen Be- und Entlastungskurve."],
    },
    question: {
      prompt: { en: "Two strips of heart muscle are stretched equally. One is cut along the fibres. Which one carries more stress?", es: "Dos tiras de músculo cardíaco se estiran lo mismo. Una se cortó a lo largo de las fibras. ¿Cuál soporta más esfuerzo?", de: "Zwei Streifen Herzmuskel werden gleich gedehnt. Einer wurde entlang der Fasern geschnitten. Welcher trägt mehr Spannung?" },
      options: { en: ["The one cut across the fibres", "Both the same", "The one cut along the fibres"], es: ["La cortada a través de las fibras", "Las dos lo mismo", "La cortada a lo largo de las fibras"], de: ["Der quer zu den Fasern geschnittene", "Beide gleich viel", "Der entlang der Fasern geschnittene"] },
      answer: 2,
      why: { en: "Along the fibres, collagen and muscle are pulled directly and resist strongly.", es: "En la dirección de las fibras, el colágeno y el músculo se estiran directamente y resisten con fuerza.", de: "Entlang der Fasern werden Kollagen und Muskel direkt gezogen und leisten starken Widerstand." },
    },
    scenario: { patch: { fiber: 0, viscosity: 8 } },
  },
  {
    id: "wall-stress", discipline: "bio", level: 2, minutes: 9, experiment: "wall",
    title: { en: "Wall stress: Laplace against finite elements", es: "Esfuerzo en la pared: Laplace contra elementos finitos", de: "Wandspannung: Laplace gegen Finite Elemente" },
    lead: { en: "A one-line formula gives the average. The mesh shows where it breaks.", es: "Una fórmula de una línea da el promedio. La malla muestra dónde se rompe.", de: "Eine einzeilige Formel gibt den Mittelwert. Das Netz zeigt, wo es bricht." },
    body: {
      en: ["Cutting a pressurised tube in half gives **Laplace’s law**: mean hoop stress equals pressure times radius over thickness. It needs only equilibrium, so it holds for any material.", "It says nothing about the distribution. In a thick, stiffening wall the inner fibres stretch most, and the solver shows **stress concentrated at the endocardium**, well above the mean.", "The mesh is updated by Newton’s method with a follower load, and uses reduced integration of the volumetric term to stay reliable near incompressibility."],
      es: ["Al cortar por la mitad un tubo presurizado se obtiene la **ley de Laplace**: el esfuerzo circunferencial medio es presión por radio dividido por grosor. Solo necesita equilibrio, así que vale para cualquier material.", "No dice nada sobre la distribución. En una pared gruesa que se endurece, las fibras internas se estiran más, y el solver muestra **esfuerzo concentrado en el endocardio**, muy por encima del promedio.", "La malla se actualiza con el método de Newton y una carga que sigue a la superficie, e integra de forma reducida el término volumétrico para ser confiable cerca de la incompresibilidad."],
      de: ["Schneidet man ein Rohr unter Druck in der Mitte durch, folgt das **Laplace-Gesetz**: Die mittlere Umfangsspannung ist Druck mal Radius durch Dicke. Es braucht nur Gleichgewicht und gilt daher für jedes Material.", "Über die Verteilung sagt es nichts. In einer dicken, versteifenden Wand dehnen sich die inneren Fasern am meisten, und der Löser zeigt **Spannungsspitzen am Endokard**, deutlich über dem Mittelwert.", "Das Netz wird mit dem Newton-Verfahren und mitgehender Last aktualisiert. Der volumetrische Term wird reduziert integriert, damit die Lösung nahe der Inkompressibilität verlässlich bleibt."],
    },
    equation: String.raw`\bar\sigma_\theta=\frac{P\,r_i}{h},\qquad \nabla\cdot\boldsymbol\sigma=0,\quad \boldsymbol\sigma\,\mathbf n=-P\,\mathbf n\big|_{\Gamma_\mathrm{endo}}`,
    question: {
      prompt: { en: "Chronic hypertension thickens the ventricular wall. What does that achieve mechanically?", es: "La hipertensión crónica engrosa la pared del ventrículo. ¿Qué logra mecánicamente?", de: "Chronischer Bluthochdruck verdickt die Ventrikelwand. Was bewirkt das mechanisch?" },
      options: {
        en: ["It lowers cavity pressure", "It brings mean wall stress back down", "It makes filling easier"],
        es: ["Baja la presión de la cavidad", "Devuelve el esfuerzo medio a la baja", "Facilita el llenado"],
        de: ["Es senkt den Kammerdruck", "Es senkt die mittlere Wandspannung wieder", "Es erleichtert die Füllung"],
      },
      answer: 1,
      why: { en: "Pressure stays high, but a larger h divides it. The price is a stiffer chamber that fills with difficulty.", es: "La presión sigue alta, pero un h mayor la divide. El precio es una cámara más rígida que se llena con dificultad.", de: "Der Druck bleibt hoch, aber ein größeres h teilt ihn. Der Preis ist eine steifere Kammer, die sich schlechter füllt." },
    },
    scenario: { patch: { load: 10, modulus: 50 } },
  },
  {
    id: "pinn", discipline: "bio", level: 3, minutes: 12, experiment: "pinn",
    title: { en: "Physics as a regulariser", es: "La física como regularizador", de: "Physik als Regularisierer" },
    lead: { en: "Fourteen noisy points and one differential equation give you stiffness.", es: "Catorce puntos con ruido y una ecuación diferencial entregan la rigidez.", de: "Vierzehn verrauschte Punkte und eine Differentialgleichung ergeben die Steifigkeit." },
    body: {
      en: ["Tagged MRI gives displacements, not stress. A **physics-informed network** represents u(r) and is trained to match the data while making the residual of the equilibrium equation small.", "λ behaves as in compressed sensing. If it is too large the network satisfies the equation but not the data, since any amplitude solves a homogeneous ODE. That failure is easy to miss, because the physics loss looks excellent.", "Stiffness then follows from integrated equilibrium, which only needs the first derivative. Here the network trains in your browser with exact derivatives, and the estimate comes with a known truth of comparison."],
      es: ["La resonancia con marcado entrega desplazamientos, no esfuerzos. Una **red informada por física** representa u(r) y se entrena para calzar con los datos manteniendo pequeño el residuo de la ecuación de equilibrio.", "λ se comporta como en compressed sensing. Si es demasiado grande, la red cumple la ecuación pero no los datos, porque cualquier amplitud resuelve una EDO homogénea. Esa falla es fácil de pasar por alto, ya que la pérdida física se ve excelente.", "La rigidez sale después del equilibrio integrado, que solo necesita la primera derivada. Aquí la red se entrena en tu navegador con derivadas exactas, y puedes comparar la estimación con el valor real conocido."],
      de: ["Tagging-MRT liefert Verschiebungen, keine Spannungen. Ein **physikinformiertes Netz** stellt u(r) dar und wird so trainiert, dass es zu den Daten passt und das Residuum der Gleichgewichtsgleichung klein bleibt.", "λ verhält sich wie beim Compressed Sensing. Ist es zu groß, erfüllt das Netz die Gleichung, aber nicht die Daten, denn jede Amplitude löst eine homogene DGL. Dieser Fehler ist leicht zu übersehen, weil der Physikverlust hervorragend aussieht.", "Die Steifigkeit folgt aus dem integrierten Gleichgewicht, das nur die erste Ableitung braucht. Hier trainiert das Netz in Ihrem Browser mit exakten Ableitungen, und die Schätzung lässt sich mit dem bekannten wahren Wert vergleichen."],
    },
    equation: String.raw`\mathcal L(\theta)=\frac1n\sum_i|u_\theta(r_i)-u_i|^2+\lambda\int\Big|u_\theta''+\frac{u_\theta'}r-\frac{u_\theta}{r^2}\Big|^2dr,\qquad p=\int\frac{\sigma_\theta-\sigma_r}{r}dr`,
    question: {
      prompt: { en: "Physics loss is 10⁻⁹ but the stiffness is three times too high. What is the likely cause?", es: "La pérdida física es 10⁻⁹ pero la rigidez sale tres veces mayor. ¿Cuál es la causa probable?", de: "Der Physikverlust ist 10⁻⁹, die Steifigkeit aber dreimal zu hoch. Was ist die wahrscheinliche Ursache?" },
      options: {
        en: ["λ is too large and the data are ignored", "The network has too few neurons", "The learning rate is too small"],
        es: ["λ es demasiado grande y se ignoran los datos", "La red tiene muy pocas neuronas", "La tasa de aprendizaje es muy baja"],
        de: ["λ ist zu groß, die Daten werden ignoriert", "Das Netz hat zu wenige Neuronen", "Die Lernrate ist zu klein"],
      },
      answer: 0,
      why: { en: "A nearly flat field solves the equation with tiny displacement. Small displacement under the same pressure means apparent stiffness.", es: "Un campo casi plano resuelve la ecuación con desplazamientos mínimos. Poco desplazamiento con la misma presión se lee como rigidez.", de: "Ein fast flaches Feld löst die Gleichung mit winziger Verschiebung. Geringe Verschiebung bei gleichem Druck wirkt wie Steifigkeit." },
    },
    scenario: { patch: { logLambda: 1 }, viewMode: "secondary" },
  },
];
