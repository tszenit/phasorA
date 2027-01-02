# Poner PhasorA en internet, en privado

La app queda en su propia dirección web, responde con Gemma 4 31B a través de OpenRouter y pide un código antes de contestar. La clave vive en el servidor y nunca llega al navegador.

## Opciones (precios consultados el 2 de enero de 2027)

| Opción | Precio al mes | Qué pasa si nadie la usa | Trabajo |
|---|---|---|---|
| [Render gratis](https://render.com/hosting/docker) | US$0, sin tarjeta | Se duerme a los 15 minutos y despierta en cerca de un minuto | Poco: un enlace y una clave |
| [Render pagado](https://render.com/pricing) | US$7 | Siempre despierta | Cambiar el plan |
| [Fly.io](https://fly.io/pricing/) | Desde US$2,19, con tarjeta | Siempre despierta | Se instala con comandos |
| [Railway](https://docs.railway.com/pricing/plans) | US$5, con US$5 de uso incluido | Siempre despierta | Poco |
| [Google Cloud Run](https://cloud.google.com/run/pricing) | US$0 con poco uso | Se apaga y vuelve al usarla | Más: proyecto y facturación de Google |
| [Hugging Face Spaces](https://huggingface.co/docs/hub/en/spaces-overview) | Pide plan pagado para Docker | Se duerme a las 48 horas | Poco |

Partimos con **Render gratis**. Cuando lo usen otras personas todos los días, conviene el plan de US$7: una app de salud no debería tardar un minuto en abrir. El uso del modelo se paga aparte, en OpenRouter.

## Pasos en Render

1. Abre <https://render.com/deploy?repo=https://github.com/tszenit/phasorA> y entra con GitHub.
2. Render lee `render.yaml` y pide `MODEL_API_KEY`: pega ahí la clave de OpenRouter. En ningún otro lugar.
3. Confirma y espera a que el servicio diga `Live`.
4. En el servicio, entra a `Environment` y copia `ACCESS_CODE`. Render lo inventó.
5. Abre la dirección que termina en `onrender.com`, pega el código y marca «Recordar en este dispositivo» solo en un equipo tuyo.

En el celular, el menú del navegador permite agregarla a la pantalla de inicio.

## Qué es privado y qué no

- Sin el código nadie usa el modelo ni gasta tu saldo. La portada y las guías sí se ven si alguien conoce la dirección.
- Los buscadores reciben la orden de no mostrarla.
- El servidor no guarda conversaciones. Pasan por Render y OpenRouter hacia un servidor de modelo que se compromete a no guardarlas.
- Pon un límite de gasto a la clave en OpenRouter.
- Es una versión de prueba. No pongas datos de pacientes.

## Cambiar el código o cerrar la app

Cambia `ACCESS_CODE` en `Environment`: los códigos anteriores dejan de servir. Para cerrarla, suspende el servicio en `Settings` y borra la clave en OpenRouter.
