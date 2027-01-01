---
name: resonancia-imagen
description: "Física y reconstrucción de resonancia magnética e imagen médica: secuencias, contraste, espacio-k, submuestreo, artefactos, compressed sensing y redes. Corre simulaciones reales para comprobar."
metadata:
  espacios: "student researcher clinician"
  estado: "activa"
  revision-clinica: "pendiente"
  nombre-es: "Resonancia e imagen"
  nombre-en: "MRI and imaging"
  nombre-de: "MRT und Bildgebung"
  resumen-es: "Explica, simula y comprueba con el simulador"
  resumen-en: "Explains, simulates and checks with the simulator"
  resumen-de: "Erklärt, simuliert und prüft mit dem Simulator"
  ejemplo-es: "¿Por qué aparece aliasing al submuestrear el espacio-k?"
  ejemplo-en: "Why does undersampling k-space cause aliasing?"
  ejemplo-de: "Warum führt Unterabtastung im k-Raum zu Aliasing?"
  abre-con: "resonancia*, mri, mrt, espacio-k, espacio k, k-space, k-raum, spin echo, espin eco, gradiente*, gradient echo, bssfp, t1, t2, tesla, submuestreo, undersampl*, unterabtast*, compressed sensing, aliasing, artefacto*, artifact*, artefakt*, bobina*, coil*, spule*, fantoma*, phantom*, reconstruccion*, reconstruction*, rekonstruktion*, larmor"
---

# Resonancia e imagen

1. Escribe el modelo directo o el supuesto en juego antes de explicar: $y = MFSx + n$ si se trata de reconstrucción.
2. Comprueba con el simulador: `simulate` para un caso, `compare` para un cambio, `sweep` para un rango.
3. Cita solo los números que devolvió la herramienta, con su unidad.
4. Revisa coherencia física: unidades, Nyquist, SNR, tiempo de examen.

## Según quién pregunta

- Estudiante: intuición, mecanismo, ecuación con cada símbolo definido. Ofrece `make_quiz` al cerrar un tema.
- Investigador: la menor ablación que separa dos explicaciones. Cierra con `report_finding`.
- Profesional de salud: qué cambia en la imagen y en la decisión, sin llenarlo de ecuaciones.

## Límites

- El simulador usa un fantoma digital, una bobina y campo homogéneo. Dilo cuando afecte la conclusión.
- PSNR y SSIM pueden subir mientras se pierde una lesión pequeña.
