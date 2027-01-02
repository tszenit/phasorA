# PhasorA

A general AI chat that is strongest in medicine, and the computational lab behind it: MRI physics and reconstruction, EEG decoding, and cardiac and lung mechanics. English, Spanish and German.

> For education and research. Not a medical device. The examples are simulated; exams a person opens are read on their device.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engines, chat, safety screen, server, benchmark
npm run build      # static site in dist/
```

`dist/` is a static site. It works on GitHub Pages, Netlify, Vercel or any web server, from any path. Without a server the chat works in basic mode: what code can answer, and no more.

### Connect a language model

```bash
cp .env.example .env          # set MODEL and the key of your provider
npm run build && npm run build:server
node --env-file=.env dist-server/index.js   # http://127.0.0.1:8787
```

The first choice is your own model: `MODEL_BASE_URL` points to any `/chat/completions` server, such as Ollama, llama.cpp or vLLM, and no outside AI provider takes part. `docker compose up` starts one next to the app. `PROVIDER=claude` uses a hosted model instead. [docs/MODELO.md](docs/MODELO.md) has the path from an open model to PhasorA's own, in Spanish. Keys stay on the server. Set `ACCESS_CODE` before you open the server to others. A `Dockerfile` is included, and `render.yaml` puts a private copy on the internet: [docs/INTERNET.md](docs/INTERNET.md), in Spanish.

## What is inside

- **Entry.** Welcome, account, space, plan and payment. All simulated: it asks for no password or card. See [docs/PLANES.md](docs/PLANES.md).
- **Chat.** The app opens on it. Code answers the time, dates, sums and memory; the model does the talking. See [docs/CHAT.md](docs/CHAT.md).
- **Four spaces.** Patient, student, clinician and researcher. Each changes the tools, the wording, the safety rules and the look.
- **Twelve specialities.** Folders in `especialidades/`, in the open Agent Skills format. Each opens by itself when a question needs it. No health professional has reviewed them yet.
- **Memory.** Only what the person asks to keep, on their device, readable and deletable. Health facts always ask first.
- **Clinical assistant.** Case, differential, notes, referrals and twelve calculators with their source.
- **Exams.** Opens PDF, photos, DICOM and scan discs, compares lab values with the printed range, shows scans, and sends them for review only when asked. Also reads the health export of a watch.
- **Learn.** Twelve micro-lessons with a live experiment and a concept check, and an exercise to name the fault of a scan. Each lesson opens its exact scenario in the Lab.
- **Lab.** Parameters, script, viewport, signals and copilot share one state. Moving a control updates the script, and editing the script moves the control.
- **Models & Stack.** Seventeen tools with architecture, licence and a snippet, and **PhasorA-Bench**: 100 scans with a hidden fault to find and repair. See [docs/BENCH.md](docs/BENCH.md).
- **Experiments.** A prediction first, then the simulator, and a notebook that exports to CSV.
- **Applications.** Five clinical scenarios, solved when the page opens.

The Lab has a simple and a full view. Share writes the full state in the URL. Export produces a runnable script, a JSON configuration, and a figure in PNG or SVG.

## Structure

```
src/
  engines/      pure TypeScript, no React
    mri/        contrast, sampling, motion, TV, PhasorNet inference, metrics
    neuro/      EEG synthesis, filters, FastICA, LDA
    biomech/    finite elements, constitutive law, pump, membrane, lung, PINN
    codegen/    Julia and Python scripts from the current parameters
    shared/     FFT, linear algebra, random numbers
  workers/      runs the engines off the main thread
  services/     chat, safety screen, exam and watch readers, copilot, simulation runner, export
  store/        state, memory, navigation and shareable URLs
  data/         lessons, models, applications, ranges, network weights
  i18n/         en, es, de: a missing translation is a compile error
  components/   layout, entry, skills, patient, clinic, exam, chat, lab, learn, models, applications, charts, ui
especialidades/ the twelve specialities the chat can open
server/         model server: streaming, access code, limits, literature search
bench/          benchmark command line, 100 everyday messages, symptom check and training drafts
prototype/      the app inside phone, tablet, web and Windows frames
ml/             PhasorNet training and export, in PyTorch
  llm/          fine-tuning a language model with reviewed conversations
docs/           physics, chat, benchmark, plans and roadmap
tests/          Vitest
```

`sh prototype/build.sh` builds the device prototype into `prototype/out/` (needs Playwright, and Pillow for the photos).

It installs as an app on phones and computers, and opens offline after the first visit.

The working name lives in `src/data/brand.ts`, `index.html`, `package.json` and `public/`.

## Credits

- Brain anatomy: resampled from KomaMRI.jl (MIT, © 2020 Carlos Castillo Passi), derived from the [BrainWeb](https://brainweb.bic.mni.mcgill.ca/) digital phantom, McGill University.
- Generated scripts use KomaMRI.jl, PyTorch, MNE-Python, SciPy and scikit-fem.
- Fonts: Archivo and IBM Plex Mono, SIL Open Font License.

This project is independent. It is not affiliated with KomaMRI, iHEALTH or any university.

All rights reserved. Third-party parts keep their own licences.
