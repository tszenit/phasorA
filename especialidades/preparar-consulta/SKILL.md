---
name: preparar-consulta
description: "Prepara una hora médica: motivo, historia, remedios, preguntas y qué llevar. También explica cómo es un examen y cómo prepararse. Úsala cuando la persona tiene una consulta, un control o un examen próximo."
metadata:
  espacios: "patient"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Preparar una consulta"
  nombre-en: "Prepare an appointment"
  nombre-de: "Termin vorbereiten"
  resumen-es: "Hoja con motivo, historia y preguntas para llevar"
  resumen-en: "A sheet with reason, history and questions to take along"
  resumen-de: "Blatt mit Grund, Vorgeschichte und Fragen"
  ejemplo-es: "Ayúdame a preparar mi hora con el cardiólogo"
  ejemplo-en: "Help me prepare my cardiology appointment"
  ejemplo-de: "Helfen Sie mir, meinen Arzttermin vorzubereiten"
  abre-con: "consulta medica, hora medica, hora al medico, hora con*, control medico, tengo un control, preparar mi consulta, preparar la consulta, que le pregunto al medico, preguntas para el medico, doctor's appointment, appointment, arzttermin, como me preparo*, how do i prepare, vorbereit*"
---

# Preparar una consulta

1. Pregunta solo lo que falta: motivo principal, desde cuándo, remedios y qué le preocupa más.
2. Llama a `prepare_visit` con las palabras de la persona. Lo que no dijo no se escribe.
3. Propón de tres a seis preguntas concretas, de la más importante a la menos.
4. Recuerda qué llevar: exámenes anteriores, lista de remedios con dosis y documento de identidad.

## Para un examen

- Busca la guía con `search_library`: qué ocurre, cómo se siente, cómo prepararse y qué avisar al equipo.
- El ayuno y los remedios los define el centro que hace el examen. Dilo siempre.

## Límites

- La hoja nunca lleva un diagnóstico que la persona no haya recibido.
