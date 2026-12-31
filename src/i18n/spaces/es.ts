import type { SpacesDictionary } from "./en";

export const spacesEs: SpacesDictionary = {
  nav: { home: "Inicio", guides: "Guías", visit: "Mi consulta", account: "Cuenta", switch: "Cambiar de espacio", practise: "Practicar" },
  backTo: (p) => `Volver a ${p}`, undo: "Deshacer", back: "Atrás", continue: "Continuar", close: "Cerrar", notNow: "Ahora no", simulated: "Simulado",
  welcome: {
    title: "Medicina a tu nivel, con simulaciones que puedes mover",
    body: "Un espacio para pacientes, otro para estudiantes, otro para clínicos y otro para investigadores. Eliges el tuyo antes de empezar.",
    create: "Crear mi cuenta", signIn: "Ya tengo cuenta", guest: "Probar sin cuenta",
    urgent: "¿Es una emergencia?", call: (n) => `Llama al ${n}`, hero: "Imagen simulada de un cerebro que se forma onda por onda desde el espacio-k",
  },
  account: {
    backTitle: "Hola de nuevo", backBody: "Elige cómo entraste la última vez. Vuelven tus espacios y tus datos de este dispositivo.", missing: (p) => `No hay una cuenta para «${p}» en este dispositivo.`, title: "Crea tu cuenta", body: "Tu cuenta guarda tu espacio y tu plan.",
    google: "Continuar con Google", apple: "Continuar con Apple", email: "Continuar con correo", name: "¿Cómo te llamamos?", namePlaceholder: "Opcional",
    notice: "Prototipo: el ingreso es simulado. No pide contraseña ni envía datos.", guest: "Probar sin cuenta",
  },
  space: {
    title: "¿Cómo vas a usar PhasorA?", body: "Cada espacio tiene sus herramientas, su lenguaje y sus reglas de seguridad. Puedes cambiar después.", can: "En este espacio", choose: "Elegir este espacio", free: "Probarlo",
    attest: "Trabajo o me formo en salud, y no ingresaré datos que identifiquen a un paciente.",
    items: {
      patient: { name: "Paciente", line: "Para ti o alguien a quien cuidas", picture: "El mismo examen, quieto y en movimiento", can: ["Ensayar una resonancia", "Leer guías en lenguaje simple", "Preparar una hoja para tu consulta"] },
      student: { name: "Estudiante", line: "Salud e ingeniería", picture: "¿Qué falló en esta imagen?", can: ["Encontrar la falla en una imagen", "Aprender con 12 lecciones interactivas", "Usar el Laboratorio y exportar código"] },
      clinician: { name: "Clínico", line: "Profesionales de la salud", picture: "Una respiración de un pulmón dañado", can: ["Ordenar un caso y armar su diferencial", "Revisar exámenes e imágenes", "Ajustar un ventilador en un pulmón simulado"] },
      researcher: { name: "Investigador", line: "Posgrado y grupos de investigación", picture: "Un barrido de parámetros, calculado aquí", can: ["Plantear una predicción y ponerla a prueba", "Llevar un cuaderno de experimentos", "Medir modelos con PhasorA-Bench"] },
    },
  },
  plan: {
    title: { patient: "Empieza gratis", student: "Un plan para estudiar", clinician: "Un plan para el trabajo clínico", researcher: "Un plan para investigar" },
    body: "Pruébalo 14 días sin tarjeta. El aviso de emergencia y las guías para pacientes siempre son gratis.",
    monthly: "Mensual", yearly: "Anual", yearlyHint: "2 meses gratis", month: "al mes", year: "al año", billed: (v) => `${v} una vez al año`, free: "Gratis", trial: "Probar 14 días gratis", trialNote: (d) => `${d} días gratis, sin tarjeta. Después decides.`, pay: "Suscribirme", stayFree: "Seguir gratis", look: "Solo mirar", save: (n) => `Ahorra ${n} %`,
    seats: (n) => `${n} personas`, all: "Ver todos los planes", fewer: "Ver menos planes", best: "Para ti", taxes: "Precios de prueba en pesos chilenos, IVA incluido. Pueden cambiar antes del lanzamiento.", current: "Tu plan",
    plans: {
      free: { name: "Paciente", who: "Para entender y prepararte", features: ["Guías en lenguaje simple", "Ensayo de resonancia", "Abre y ordena tus exámenes", "Hoja para la consulta", "Aviso de emergencia"] },
      patient_plus: { name: "Paciente Plus", who: "Para seguir tu historia en el tiempo", features: ["Todo lo de Paciente", "Guarda conversaciones y datos del reloj en tu dispositivo", "Una hoja por familiar", "Descarga tus hojas"] },
      student: { name: "Estudiante", who: "Para aprender haciendo", features: ["Desafíos de fallas", "12 lecciones con preguntas", "Laboratorio completo", "Código para exportar"] },
      clinician: { name: "Clínico", who: "Un asistente para tu trabajo", features: ["Diferencial, notas e interconsultas", "Lectura asistida de exámenes", "12 calculadoras con fuente", "Casos simulados y evidencia"] },
      researcher: { name: "Investigador", who: "Para poner a prueba hipótesis", features: ["Mesa de experimentos y cuaderno", "Barridos de parámetros", "Código reproducible", "PhasorA-Bench"] },
      academic: { name: "Académico", who: "Estudiante e Investigador juntos", features: ["Todo lo de Estudiante", "Todo lo de Investigador"] },
      lab: { name: "Laboratorio", who: "Para un grupo de investigación", features: ["Investigador para 5 personas", "Una sola cuenta de cobro"] },
    },
  },
  pay: {
    title: "Confirma tu suscripción", body: "Revisa el plan antes de pagar.", method: "Medio de pago", mercado: "Mercado Pago", appstore: "App Store", play: "Google Play",
    code: "Código de fundador", codeHint: "Para la demostración, usa FUNDADOR", codeOk: (m) => `${m} meses gratis`, codeBad: "Ese código no existe", apply: "Aplicar", today: "Hoy", then: "Después",
    confirm: "Simular el pago", notice: "Prototipo: no se cobra nada ni se pide una tarjeta.", renews: "Se renueva sola. Puedes cancelar cuando quieras.",
  },
  ready: { title: (n) => (n ? `Todo listo, ${n}` : "Todo listo"), trial: (d) => `Tu prueba dura hasta el ${d}. No se te cobrará.`, paid: "Tu suscripción quedó activa en este prototipo. No se cobró nada.", founder: (d) => `Tu acceso de fundador dura hasta el ${d}.`, enter: (s) => `Abrir ${s}`,
    first: { patient: "Parte ensayando tu examen.", student: "Parte buscando la falla de una imagen.", clinician: "Parte escribiendo un caso, sin nombres.", researcher: "Parte poniendo a prueba una predicción." } },
  gate: { account: "Crea una cuenta para seguir", accountBody: "La actividad del inicio está abierta para todos. El resto de este espacio necesita una cuenta.", plan: (s) => `Esto es parte del espacio ${s}`, planBody: "Pruébalo 14 días, sin tarjeta.", see: "Ver planes", create: "Crear mi cuenta" },
  me: { stop: "Cancelar plan", stopAsk: "Vuelves ahora al plan gratis. Tus datos siguen en este dispositivo.", stopYes: "Sí, cancelar", keepPlan: "Mantener mi plan", stopped: "Plan cancelado. Quedaste en el plan gratis.", signOutNote: "Si cierras sesión, te esperan aquí para cuando vuelvas.", title: "Tu cuenta", guest: "Sin cuenta", via: { google: "Cuenta de Google, simulada", apple: "Cuenta de Apple, simulada", email: "Cuenta con correo, simulada", guest: "Nada queda guardado a tu nombre" }, plan: "Plan", trialUntil: (d) => `Gratis hasta el ${d}`, renewal: "Activo, sin cobro real", change: "Cambiar de plan", spaces: "Espacios", enter: "Abrir", unlock: "Desbloquear", language: "Idioma", country: "País para los números de emergencia", data: "Tus datos", dataBody: "Todo queda en este dispositivo. Si lo borras, no se puede recuperar.", erase: "Borrar mis datos", eraseAsk: "¿Borrar tu cuenta, conversaciones, hojas y avance de este dispositivo?", eraseYes: "Sí, borrar todo", signOut: "Cerrar sesión", cancel: "Cancelar" },
  ask: { label: "Preguntar en el chat", send: "Preguntar" },
  patient: {
    hello: (n) => (n ? `Hola, ${n}` : "Hola"), intro: "¿Qué quieres preparar hoy?",
    rehearse: "Ensaya tu resonancia", rehearseBody: "En el resonador debes quedarte muy quieto. Mantén presionado el círculo 15 segundos sin moverte y mira cómo saldría tu imagen.",
    pad: "Mantén presionado", padHold: "No te muevas", padIn: "Inhala", padOut: "Exhala lento", padAgain: "Repetir", left: (s) => `${s} s`, sound: "Escuchar el ruido", soundOff: "Detener el ruido", soundNote: "Es una imitación. El equipo real suena mucho más fuerte, por eso te dan protección para los oídos.",
    moved: "Con movimiento", still: "Sin moverse", result: (mm) => `Te moviste cerca de ${mm} mm`, sharp: "La imagen sale nítida. Esto es lo que el equipo necesita.", some: "Empiezan a verse dobles. Quizás todavía sirva.", blurred: "Se ven dobles, y quizás tengan que repetir el examen.", slider: "O mueve tú la cabeza", image: "Imagen simulada de un cerebro",
    visit: "Prepara tu consulta", visitBody: "Anota qué te pasa y qué quieres preguntar. Te llevas una sola hoja.", visitOpen: "Completar mi hoja",
    urgent: "¿Es una emergencia?", urgentBody: "No esperes una respuesta aquí.", guides: "Guías", allGuides: "Ver todas las guías", ask: "Escribe tu pregunta con tus palabras", askAbout: "Preguntar sobre esto",
  },
  guides: { title: "Guías", body: "Explicaciones cortas, cada una con su fuente.", search: "Busca un examen o una palabra", none: "Ninguna guía menciona eso. Puedes preguntar en el chat.", askChat: "Preguntar en el chat" },
  visit: { removed: (n) => `Hoja de ${n} borrada`, title: "Mi consulta", body: "Una hoja para llevar a tu hora médica.", me: "Yo", add: "Agregar persona", name: "Nombre o parentesco", save: "Agregar", remove: "Quitar", memory: "Esta hoja se pierde al cerrar la app.", kept: "Guardada solo en este dispositivo.", unlock: "Guardar y agregar familiares" },
  student: {
    hello: (n) => (n ? `Te toca, ${n}` : "Te toca"), challenge: "¿Qué falló en este examen?", body: "Mira la imagen y elige. Después el simulador la repara.", question: "La falla es", right: "Correcto", wrong: (f) => `Era: ${f}`, asked: "Como se adquirió", repaired: "Reparada", next: "Otra imagen", lab: "Abrir en el Laboratorio",
    score: (a, n) => `${a} de ${n} correctas`, streak: (n) => `${n} seguidas`, path: "Tus lecciones", pathBody: "Cada una tiene algo para mover y una pregunta al final.", continue: "Continuar", done: "Completada", ask: "Pregunta por un concepto o pide una simulación", loading: "Cargando la imagen…",
    why: {
      aliasing: "Se midieron muy pocos datos. Lo que falta aparece como pliegues o rayas sobre la imagen.", motion: "El paciente se movió. Las partes medidas en distintos momentos ya no calzan y aparecen dobles.", noise: "Muy pocos promedios. Un grano aleatorio tapa el detalle.", flip: "El ángulo de inclinación era incorrecto, así que los tejidos dan otra señal y otro contraste.", te: "El tiempo de eco era incorrecto, así que se pierde contraste o señal.",
      lambda_high: "Demasiada regularización. La imagen queda lisa, como pintada, y desaparece el detalle fino.", lambda_low: "Muy poca regularización. Quedan el ruido y los artefactos del submuestreo.", matrix: "La matriz era muy gruesa. Cada píxel cubre demasiado tejido y los bordes se ven borrosos o en bloques.", none: "No había nada malo. Reconocer un buen examen también cuenta.",
    },
  },
  clinician: {
    hello: (n) => (n ? `Mesa de casos, ${n}` : "Mesa de casos"), body: "Cambia un ajuste y compáralo con el punto de partida. Fisiología simulada, no un paciente.",
    cases: { lung: { tab: "Ventilación", question: "Pulmón dañado: ¿cuánto estira cada respiración la parte que sigue abierta?" }, heart: { tab: "Corazón", question: "Corazón débil: ¿qué cambia con la contractilidad y qué con el llenado?" }, field: { tab: "Resonancia a bajo campo", question: "A 0,55 T, ¿cuánto tiempo de examen cuesta recuperar el contraste?" } },
    start: "Inicio", now: "Ahora", reset: "Volver al inicio", reading: "Lo que dicen las reglas físicas", none: "Ninguna regla se activa con estos valores.", evidence: "Evidencia", limits: "Límites", lab: "Abrir en el Laboratorio", ask: "Haz una pregunta clínica o técnica, sin datos identificables", severity: "Pulmón abierto", severities: ["Sano", "Moderado", "Grave"], notice: "No sirve para decidir tratamientos.",
  },
  researcher: {
    cleared: "Cuaderno vaciado", hello: (n) => (n ? `Mesa de experimentos, ${n}` : "Mesa de experimentos"), body: "Di qué esperas antes de mirar el resultado.", system: "Sistema", parameter: "Si aumento", metric: "entonces", predict: "va a", up: "Subir", down: "Bajar", same: "Seguir igual", run: "Ponerlo a prueba", running: "Simulando…", held: "El simulador coincide", failed: "El simulador lo contradice", end: "Del valor más bajo al más alto",
    notebook: "Cuaderno", empty: "Aquí quedarán tus experimentos, hayas acertado o no.", cols: ["Experimento", "Predicción", "Resultado", ""], csv: "Descargar CSV", clear: "Vaciar", bench: "PhasorA-Bench", benchBody: "De 88 exámenes con falla, cuántos repara", benchRows: ["Adivinar al azar", "Siempre los mismos dos cambios", "Reglas estadísticas"], benchOpen: "Abrir el benchmark", ask: "Describe el artefacto, la hipótesis o el experimento", hint: "Fantomas digitales y física simplificada: evidencia sobre el modelo, no sobre pacientes.", lab: "Abrir en el Laboratorio",
  },
};
