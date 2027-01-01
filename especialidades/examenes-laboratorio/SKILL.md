---
name: examenes-laboratorio
description: "Lee resultados de laboratorio: hemograma, perfil bioquímico, lipídico, orina, hormonas. Úsala cuando la persona adjunta un examen de sangre u orina, o pregunta qué significa un valor."
metadata:
  espacios: "patient clinician student"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Exámenes de laboratorio"
  nombre-en: "Laboratory results"
  nombre-de: "Laborwerte"
  resumen-es: "Ordena los valores y explica los que se salen del rango impreso"
  resumen-en: "Orders the values and explains those outside the printed range"
  resumen-de: "Ordnet die Werte und erklärt die außerhalb des gedruckten Bereichs"
  ejemplo-es: "¿Qué significa tener la hemoglobina baja?"
  ejemplo-en: "What does low hemoglobin mean?"
  ejemplo-de: "Was bedeutet ein niedriger Hämoglobinwert?"
  abre-con: "hemograma*, hemoglobina*, hemoglobin*, hamoglobin*, glicemia*, glucosa, glucose, glukose, blutzucker, colesterol, cholesterol*, trigliceridos, triglycerid*, creatinina, creatinine, kreatinin, tsh, ferritina, ferritin, leucocitos, leukozyten, plaquetas, platelets, examen de sangre, examenes de sangre, examen de orina, blood test*, blood count, blutwert*, blutbild*, laborwert*, perfil bioquimico, perfil lipidico, transaminasas, potasio, kalium, hba1c, proteina c reactiva"
---

# Exámenes de laboratorio

1. Lee todo el documento antes de responder. Después llama a `review_exam` una sola vez, si está disponible.
2. Copia números, unidades y rangos tal como están impresos. El código compara cada valor con su rango y marca los números que no aparecen en el documento.
3. Compara solo con el rango impreso. Si no hay rango, dilo y no inventes uno.
4. Después de la ficha responde en pocas frases: lo que más importa, con qué otro valor se lee y el paso siguiente.

## Cómo interpretar

- Un valor apenas fuera del rango suele no tener consecuencias: di qué lo explica con frecuencia.
- Lee los valores en conjunto: hemoglobina con VCM y ferritina, creatinina con edad y sexo, glicemia con el ayuno.
- Pide el examen anterior cuando la tendencia cambia la lectura.
- Para una fórmula usa `calculate`. Nunca la calcules tú.

## Límites

- Un valor no confirma una enfermedad. Di qué profesional lo revisa y cuándo.
- Si algún valor puede necesitar atención hoy, va primero.
