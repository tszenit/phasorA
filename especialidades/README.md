# Especialidades

Cada carpeta es una especialidad en el formato abierto [Agent Skills](https://agentskills.io/). Para agregar una basta con crear la carpeta: la app y el servidor la encuentran solos.

| Archivo | Qué contiene |
|---|---|
| `SKILL.md` | Nombre, cuándo se abre y cómo responder. El texto entra a la conversación solo cuando se abre. |
| `references/` | Fuentes y material de apoyo |
| `pruebas.json` | Mensajes que deben abrirla y mensajes que no. `npm test` los revisa todos. |

Campos propios, dentro de `metadata`:

- `espacios`: quién la tiene (`patient`, `student`, `clinician`, `researcher`).
- `estado`: `activa` o `en-preparacion`, cuando todavía falta cargar su fuente.
- `revision-clinica`: `pendiente` hasta que la revise un profesional de salud. Ahí van su nombre, su profesión y la fecha.
- `abre-con`: palabras que la abren, sin tildes. `*` acepta cualquier final.
