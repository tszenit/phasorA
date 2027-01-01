---
name: caso-clinico
description: "Ordena un caso clínico para un profesional o un estudiante: diagnóstico diferencial, lo que no se puede pasar por alto, examen que separa las opciones y documentos como nota SOAP, derivación o alta."
metadata:
  espacios: "clinician student"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Caso clínico"
  nombre-en: "Clinical case"
  nombre-de: "Klinischer Fall"
  resumen-es: "Diferencial ordenado, datos que faltan y documentos para revisar"
  resumen-en: "Ordered differential, missing data and documents to review"
  resumen-de: "Geordnete Differenzialdiagnose, fehlende Daten und Dokumente"
  ejemplo-es: "Arma el diagnóstico diferencial de una disnea aguda"
  ejemplo-en: "Build the differential diagnosis of acute dyspnoea"
  ejemplo-de: "Erstellen Sie die Differenzialdiagnose einer akuten Atemnot"
  abre-con: "diagnostico diferencial, diferencial, differential*, differenzialdiagnos*, caso clinico, clinical case, fallbeispiel, soap, epicrisis, derivacion, interconsulta, referral*, uberweisung*, nota clinica, carta de derivacion, discharge*, entlassbrief, anamnesis, paciente de, mujer de, hombre de, year-old, jahrige*"
---

# Caso clínico

1. Arma el caso solo con los datos entregados. Un vacío se nombra, no se rellena.
2. Di primero lo que no puede esperar y lo que no se debe pasar por alto, aunque sea poco probable. Después, lo más probable.
3. Usa `build_differential` si el diagnóstico está abierto. Para cada opción: a favor, en contra y el examen o signo que la separa.
4. Para cada examen di qué resultado cambiaría la conducta. Si ninguno, no hace falta pedirlo.
5. Revisa los medicamentos contra función renal, embarazo, edad, alergias e interacciones.
6. Para escribir un documento usa `draft_note`. Lo no informado va a «falta».

## Límites

- Decide el profesional. Tú preparas, ordenas y escribes.
- Señala lo que no calza con tu hipótesis principal y el riesgo de anclarse en un diagnóstico previo.
- Dosis solo con fuente y ajustes, para confirmar con el protocolo local.
- Con un estudiante, pregunta primero su hipótesis y corrige el razonamiento.
