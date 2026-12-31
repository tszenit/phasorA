# Models, assumptions and sources

What each engine computes, where its numbers come from and what it leaves out. Everything runs in the browser and is deterministic: the same parameters give the same result.

## MRI

| Step | Model |
| --- | --- |
| Contrast | Steady-state equations for spin echo, spoiled gradient echo and balanced SSFP, per tissue |
| Noise | σ from Hoult & Lauterbur scaling: signal ∝ B₀², coil noise power ∝ √B₀, body noise power ∝ B₀² |
| Sampling | Cartesian, variable-density Poisson disc, radial, spiral, on a 256×256 grid |
| Motion | Respiratory (Lujan sin⁴) or stepwise rigid head motion, applied to k-space by acquisition order |
| Correction | Self-gating, or iterative non-rigid compensation with a 6 % error in the motion estimate |
| Reconstruction | Zero filling; total variation with FISTA; PhasorNet-0 (see [ml/README.md](../ml/README.md)) |

**Relaxation times.** 50 mT from [O’Reilly & Webb](https://doi.org/10.1002/mrm.29009); 0.55 T from [Campbell-Washburn et al.](https://doi.org/10.1148/radiol.2019190452); 1.5 and 3 T from [Stanisz et al.](https://doi.org/10.1002/mrm.20605). Myocardium, blood and fat at 0.55 T were cross-checked with a notebook published with KomaMRI.jl.

**Verify before quoting.** The grey- and white-matter values at 0.55 T and the 1.5/3 T values were entered from secondary sources, without checking them against the original tables. Entries marked `x` in `src/engines/mri/tissue.ts` are extrapolated between fields: CSF above 50 mT, skin, bone and marrow at every field, and some values for fat, muscle, vessels, myocardium, blood, liver and lung.

**Not modelled.** Multiple coils, off-resonance and banding, eddy currents, gridding error of non-Cartesian trajectories (samples sit on the grid), slice profile, SAR.

## Neuroengineering

EEG for 11 channels is generated from pink cortical noise, mu (10.6 Hz) and beta (21 Hz) rhythms over C3 and C4, an occipital alpha rhythm, blinks, temporal muscle activity and 50 Hz mains. Imagery reduces mu and beta on the opposite side ([Pfurtscheller & Lopes da Silva](https://doi.org/10.1016/S1388-2457(99)00141-8)), with trial-to-trial variability.

Processing: zero-phase Butterworth filter and notch, FastICA with automatic exclusion of ocular and muscular components ([Jung et al.](https://doi.org/10.1111/1469-8986.3720163)), Welch spectra, and shrinkage LDA on log band power with 6-fold cross-validation over 72 separate calibration trials.

**Chosen for teaching, not fitted to recordings:** source amplitudes, mixing weights and the variability that sets decoder accuracy. SNR compares the cleaned signal with the known cortical signal, which is impossible with a real recording.

## Heart

| Part | Model |
| --- | --- |
| Wall | Plane-strain finite elements, 512 quadrilaterals, Newton with follower load, reduced volumetric integration |
| Material | Isotropic exponential matrix plus one fibre family, after [Holzapfel & Ogden](https://doi.org/10.1098/rsta.2009.0091). Fibre helix varies linearly through the wall |
| Pump | Time-varying elastance ([Suga & Sagawa](https://doi.org/10.1161/01.RES.35.1.117)) against a three-element Windkessel |
| Membrane | Bueno-Orovio et al. (2008) minimal model on a one-dimensional cable |
| Inverse | Physics-informed network, 1D axisymmetric linear elasticity, exact derivatives ([Raissi et al.](https://doi.org/10.1016/j.jcp.2018.10.045)) |

The inner wall uses a radius of 22.5 mm and a thickness of 9.6 mm. The solver was compared with the Lamé solution and with the exported scikit-fem script, which reaches the same cavity radius (25.43 mm at 4 kPa).

**Simplifications.** The mesh, the pump and the membrane are separate models that share parameters; they are not coupled. The link between modulus and the diastolic curve is phenomenological. The PINN data are synthetic and use the linear model, not the hyperelastic mesh.

## Lung

One compartment. The open volume shrinks with injury while specific elastance stays at 13.5 cmH₂O ([Chiumello et al.](https://doi.org/10.1164/rccm.200710-1589OC)), with a stiffening term near total capacity. Predicted body weight 70 kg, resting volume 2.4 L, chest wall 5 cmH₂O/L, resistance 10 cmH₂O·s/L, square flow of 0.8 L/s. The stiffening term, chest wall and resistance are assumed typical values.

Warnings use published associations: driving pressure above 15 cmH₂O ([Amato et al.](https://doi.org/10.1056/NEJMsa1410639)) and mechanical power above 17 J/min ([Serpa Neto et al.](https://doi.org/10.1007/s00134-018-5375-6)). Power follows [Gattinoni et al.](https://doi.org/10.1007/s00134-016-4505-2), simplified for square flow.

**Not modelled.** Recruitment by PEEP, gas exchange, regional differences. The deforming ring is an idealised wall loaded by transpulmonary pressure, not an airway segmentation.

## Copilot

The built-in copilot is a set of rules over the live parameters and metrics, in `src/services/copilot.ts`. It is not a language model. Tests check that the main fixes in each discipline improve the metric they target. To connect a model, set `VITE_COPILOT_URL` to a server of yours that receives the state as JSON and returns the same `Insight` list.
