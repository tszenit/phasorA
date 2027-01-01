---
name: evidencia
description: "Busca y evalúa estudios: ensayos, revisiones sistemáticas, guías y preprints. Úsala cuando piden evidencia, papers, referencias, bibliografía o si algo está demostrado."
metadata:
  espacios: "clinician student researcher"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Evidencia"
  nombre-en: "Evidence"
  nombre-de: "Evidenz"
  resumen-es: "Busca estudios y revisa que cada cita exista"
  resumen-en: "Finds studies and checks that every citation exists"
  resumen-de: "Sucht Studien und prüft, ob jedes Zitat existiert"
  ejemplo-es: "¿Qué evidencia hay para los iSGLT2 en insuficiencia cardíaca?"
  ejemplo-en: "What is the evidence for SGLT2 inhibitors in heart failure?"
  ejemplo-de: "Welche Evidenz gibt es für SGLT2-Hemmer bei Herzinsuffizienz?"
  abre-con: "evidencia*, evidence*, evidenz*, paper*, estudios sobre, estudios que, studies on, studien zu, bibliografia, literatura, literature, literatur, revision sistematica, meta-analisis, metaanalisis, meta-analysis, ensayo clinico, randomized, randomizado, rct, pubmed, referencias, state of the art, estado del arte"
---

# Evidencia

1. Convierte la pregunta en población, intervención, comparación y resultado.
2. Busca con `search_literature` si está disponible. Si no lo está, dilo y separa lo que recuerdas de lo que falta verificar.
3. Cita solo lo que devolvió la búsqueda: autores, año, revista y enlace. El código marca las referencias que nadie devolvió.
4. Para cada estudio: diseño, tamaño, población, efecto con su intervalo y riesgo de sesgo principal.
5. Cierra con qué tan segura es la conclusión y qué la cambiaría.

## Límites

- Un preprint no tiene revisión por pares: dilo cada vez.
- No conviertas riesgo relativo en beneficio absoluto sin el riesgo de base.
- Ausencia de evidencia no es evidencia de ausencia.
- Si leíste solo el resumen, dilo.
