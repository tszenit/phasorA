# Hoja de ruta

## La apuesta

Responder cualquier cosa, como un asistente general, y ser la mejor en medicina: **comprobar antes de afirmar**, con el código a cargo de lo que no puede fallar y especialidades escritas y revisadas por profesionales.

## Etapas

| Etapa | Qué se construye | Señal para avanzar |
|---|---|---|
| 1. Laboratorio | Simuladores, lecciones y código. Hecho | – |
| 2. Chat y benchmark | Chat con cuatro perfiles y PhasorA-Bench 0.1. Hecho, sin modelo medido | Medir al menos tres modelos en semillas privadas |
| 2,5. Entrada y espacios | Cuentas y planes simulados, cuatro espacios, prototipo por dispositivo. Hecho | Diez personas de cada espacio la prueban sin ayuda |
| 2,7. Asistente y exámenes | Asistente clínico, lectura asistida de exámenes, calculadoras, datos del reloj importados. Hecho, sin validar | Profesionales revisan 50 casos y anotan cada error |
| 2,9. Asistente general | La app abre en el chat. Hora, cálculos y memoria por código, doce especialidades, buscador. Hecho, sin modelo propio encendido | Aprobar los 100 mensajes cotidianos (`npm run bench -- everyday`) con el modelo elegido, y revisión profesional de las especialidades |
| 2,95. Guías chilenas | Guías MINSAL y GES con cita de página exacta, y una prueba pública | Toda cita lleva a la página correcta |
| 3. Datos reales | Reconstrucción con fastMRI, casos con imágenes, varias bobinas | Los resultados del simulador se mantienen en datos reales |
| 4. Investigación | Trabajo con un laboratorio, preimpreso y benchmark abierto | Revisión externa |
| 5. Modelo propio | Ajustar un modelo abierto con los casos y el verificador. Detalle en [MODELO.md](MODELO.md): servidor, conversaciones borrador y entrenamiento listos; faltan revisores | Supera al modelo general del que parte |
| 6. Uso clínico | Estudio con profesionales, ética y regulación | Evidencia de beneficio y de seguridad |
| 7. Reloj en vivo | App para teléfono que lee Apple Salud y Health Connect con permiso | Alertas útiles sin exceso de falsas alarmas |
| 8. Equipos que evalúan | Equipos propios que miden y sugieren, con un profesional a cargo. Autonomía solo después, y por tarea | Ensayo clínico por cada tarea y autorización sanitaria |

La etapa 8 es la meta de largo plazo, no una promesa. Una máquina que evalúa sola es un dispositivo médico: necesita ensayos, control de calidad, responsables y permiso de la autoridad de cada país. Conviene partir por una sola medición acotada, donde la respuesta correcta se pueda comprobar.

El perfil de paciente existe como demostración. Es el último en llegar a uso real.

## Propuesta para iHEALTH, en una página

**Pregunta.** ¿Puede una IA detectar y corregir artefactos de resonancia si comprueba cada propuesta con física?

**Por qué.** Hay agentes que crean secuencias y las prueban en simuladores ([Agent4MR](https://arxiv.org/abs/2604.13282)) y exámenes de conocimiento en resonancia ([MRI-Eval](https://arxiv.org/pdf/2605.05175)). No encontramos un benchmark público de diagnóstico y reparación de fallas de protocolo. Esto debe confirmarse con una revisión formal.

**Qué existe.** Un simulador que corre en el navegador, 100 casos reproducibles y puntos de referencia. Unas reglas estadísticas reparan 81 %.

**Qué falta.** Medir modelos de lenguaje, comparar "solo responder" con "responder y simular", y validar con KomaMRI y con datos reales.

**Qué se pide.** Una revisión crítica del diseño, un tema acotado de IPRE y orientación sobre datos.

**Experimento principal.** El mismo modelo con y sin acceso al simulador, en 300 casos de semilla privada. Resultado principal: porcentaje reparado. La idea falla si el simulador no mejora ese porcentaje.

## Reglas y datos

- La FDA separa el apoyo a profesionales de las herramientas para pacientes, que no tienen la misma exención ([guía de enero de 2026](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software)).
- En Chile, la Ley 21.719 cambia el tratamiento de datos de salud. [Garrigues](https://www.garrigues.com/es_ES/noticia/chile-ejecutivo-refuerza-futura-agencia-proteccion-datos-concede-ano-adicional-adaptacion.md) informa una prórroga a octubre de 2027. Es una sola fuente: confirmar en bcn.cl.
- Falta averiguar cómo trata el ISP al software con IA como dispositivo médico.

## Web y app

La web ya se instala en el teléfono y abre sin conexión. Para las tiendas, el paso natural es envolver la misma web con Capacitor y apuntar `VITE_CHAT_URL` al servidor. Cuentas, precios y costos están en [PLANES.md](PLANES.md).
