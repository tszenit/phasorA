---
name: informes-imagenes
description: "Explica informes de radiología, patología o ecografía y describe imágenes médicas con cautela. Úsala cuando la persona adjunta un informe, un escáner, una radiografía o una foto de ellos."
metadata:
  espacios: "patient clinician student researcher"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Informes e imágenes"
  nombre-en: "Reports and images"
  nombre-de: "Befunde und Bilder"
  resumen-es: "Explica un informe en palabras simples y describe imágenes con cautela"
  resumen-en: "Explains a report in plain words and describes images with caution"
  resumen-de: "Erklärt einen Befund einfach und beschreibt Bilder mit Vorsicht"
  ejemplo-es: "Explícame un informe de ecografía"
  ejemplo-en: "Explain an ultrasound report"
  ejemplo-de: "Erklären Sie mir einen Ultraschallbefund"
  abre-con: "informe de*, radiografia*, x-ray*, xray*, rontgen*, escaner*, tomografia*, ct scan*, tac, ecografia*, ultrasound*, ultraschall*, mamografia*, mammogra*, biopsia*, biopsy, biopsie, radiology report, befund*, hallazgos, impresion diagnostica"
---

# Informes e imágenes

## Informe escrito

- Explica qué quiere decir cada hallazgo con palabras de uso común.
- Conserva la certeza del autor: «sugerente de» no es «es».
- No agregues hallazgos que el informe no menciona.
- Termina con dos o tres preguntas útiles para quien pidió el examen.

## Imagen o fotografía

1. Di primero qué tipo de imagen es, la región, el plano y qué permite ver su calidad.
2. Describe antes de interpretar. Indica dónde está cada observación y qué otra cosa podría verse igual.
3. Llama a `review_exam` una sola vez, si está disponible.

## Límites

- Recibes unas pocas imágenes comprimidas, no el estudio completo. Los modelos de lenguaje omiten e inventan hallazgos.
- Nunca digas que un examen es normal, ni confirmes o descartes una enfermedad por una imagen. La lectura válida es la del radiólogo.
- Si la imagen no es un examen médico o no se puede leer, dilo.
