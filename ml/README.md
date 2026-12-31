# PhasorNet-0

Unrolled reconstruction network for undersampled MRI. Six cascades alternate a small CNN with a data-consistency step ([MoDL](https://arxiv.org/abs/1712.02862) family). 84,732 parameters, trained in PyTorch on a CPU in 45 minutes, exported as 16-bit weights and executed in the browser by `src/engines/mri/phasorNet.ts`. A test checks that the TypeScript output matches PyTorch.

## Data

Digital phantoms only: random slices, contrasts and deformations of the BrainWeb-derived volume distributed with KomaMRI.jl, plus analytic cardiac slices. Slices 160–200 of the brain volume, which surround the one shown in the app, were excluded from training. No patient data was used.

## Results

PSNR in dB / SSIM, on the slices shown in the app. Total variation (TV) uses the λ with the best PSNR for each row, chosen with the reference image, so it is a favourable baseline.

| Acquisition | Zero-filled | TV, best λ | PhasorNet-0 |
| --- | --- | --- | --- |
| Brain 1.5 T, Poisson, R 4 | 25.1 / 0.507 | 30.7 / 0.765 (λ 0.001) | 29.4 / 0.944 |
| Brain 1.5 T, Cartesian, R 4 | 21.0 / 0.424 | 23.5 / 0.677 (λ 0.008) | 24.4 / 0.811 |
| Brain 1.5 T, radial, R 4 | 23.1 / 0.429 | 30.3 / 0.778 (λ 0.003) | 29.0 / 0.929 |
| Brain 1.5 T, spiral, R 6 | 19.8 / 0.289 | 23.6 / 0.535 (λ 0.008) | 24.5 / 0.800 |
| Brain 0.55 T, Poisson, R 4 | 24.1 / 0.452 | 27.0 / 0.580 (λ 0.02) | 27.9 / 0.905 |
| Brain 0.05 T, Poisson, R 2, 10 mm, 16 averages, 128² | 18.6 / 0.244 | 20.6 / 0.301 (λ 0.05) | 23.2 / 0.775 |
| Cardiac 1.5 T, radial, R 3 | 25.6 / 0.433 | 36.7 / 0.829 (λ 0.008) | 35.7 / 0.972 |
| Cardiac 0.55 T, spiral, R 4 | 18.1 / 0.255 | 25.3 / 0.507 (λ 0.02) | 29.7 / 0.936 |

TV has the higher PSNR at moderate acceleration and good SNR. The network has the higher PSNR when noise or coherent aliasing dominates, and the higher SSIM in every row, largely because it empties the background.

## Limits

- The brain test slice was held out, but it belongs to the **same digital subject** as the training slices. The cardiac test image comes from the same generator as its training data. These numbers do not measure generalisation to other people.
- Phantoms have flat tissue and no lesions. The network has never seen pathology and may smooth it away or invent structure.
- One coil and real-valued images. Clinical data are multi-coil with phase.
- Not a medical device. Next step: train and test on [fastMRI](https://fastmri.med.nyu.edu/) raw data, split by patient.

## Reproduce

```bash
pip install -r ml/requirements.txt
git clone --depth 1 https://github.com/JuliaHealth/KomaMRI.jl
python ml/train.py --brain KomaMRI.jl/KomaMRIBase/src/datatypes/phantom/brain3D.mat --minutes 45
python ml/export.py ml/phasornet.pt
```
