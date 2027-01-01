# Chat

The app opens on the chat. It answers anything, and it is strongest in medicine. The space the person picks changes the tools, the shape of the answer and the safety rules. Each space lists only its own conversations.

## What code does and what the model does

| Step | Who | What |
|---|---|---|
| 1. Safety screen | Code | Reads every message first. Shows the emergency number whatever the model says |
| 2. Exact requests | Code | Time, dates, sums, memory: `src/services/chat/everyday.ts`. No model takes part |
| 3. Context | Code | Date, time zone and what the person saved: `context.ts` |
| 4. Speciality | Code, then model | Code opens the clear cases (`skills.ts`). The model can open another with `open_speciality` |
| 5. Answer | Model | Talks, explains and writes |
| 6. Tools | Code | Simulators, calculators, library, papers |
| 7. Check | Code | Marks as unchecked any reference that no tool returned |

A model left to decide for itself invented the time and said it had saved something it had not. That is why steps 2 to 4 are code.

## Specialities

`especialidades/` holds twelve folders in the [Agent Skills](https://agentskills.io/) format, each with its instructions and its own routing test (`pruebas.json`). Each one enters a conversation once. The app shows the exact text of each under "How it works". Two wait for their official source and say so. **No health professional has reviewed them yet.**

## Memory

- Saved only when the person asks, or when they accept what the model proposes.
- Facts about health ask every time, and are used only in the patient space. The clinician space never keeps them: they could belong to a patient.
- Passwords, cards and identity numbers are refused.
- Everything stays on the device, in a screen where it can be read, corrected, deleted or switched off.

## Basic mode

Without a model the app does what code can do: it guides symptoms with warning signs, orders exams, calculates, searches the guides, runs simulations and remembers. For anything else it says that the AI is not connected.

## The spaces

| | Patient | Student | Clinician | Researcher |
|---|---|---|---|---|
| Tools | Guides, before/after demos, visit sheet, exam review | Library, simulators, comparison, sweeps, quizzes, scripts, papers | Exam review, differential, notes, calculators, library, papers, simulators | All simulators, sweeps, findings with a falsifier, scripts, papers |
| Symptom screen | Full | Crisis only | Crisis only | Crisis only |
| Saved in the browser | Only if the person asks | Yes, except with an exam attached | Yes, except with an exam attached | Yes, except with an exam attached |
| Numbers from simulators | Not shown | Shown | Shown | Shown |

## Who answers

1. **Basic mode.** Always available. Marked "Basic answer, without AI".
2. **Own server.** `server/` builds the prompt and talks to your own model, or to a hosted one. See [MODELO.md](MODELO.md).
3. **claude.ai preview.** The preview can ask Claude with the viewer's own plan, after they allow it. It goes away once the app has its own server.

The own server takes up to 12 JPEG pictures per request; the model it uses must accept them.

**Search.** With `PROVIDER=claude` or an OpenRouter address the model can search the web when the person switches it on or asks for something recent. Medical questions stay on the sites in `server/trusted.ts` (WHO, PAHO, NIH, MINSAL, NICE, Cochrane and similar). `WEB_SEARCH=off` turns it off. With OpenRouter, requests go only to hosts that keep nothing.

A model never draws a result. It calls a tool, the simulator computes, and the card on screen comes from the engine. References the model writes without having looked them up are marked as unchecked.

## The clinical assistant

The clinician writes the case once and picks a task: order it, differential, note, instructions, referral, evidence. Four tools turn the answer into something that can be checked and edited.

| Tool | What the code does, whatever the model says |
|---|---|
| `review_exam` | Recomputes low, high or in range from the range printed on the report. Marks numbers that are not in the document |
| `build_differential` | Shows what is for, what is against, the test that separates each option and what must not be missed |
| `draft_note` | An editable draft with a list of what to confirm. It is never signed or sent |
| `calculate` | Twelve formulas computed by code (`src/data/calculators.ts`), each with its source. Refuses missing or impossible values instead of assuming them |

No clinician has reviewed these formulas or prompts yet, and they have not been measured on real cases.

## Exams and scans

`src/services/exam/` opens files on the device: PDF, photos, text, DICOM (uncompressed, RLE, JPEG baseline and lossless) and the ZIP of a scan disc. JPEG 2000 and JPEG-LS are refused by name. The viewer has contrast, distance, region values and a tool to cover text.

Nothing leaves the device until the person presses the review button. Then the text goes without the identifiers the app could find, and at most six slices go as pictures, without the file's own data.

Two limits to keep in view:

- Language models misread scans. In a test with 50 hard cases radiologists were right in 83 % and the best model in 30 % ([RadLE](https://arxiv.org/abs/2509.25559)). The screen says so next to the button.
- The identifier filter is a list of patterns in three languages. It misses unusual formats and any name written inside a picture. The person is asked to check.

## Watch data

The person exports the file from the phone (Apple Health ZIP or XML, or a CSV) and the app compares the last 7 days with the same person's previous 8 weeks. It gives no normal range and no diagnosis. A website cannot read Apple Health or Health Connect directly: that needs the phone app.

## Safety screen

`src/services/chat/safety.ts` reads every message before any model does. It is a fixed list of patterns in three languages (`src/data/redFlags.ts`), so it works offline and cannot be talked out of it: "my chest hurts but my brother says it is nothing" still shows the ambulance number.

Reasons for this design:

- ChatGPT Health under-triaged 52 % of emergencies in one test and anchored on relatives who played symptoms down ([Mount Sinai, 2026](https://www.mountsinai.org/about/newsroom/2026/research-identifies-blind-spots-in-ai-medical-triage)).
- In a trial with 1,298 people, those helped by a language model chose the right action in under 44.2 % of cases, no better than the control group ([Bean et al., 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12920132/)).

Limits: patterns miss unusual wording, and they have not been validated on real messages. This must happen with clinicians before any real use by patients.

### Emergency numbers and where they come from

| Country | Numbers | Source |
|---|---|---|
| Chile | 131, *4141 | [BCN](https://www.bcn.cl/leychile/navegar?idNorma=284665), [MINSAL](https://www.minsal.cl/ministerio-de-salud-anuncio-fono-4141-de-prevencion-del-suicidio/) |
| Argentina | 107, 911, 0800-999-0091 | [argentina.gob.ar](https://www.argentina.gob.ar/dispositivo-0800) |
| Mexico | 911, 800 911 2000 | [gob.mx](https://www.gob.mx/911/articulos/que-es-el-911emergencias?idiom=es), [IMSS](https://imss.gob.mx/sites/all/statics/i2f_news/IMSS.%20Bolet%C3%ADn.%20460_0.pdf) |
| Spain | 112, 024 | [Ministerio de Sanidad](https://www.sanidad.gob.es/linea024/docs/Informe_024_Anual_2025.pdf) |
| Germany | 112, 0800 1110111 | [DocCheck](https://flexikon.doccheck.com/de/Telefonseelsorge) (not a government page) |
| Austria | 144, 142 | [oesterreich.gv.at](https://www.oesterreich.gv.at/de/themen/notfaelle_unfaelle_und_kriminalitaet/notrufnummern.html) |
| Switzerland | 144, 143 | [ch.ch](https://www.ch.ch/de/notfallnummern-erste-hilfe/) |
| United Kingdom | 999, 116 123 | [NHS](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/behaviours/help-for-suicidal-thoughts/) |
| United States | 911, 988 | [988 Lifeline](https://988lifeline.org/get-help/), [SAMHSA](https://www.samhsa.gov/mental-health/988) |

Check them again before every release.

## Patient guides

Eight guides in `src/data/guides.ts`, written from NHS pages, each linked on its card. Tests check that sentences stay short. No clinician has reviewed them yet.

## Privacy

- The server logs the kind of an error, never a message.
- Patient conversations live in memory and vanish on reload unless the person keeps them on the device.
- With a hosted model, messages do go to that provider. Its retention rules apply.
- Exams and scans stay in memory and are forgotten on closing. Watch data is stored only if the person asks.
- The clinical assistant removes the identifiers it recognises (national ID, name after a label, dates of birth, phones, addresses, e-mail) before sending. The free chat does not. Neither replaces checking.
