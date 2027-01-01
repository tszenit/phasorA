# Cuentas, espacios y planes

> Hoy todo es una simulación: no hay contraseñas, tarjetas ni cobros. `src/data/plans.ts` solo decide lo que se muestra. El servicio real debe comprobar las mismas reglas en su servidor.

## Cuatro espacios

La app abre siempre en el chat. El espacio decide cómo responde y qué herramientas ofrece.

| Espacio | Para qué | Herramientas | Tono |
|---|---|---|---|
| Paciente | Entender y preparar consultas | Exámenes, Mi consulta, Guías, Especialidades, Memoria | Claro, letra grande, palabras simples |
| Estudiante | Entender y practicar | 12 lecciones, ejercicio de fallas, Laboratorio, Especialidades, Memoria | Oscuro, acento lila |
| Clínico | Ordenar un caso y redactar | Asistente, calculadoras, Exámenes, Laboratorio, Especialidades, Memoria | Oscuro, acento celeste |
| Investigador | Probar hipótesis | Experimentos, Laboratorio, Modelos, Especialidades, Memoria | Oscuro, acento turquesa |

Cualquiera puede mirar el chat de un espacio. Para escribir en Estudiante, Clínico o Investigador hace falta su plan. El aviso de emergencia y las guías no se cobran nunca.

## Planes

Hipótesis en pesos chilenos, con IVA. Anual cuesta 10 meses.

| Plan | Al mes | Al año | Abre |
|---|---|---|---|
| Paciente | $0 | $0 | Paciente |
| Paciente Plus | $2.990 | $29.900 | Paciente, hojas guardadas y personas a cargo |
| Estudiante | $5.990 | $59.900 | Paciente y Estudiante |
| Clínico | $14.990 | $149.900 | Paciente y Clínico |
| Investigador | $14.990 | $149.900 | Paciente e Investigador |
| Académico | $16.990 | $169.900 | Estudiante e Investigador, 19 % menos que por separado |
| Laboratorio | $59.990 | $599.900 | Cinco investigadores, 20 % menos |

Promociones: 14 días de prueba, dos meses gratis al pagar el año y acceso de fundador por 6 meses.

## Qué queda de cada plan

Supuestos, por medir: 6.000 tokens de entrada y 700 de salida por respuesta, 950 pesos por dólar, 19 % de IVA y 15 % de comisión de tienda. Precios de lista de la API de Anthropic en diciembre de 2026.

| Modelo | US$ por millón, entrada / salida | Costo por respuesta |
|---|---|---|
| Grande | 4 / 20 | 36 pesos |
| Medio | 2 / 10 | 18 pesos |
| Chico | 0,10 / 0,50 | 0,9 pesos |

| Plan mensual | Queda tras IVA y tienda | Respuestas que paga: grande | Medio | Chico |
|---|---|---|---|---|
| Paciente Plus | $2.136 | 59 | 118 | 2.366 |
| Estudiante | $4.279 | 118 | 237 | 4.740 |
| Clínico o Investigador | $10.707 | 296 | 593 | 11.863 |
| Académico | $12.136 | 336 | 672 | 13.447 |

Son puntos de equilibrio, sin ganancia, servidor ni soporte.

**Conclusión.** Ningún plan puede prometer chat ilimitado con el modelo grande. Conviene un modelo chico para lo cotidiano, el grande para lo difícil y un tope visible. Un modelo chico solo atiende pacientes si pasa primero las pruebas de seguridad.

## Para que sea real

| Pieza | Propuesta | Nota |
|---|---|---|
| Cuentas | Firebase Auth o Supabase Auth | Google, Apple y correo. [Apple 4.8](https://developer.apple.com/app-store/review/guidelines/) pide una alternativa más privada si hay acceso con Google |
| Pagos en la web | Mercado Pago, [suscripciones](https://www.mercadopago.cl/developers/es/docs/subscriptions/overview) | Comisión por confirmar |
| Pagos en las tiendas | Compra integrada de cada tienda | Reglas y comisión por confirmar |
| Permisos | El servidor valida plan y límite en cada llamada | Nunca confiar en el navegador |
| Lista de espera | Apps Script con un formulario | Solo nombre y correo. Nunca pagos, claves ni datos de salud |

Antes de cobrar a pacientes: revisión clínica, abogado de datos personales y consulta al ISP.
