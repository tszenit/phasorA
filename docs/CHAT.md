# Chat

One chat engine, four spaces. The person picks a space before chatting, and each space has its own home and tools. It changes the tools, the shape of the answer and the safety rules, not only the tone. Each space lists only its own conversations.

| | Patient | Student | Clinician | Researcher |
|---|---|---|---|---|
| Tools | Reviewed guides, before/after demos, visit sheet | Library, simulators, comparison, sweeps, quizzes, scripts, papers | Library, papers, simulators, comparison | All simulators, sweeps, findings with a falsifier, scripts, papers |
| Symptom screen | Full | Crisis only | Crisis only | Crisis only |
| Saved in the browser | Only if the person asks | Yes | Yes | Yes |
| Numbers from simulators | Not shown | Shown | Shown | Shown |

## Who answers

1. **Local engine.** Always available. Guides, lessons, physical rules and simulators, chosen by keywords. Marked "Answered without a language model".
2. **Own server.** `server/` holds the key and builds the prompt. See the README.
3. **claude.ai preview.** The published preview can ask Claude with the viewer's own plan, after they allow it.

A model never draws a result. It calls a tool, the simulator computes, and the card on screen comes from the engine. References the model writes without having looked them up are marked as unchecked.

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
- The app asks clinicians not to enter identifying data. It does not detect or remove it.
