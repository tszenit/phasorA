import type { SpacesDictionary } from "./en";

export const spacesEs: SpacesDictionary = {
  nav: { assistant: "Asistente clínico", experiments: "Experimentos", skills: "Especialidades", memory: "Memoria", guides: "Guías", visit: "Mi consulta", account: "Cuenta", switch: "Cambiar de espacio", practise: "Practicar", detail: "Detalle", simple: "Simple", full: "Completo" },
  backTo: (p) => `Volver a ${p}`, undo: "Deshacer", back: "Atrás", close: "Cerrar", simulated: "Simulado",
  welcome: {
    title: "Una IA para todo, especialista en medicina",
    body: "Pregunta lo que necesites. En salud revisa señales de alarma, muestra sus fuentes y te dice cuándo ver a un profesional.",
    create: "Crear mi cuenta", signIn: "Ya tengo cuenta", guest: "Probar sin cuenta",
    urgent: "¿Es una emergencia?", call: (n) => `Llama al ${n}`,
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
      patient: { name: "Paciente", line: "Para ti o alguien a quien cuidas", picture: "Pregunta de todo y prepara tus consultas", can: ["Conversar de cualquier tema, con memoria que tú controlas", "Entender síntomas, exámenes e informes", "Preparar una hoja para tu consulta"] },
      student: { name: "Estudiante", line: "Salud e ingeniería", picture: "Entiende, practica y ponte a prueba", can: ["Explicaciones, cuestionarios y planes de estudio", "12 lecciones interactivas", "Un Laboratorio para simular y exportar código"] },
      clinician: { name: "Clínico", line: "Profesionales de la salud", picture: "Un caso en orden, con sus fuentes", can: ["Ordenar un caso y armar su diferencial", "Revisar exámenes y redactar notas", "12 calculadoras con su fuente"] },
      researcher: { name: "Investigador", line: "Posgrado y grupos de investigación", picture: "De la hipótesis al experimento", can: ["Buscar literatura y revisar supuestos", "Poner a prueba predicciones con simulaciones", "Llevar un cuaderno y exportar código"] },
    },
  },
  plan: {
    title: { patient: "Empieza gratis", student: "Un plan para estudiar", clinician: "Un plan para el trabajo clínico", researcher: "Un plan para investigar" },
    body: "Pruébalo 14 días sin tarjeta. El aviso de emergencia y las guías para pacientes siempre son gratis.",
    monthly: "Mensual", yearly: "Anual", yearlyHint: "2 meses gratis", month: "al mes", year: "al año", billed: (v) => `${v} una vez al año`, free: "Gratis", trial: "Probar 14 días gratis", pay: "Suscribirme", stayFree: "Seguir gratis", look: "Solo mirar", save: (n) => `Ahorra ${n} %`,
    seats: (n) => `${n} personas`, all: "Ver todos los planes", fewer: "Ver menos planes", best: "Para ti", taxes: "Precios de prueba en pesos chilenos, IVA incluido. Pueden cambiar antes del lanzamiento.", current: "Tu plan",
    plans: {
      free: { name: "Paciente", who: "Para entender y prepararte", features: ["Chat con memoria en tu dispositivo", "Abre y ordena tus exámenes", "Guías en lenguaje simple", "Hoja para la consulta", "Aviso de emergencia"] },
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
    first: { patient: "Haz tu primera pregunta, de salud o de lo que sea.", student: "Pide una explicación, un cuestionario o un plan de estudio.", clinician: "Escribe un caso, sin nombres, o haz una pregunta.", researcher: "Haz una pregunta o describe tu experimento." } },
  gate: { account: "Crea una cuenta para seguir", accountBody: "Puedes mirar el chat sin cuenta. Para escribir en este espacio necesitas una.", plan: (s) => `Esto es parte del espacio ${s}`, planBody: "Pruébalo 14 días, sin tarjeta.", see: "Ver planes", create: "Crear mi cuenta" },
  me: { stop: "Cancelar plan", stopAsk: "Vuelves ahora al plan gratis. Tus datos siguen en este dispositivo.", stopYes: "Sí, cancelar", keepPlan: "Mantener mi plan", stopped: "Plan cancelado. Quedaste en el plan gratis.", signOutNote: "Si cierras sesión, te esperan aquí para cuando vuelvas.", title: "Tu cuenta", guest: "Sin cuenta", via: { google: "Cuenta de Google, simulada", apple: "Cuenta de Apple, simulada", email: "Cuenta con correo, simulada", guest: "Nada queda guardado a tu nombre" }, plan: "Plan", trialUntil: (d) => `Gratis hasta el ${d}`, renewal: "Activo, sin cobro real", change: "Cambiar de plan", spaces: "Espacios", enter: "Abrir", unlock: "Desbloquear", language: "Idioma", country: "País para los números de emergencia", data: "Tus datos", dataBody: "Todo queda en este dispositivo. Si lo borras, no se puede recuperar.", erase: "Borrar mis datos", eraseAsk: "¿Borrar tu cuenta, conversaciones, hojas y avance de este dispositivo?", eraseYes: "Sí, borrar todo", signOut: "Cerrar sesión", cancel: "Cancelar" },
  ask: { label: "Preguntar en el chat", send: "Preguntar" },
  patient: { urgent: "¿Es una emergencia?", urgentBody: "No esperes una respuesta aquí.", askAbout: "Preguntar sobre esto" },
  samples: {
    title: "Ejemplo", source: "Fuente", calculated: "Calculado por código",
    patient: { q: "Me salió el LDL en 162. ¿Es grave?", a: "Está alto: en adultos, entre 160 y 189 mg/dL se considera alto. No es una urgencia. Cuánto importa depende de tu edad, tu presión, si fumas y tus antecedentes. Llévalo a tu próximo control y pregunta por tu riesgo cardiovascular.", from: "MedlinePlus" },
    student: { q: "¿Por qué el submuestreo cartesiano produce pliegues?", a: "Al saltarte líneas del espacio-k, Δk crece y el campo de visión se achica: FOV = 1/Δk. Lo que queda fuera se pliega sobre la imagen. ¿Lo simulamos con R = 3?", from: null },
    clinician: { q: "CURB-65: hombre de 78 años, confuso, urea 9 mmol/L, FR 24, PA 118/70", a: "CURB-65 = 3: confusión, urea sobre 7 mmol/L y 65 años o más. Riesgo alto: hospitalizar y evaluar cuidados intensivos. Tú decides.", from: "calc" },
    researcher: { q: "¿Un λ alto puede esconder lesiones pequeñas?", a: "Sí. Una regularización fuerte suaviza el detalle fino, y el error promedio puede no mostrarlo. Propongo barrer λ y medir el contraste de un detalle pequeño, además del PSNR.", from: null },
  },
  guides: { title: "Guías", body: "Explicaciones cortas, cada una con su fuente.", search: "Busca un examen o una palabra", none: "Ninguna guía menciona eso. Puedes preguntar en el chat.", askChat: "Preguntar en el chat" },
  visit: { removed: (n) => `Hoja de ${n} borrada`, title: "Mi consulta", body: "Una hoja para llevar a tu hora médica.", me: "Yo", add: "Agregar persona", name: "Nombre o parentesco", save: "Agregar", remove: "Quitar", memory: "Esta hoja se pierde al cerrar la app.", kept: "Guardada solo en este dispositivo.", unlock: "Guardar y agregar familiares" },
  student: {
    challenge: "¿Qué falló en este examen?", body: "Mira la imagen y elige. Después el simulador la repara.", question: "La falla es", right: "Correcto", wrong: (f) => `Era: ${f}`, asked: "Como se adquirió", repaired: "Reparada", next: "Otra imagen", lab: "Abrir en el Laboratorio",
    score: (a, n) => `${a} de ${n} correctas`, streak: (n) => `${n} seguidas`, loading: "Cargando la imagen…",
    why: {
      aliasing: "Se midieron muy pocos datos. Lo que falta aparece como pliegues o rayas sobre la imagen.", motion: "El paciente se movió. Las partes medidas en distintos momentos ya no calzan y aparecen dobles.", noise: "Muy pocos promedios. Un grano aleatorio tapa el detalle.", flip: "El ángulo de inclinación era incorrecto, así que los tejidos dan otra señal y otro contraste.", te: "El tiempo de eco era incorrecto, así que se pierde contraste o señal.",
      lambda_high: "Demasiada regularización. La imagen queda lisa, como pintada, y desaparece el detalle fino.", lambda_low: "Muy poca regularización. Quedan el ruido y los artefactos del submuestreo.", matrix: "La matriz era muy gruesa. Cada píxel cubre demasiado tejido y los bordes se ven borrosos o en bloques.", none: "No había nada malo. Reconocer un buen examen también cuenta.",
    },
  },
  clinician: {
    body: "Cambia un ajuste y compáralo con el punto de partida. Fisiología simulada, no un paciente.",
    cases: { lung: { tab: "Ventilación", question: "Pulmón dañado: ¿cuánto estira cada respiración la parte que sigue abierta?" }, heart: { tab: "Corazón", question: "Corazón débil: ¿qué cambia con la contractilidad y qué con el llenado?" }, field: { tab: "Resonancia a bajo campo", question: "A 0,55 T, ¿cuánto tiempo de examen cuesta recuperar el contraste?" } },
    start: "Inicio", now: "Ahora", reset: "Volver al inicio", reading: "Lo que dicen las reglas físicas", none: "Ninguna regla se activa con estos valores.", evidence: "Evidencia", limits: "Límites", lab: "Abrir en el Laboratorio", severity: "Pulmón abierto", severities: ["Sano", "Moderado", "Grave"], notice: "No sirve para decidir tratamientos.",
  },
  researcher: {
    cleared: "Cuaderno vaciado", title: "Mesa de experimentos", body: "Di qué esperas antes de mirar el resultado.", system: "Sistema", parameter: "Si aumento", metric: "entonces", predict: "va a", up: "Subir", down: "Bajar", same: "Seguir igual", run: "Ponerlo a prueba", running: "Simulando…", held: "El simulador coincide", failed: "El simulador lo contradice", end: "Del valor más bajo al más alto",
    notebook: "Cuaderno", empty: "Aquí quedarán tus experimentos, hayas acertado o no.", cols: ["Experimento", "Predicción", "Resultado", ""], csv: "Descargar CSV", clear: "Vaciar", bench: "PhasorA-Bench", benchBody: "De 88 exámenes con falla, cuántos repara", benchRows: ["Adivinar al azar", "Siempre los mismos dos cambios", "Reglas estadísticas"], benchOpen: "Abrir el benchmark", hint: "Fantomas digitales y física simplificada: evidencia sobre el modelo, no sobre pacientes.", lab: "Abrir en el Laboratorio",
  },
};
