import type { Localized } from "../i18n";
import type { ReconMethod } from "../engines/mri/types";
import type { AppState, Discipline, Level, Params } from "../store/types";

export interface Application {
  id: string;
  discipline: Discipline;
  title: Localized;
  problem: Localized;
  approach: Localized;
  limits: Localized;
  evidence: { label: string; url: string }[];
  scenario: { patch: Partial<Params[Discipline]>; method?: ReconMethod; viewMode?: AppState["viewMode"]; level?: Level };
}

const doi = (label: string, id: string) => ({ label, url: `https://doi.org/${id}` });

export const APPLICATIONS: Application[] = [
  {
    id: "accessible-mri", discipline: "mri",
    title: { en: "Accessible 0.55 T brain MRI", es: "Resonancia cerebral accesible a 0,55 T", de: "Zugängliche Hirn-MRT bei 0,55 T" },
    problem: { en: "Scanners of 1.5 and 3 T are expensive to buy, install and cool, so many regions have few of them. A 0.55 T magnet is cheaper and heats metal implants less, but gives about a third of the signal.", es: "Los resonadores de 1,5 y 3 T son caros de comprar, instalar y enfriar, así que muchas regiones tienen pocos. Un imán de 0,55 T cuesta menos y calienta menos los implantes metálicos, pero entrega cerca de un tercio de la señal.", de: "Geräte mit 1,5 und 3 T sind teuer in Anschaffung, Einbau und Kühlung, deshalb gibt es in vielen Regionen nur wenige. Ein 0,55-T-Magnet ist günstiger und erwärmt Metallimplantate weniger, liefert aber nur etwa ein Drittel des Signals." },
    approach: { en: "Shorter T1 at low field, averaging and learned reconstruction recover part of the loss. The scenario starts noisy: decide how to spend the scan time.", es: "El T1 más corto a bajo campo, los promedios y la reconstrucción aprendida recuperan parte de lo perdido. El escenario parte con ruido: decide en qué gastar el tiempo de examen.", de: "Kürzeres T1 bei niedrigem Feld, Mittelungen und gelernte Rekonstruktion holen einen Teil zurück. Das Szenario startet verrauscht: Entscheiden Sie, wofür die Messzeit genutzt wird." },
    limits: { en: "One receive coil, perfect field homogeneity and a digital phantom. Real 0.55 T scans also face larger concomitant-field effects.", es: "Una sola bobina receptora, campo perfectamente homogéneo y un fantoma digital. Un examen real a 0,55 T además enfrenta campos concomitantes mayores.", de: "Eine Empfangsspule, perfekt homogenes Feld und ein digitales Phantom. Reale 0,55-T-Messungen haben zusätzlich stärkere Begleitfelder." },
    evidence: [doi("Campbell-Washburn et al., Radiology 2019", "10.1148/radiol.2019190452"), doi("O’Reilly & Webb, MRM 2022", "10.1002/mrm.29009")],
    scenario: { patch: { b0: 0.55, r: 3, trajectory: "poisson", averages: 1, slice: 4, lambda: 0.006 }, method: "zf" },
  },
  {
    id: "free-breathing", discipline: "mri",
    title: { en: "Free-breathing cardiac MRI", es: "Resonancia cardíaca en respiración libre", de: "Herz-MRT bei freier Atmung" },
    problem: { en: "Cardiac protocols ask for repeated breath-holds. Children, and patients with heart failure or breathlessness, often cannot hold them, and the heart shifts by one or two centimetres with each breath.", es: "Los protocolos cardíacos piden apneas repetidas. Los niños y los pacientes con insuficiencia cardíaca o disnea a menudo no pueden sostenerlas, y el corazón se desplaza uno o dos centímetros con cada respiración.", de: "Herzprotokolle verlangen wiederholtes Luftanhalten. Kinder und Menschen mit Herzschwäche oder Atemnot schaffen das oft nicht, und das Herz verschiebt sich mit jedem Atemzug um ein bis zwei Zentimeter." },
    approach: { en: "Read the motion from the data, then discard inconsistent samples (gating) or warp every sample back (non-rigid correction). Turn the correction on and compare the efficiency of both.", es: "Leer el movimiento desde los propios datos y después descartar las muestras inconsistentes (gating) o deformar cada una de vuelta (corrección no rígida). Activa la corrección y compara la eficiencia de ambas.", de: "Die Bewegung aus den Daten ablesen und dann widersprüchliche Werte verwerfen (Gating) oder jeden Wert zurückverformen (nichtstarre Korrektur). Schalten Sie die Korrektur ein und vergleichen Sie die Effizienz." },
    limits: { en: "A two-dimensional slice with a motion model known up to a 6 % error. In practice, through-plane motion and arrhythmia make it harder.", es: "Un corte bidimensional con un modelo de movimiento conocido salvo un error del 6 %. En la práctica, el movimiento fuera del plano y las arritmias lo complican.", de: "Eine zweidimensionale Schicht mit bis auf 6 % bekanntem Bewegungsmodell. In der Praxis erschweren Bewegung aus der Ebene und Arrhythmien die Aufgabe." },
    evidence: [doi("Whole-heart angiography at 0.55 T, MRM 2025", "10.1002/mrm.30316"), doi("Free-breathing cardiac MRI at 0.55 T, Front. Cardiovasc. Med. 2025", "10.3389/fcvm.2025.1572318")],
    scenario: { patch: { anatomy: "cardiac", sequence: "bssfp", tr: 4, flip: 60, slice: 8, r: 3, trajectory: "radial", motion: "respiratory", motionAmp: 14, correction: "off", lambda: 0.003 }, method: "cs" },
  },
  {
    id: "motor-bci", discipline: "neuro",
    title: { en: "Motor-intent brain–computer interface", es: "Interfaz cerebro–computador de intención motora", de: "Gehirn-Computer-Schnittstelle für Bewegungsabsicht" },
    problem: { en: "People with paralysis can still plan movement, but the command does not reach the muscles. Reading it from the scalp is safe and cheap; eye and muscle artefacts are many times larger than the signal.", es: "Las personas con parálisis pueden planificar movimientos, pero la orden no llega a los músculos. Leerla desde el cuero cabelludo es seguro y barato; los artefactos de ojos y músculos son muchas veces mayores que la señal.", de: "Menschen mit Lähmung können Bewegungen weiterhin planen, doch der Befehl erreicht die Muskeln nicht. Das Ablesen an der Kopfhaut ist sicher und günstig, aber Augen- und Muskelartefakte sind um ein Vielfaches größer als das Signal." },
    approach: { en: "Filter, separate artefacts with ICA and decode the drop in mu and beta power. The scenario is a noisy recording with 60 Hz settings in a 50 Hz country: repair it.", es: "Filtrar, separar los artefactos con ICA y decodificar la caída de potencia mu y beta. El escenario es un registro ruidoso con ajustes de 60 Hz en un país de 50 Hz: repáralo.", de: "Filtern, Artefakte mit ICA trennen und den Abfall der Mu- und Beta-Leistung dekodieren. Das Szenario ist eine verrauschte Aufnahme mit 60-Hz-Einstellung in einem 50-Hz-Land: Reparieren Sie sie." },
    limits: { en: "Scalp EEG gives a few choices, not continuous speech. The record results for handwriting and speech come from electrodes implanted in cortex.", es: "El EEG de superficie permite elegir entre pocas opciones, no hablar de corrido. Los récords de escritura y habla vienen de electrodos implantados en la corteza.", de: "Kopfhaut-EEG erlaubt wenige Auswahlmöglichkeiten, keine fortlaufende Sprache. Die Rekorde für Handschrift und Sprache stammen von in den Kortex implantierten Elektroden." },
    evidence: [doi("Pfurtscheller & Lopes da Silva, Clin. Neurophysiol. 1999", "10.1016/S1388-2457(99)00141-8"), doi("Willett et al., speech neuroprosthesis, Nature 2023", "10.1038/s41586-023-06377-x")],
    scenario: { patch: { intent: "right", erd: 0.65, eog: 130, emg: 16, notch: 60, highCut: 60, ica: false } },
  },
  {
    id: "digital-twin", discipline: "bio",
    title: { en: "Cardiac digital twin with a PINN", es: "Gemelo digital cardíaco con una PINN", de: "Digitaler Zwilling des Herzens mit einem PINN" },
    problem: { en: "Myocardial stiffness predicts heart failure with preserved ejection fraction, but measuring it directly needs a catheter. Imaging only sees how the wall moves.", es: "La rigidez del miocardio ayuda a entender la insuficiencia cardíaca con fracción de eyección preservada, pero medirla directamente exige un catéter. Las imágenes solo ven cómo se mueve la pared.", de: "Die Steifigkeit des Myokards hilft, Herzschwäche mit erhaltener Ejektionsfraktion zu verstehen, doch die direkte Messung braucht einen Katheter. Bildgebung sieht nur, wie sich die Wand bewegt." },
    approach: { en: "A physics-informed network fits noisy wall displacement and obeys equilibrium, and the stiffness that explains the motion follows. Try to recover the true value.", es: "Una red informada por física ajusta el desplazamiento ruidoso de la pared y respeta el equilibrio; de ahí sale la rigidez que explica el movimiento. Intenta recuperar el valor real.", de: "Ein physikinformiertes Netz passt sich verrauschten Wandverschiebungen an und erfüllt das Gleichgewicht. Daraus folgt die Steifigkeit, die die Bewegung erklärt. Versuchen Sie, den wahren Wert zu finden." },
    limits: { en: "The inverse problem uses a linear, axisymmetric wall with known pressure. A clinical twin needs 3D anatomy, active tension and uncertainty estimates.", es: "El problema inverso usa una pared lineal, axisimétrica y con presión conocida. Un gemelo clínico necesita anatomía 3D, tensión activa y estimación de incertidumbre.", de: "Das inverse Problem nutzt eine lineare, axialsymmetrische Wand mit bekanntem Druck. Ein klinischer Zwilling braucht 3D-Anatomie, aktive Spannung und Unsicherheitsschätzungen." },
    evidence: [doi("Raissi et al., J. Comput. Phys. 2019", "10.1016/j.jcp.2018.10.045"), { label: "Ruiz Herrera et al., fibre orientation with PINNs, 2022", url: "https://arxiv.org/abs/2201.12362" }, doi("Holzapfel & Ogden, Phil. Trans. A 2009", "10.1098/rsta.2009.0091")],
    scenario: { patch: { organ: "heart", modulus: 95, load: 3, preload: 14, logLambda: 1.5 }, viewMode: "secondary" },
  },
  {
    id: "ventilation", discipline: "bio",
    title: { en: "Personalised lung-protective ventilation", es: "Ventilación pulmonar protectora y personalizada", de: "Personalisierte lungenprotektive Beatmung" },
    problem: { en: "In acute respiratory distress syndrome only part of the lung stays open. A breath that is normal for a healthy lung over-stretches that part.", es: "En el síndrome de distrés respiratorio agudo solo una parte del pulmón sigue abierta. Una respiración normal para un pulmón sano sobreestira esa parte.", de: "Beim akuten Atemnotsyndrom bleibt nur ein Teil der Lunge offen. Ein für gesunde Lungen normaler Atemzug überdehnt diesen Teil." },
    approach: { en: "Scale the breath to the open lung: watch driving pressure, strain and mechanical power while adjusting tidal volume, PEEP and rate.", es: "Ajustar la respiración al pulmón abierto: observa la presión de conducción, la deformación y la potencia mecánica mientras cambias volumen corriente, PEEP y frecuencia.", de: "Den Atemzug an die offene Lunge anpassen: Beobachten Sie Driving Pressure, Dehnung und mechanische Leistung, während Sie Tidalvolumen, PEEP und Frequenz ändern." },
    limits: { en: "One compartment and a fixed open volume: PEEP does not recruit collapsed lung here. No gas exchange. Not for treatment decisions.", es: "Un solo compartimento y un volumen abierto fijo: aquí la PEEP no recluta pulmón colapsado. No hay intercambio gaseoso. No sirve para decidir tratamientos.", de: "Ein Kompartiment und ein festes offenes Volumen: PEEP rekrutiert hier keine kollabierte Lunge. Kein Gasaustausch. Nicht für Therapieentscheidungen." },
    evidence: [doi("Amato et al., NEJM 2015", "10.1056/NEJMsa1410639"), doi("Gattinoni et al., Intensive Care Med. 2016", "10.1007/s00134-016-4505-2"), doi("Avilés-Rojas & Hurtado, Front. Physiol. 2022", "10.3389/fphys.2022.984286")],
    scenario: { patch: { organ: "lung", modulus: 15, vt: 10, peep: 8, rr: 22, aeration: 0.35 } },
  },
];
