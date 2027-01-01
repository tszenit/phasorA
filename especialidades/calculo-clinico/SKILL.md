---
name: calculo-clinico
description: "Calcula fórmulas y puntajes clínicos con código y cita la fuente: función renal, clearance, anion gap, calcio corregido, QTc, CHA₂DS₂-VA, Wells, CURB-65, qSOFA, ventilación protectora, PaO₂/FiO₂, tamaño corporal."
metadata:
  espacios: "clinician student"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Cálculo clínico"
  nombre-en: "Clinical calculation"
  nombre-de: "Klinische Berechnung"
  resumen-es: "Doce fórmulas calculadas por código, con su fuente"
  resumen-en: "Twelve formulas computed by code, with their source"
  resumen-de: "Zwölf Formeln, per Code berechnet und mit Quelle"
  ejemplo-es: "CURB-65 en un hombre de 78 años con confusión"
  ejemplo-en: "CURB-65 in a confused 78-year-old man"
  ejemplo-de: "CURB-65 bei einem verwirrten 78-jährigen Mann"
  abre-con: "egfr, vfg, ckd-epi, filtracion glomerular, funcion renal, nierenfunktion, kidney function, cockcroft*, clearance*, anion gap, anionenlucke, calcio corregido, corrected calcium, qtc, qt corregido, chads*, cha2ds2*, cha₂ds₂*, wells, curb-65, curb65, qsofa, pao2*, pafi, pa/fi, peso ideal, ideal body weight, imc, bmi, indice de masa corporal, presion arterial media, superficie corporal"
---

# Cálculo clínico

1. Elige la fórmula y revisa que sirva para este caso: edad, unidades, embarazo, función renal estable.
2. Pide los datos que falten. Nunca supongas uno ni uses un valor típico.
3. Llama a `calculate`. El resultado, su interpretación y la fuente salen del código.
4. Di en una frase qué decisión cambia con ese resultado y cuál es el límite de la fórmula.

## Límites

- No hagas la cuenta tú, aunque parezca simple.
- Un puntaje ordena el riesgo de un grupo. No reemplaza el criterio sobre una persona.
- Con un estudiante, explica de dónde sale la fórmula y cuándo falla.
