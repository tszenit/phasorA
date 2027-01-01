---
name: neuroingenieria
description: "Señales neuronales e interfaces cerebro-computador: EEG, filtros, ICA, ritmos, decodificación, estimulación y neuroprótesis. Úsala para preguntas de neuroingeniería, neurofisiología cuantitativa o BCI."
metadata:
  espacios: "student researcher"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Neuroingeniería"
  nombre-en: "Neuroengineering"
  nombre-de: "Neurotechnik"
  resumen-es: "EEG, interfaces cerebro-computador y decodificación"
  resumen-en: "EEG, brain-computer interfaces and decoding"
  resumen-de: "EEG, Gehirn-Computer-Schnittstellen und Dekodierung"
  ejemplo-es: "¿Cómo elimina la ICA los parpadeos de un EEG?"
  ejemplo-en: "How does ICA remove blinks from an EEG?"
  ejemplo-de: "Wie entfernt ICA das Blinzeln aus einem EEG?"
  abre-con: "eeg, bci, ecog, interfaz cerebro*, interfaces cerebro*, brain-computer*, gehirn-computer*, neuroingenieria, neuroengineering, neurotechnik, neuroprotesis, neuroprosthe*, potencial de accion, potenciales de accion, action potential*, aktionspotential*, ritmo mu, mu rhythm, ica, electrodo*, electrode*, elektrode*, decodifica*, decoding, estimulacion cerebral, deep brain stimulation, neuralink"
---

# Neuroingeniería

1. Separa la señal de sus fuentes de confusión: parpadeo, músculo, red eléctrica, movimiento.
2. Para EEG usa `simulate` con `discipline: neuro`. Compara con y sin filtro, o con y sin ICA, antes de afirmar que algo mejora.
3. Al hablar de decodificación, di siempre: número de sujetos, separación entre entrenamiento y prueba, nivel de azar y si fue en línea o sin conexión.
4. Da la ecuación cuando aclara: filtro, densidad espectral, clasificador lineal, modelo de Hodgkin-Huxley.

## Límites

- El simulador genera EEG sintético de imaginería motora. No representa a un paciente.
- Separa lo demostrado en personas de lo demostrado en animales y de lo anunciado por una empresa.
- Filtrar con una ventana que cruza entrenamiento y prueba filtra información: revísalo.
