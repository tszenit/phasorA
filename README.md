# PhasorA

Computational lab for biomedical engineering, in the browser: MRI physics and reconstruction, EEG decoding, and cardiac and lung mechanics. English, Spanish and German.

> For education and research. All data are simulated. Not a medical device.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engines, generated code, copilot, network parity
npm run build      # static site in dist/
```

`dist/` is a static site. It works on GitHub Pages, Netlify, Vercel or any web server, from any path.

## What is inside

- **Learn.** Twelve micro-lessons with a live experiment and a concept check. Each opens its exact scenario in the Lab.
- **Lab.** Parameters, script, viewport, signals and copilot share one state. Moving a control updates the script, and editing the script moves the control.
- **Models & Stack.** Seventeen tools with architecture, licence and a snippet.
- **Applications.** Five clinical scenarios, solved when the page opens.

Three levels change the depth: Explorer, Engineering and Research. Share writes the full state in the URL. Export produces a runnable script, a JSON configuration, and a figure in PNG or SVG.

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
  services/     copilot, simulation runner, export
  store/        state and shareable URLs
  data/         lessons, models, applications, ranges, network weights
  i18n/         en, es, de: a missing translation is a compile error
  components/   layout, lab, learn, models, applications, charts, ui
ml/             PhasorNet training and export, in PyTorch
docs/           PHYSICS.md: models, assumptions and sources
tests/          Vitest
```

The working name lives in `src/data/brand.ts`, `index.html`, `package.json` and `public/`.

## Credits

- Brain anatomy: resampled from KomaMRI.jl (MIT, © 2020 Carlos Castillo Passi), derived from the [BrainWeb](https://brainweb.bic.mni.mcgill.ca/) digital phantom, McGill University.
- Generated scripts use KomaMRI.jl, PyTorch, MNE-Python, SciPy and scikit-fem.
- Fonts: Archivo and IBM Plex Mono, SIL Open Font License.

This project is independent. It is not affiliated with KomaMRI, iHEALTH or any university.

All rights reserved. Third-party parts keep their own licences.
