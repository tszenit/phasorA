import { MAINS, type NeuroParams } from "../neuro/types";

const n = (v: number, d = 3) => String(Number(v.toFixed(d)));

const header = (p: NeuroParams) => `# Protocol
LOW_CUT  = ${n(p.lowCut)}     # Hz
HIGH_CUT = ${n(p.highCut)}      # Hz
NOTCH    = ${p.notch}      # Hz, 0 = off
EOG_UV   = ${n(p.eog)}      # blink peak at Fp1/Fp2
EMG_UV   = ${n(p.emg)}      # muscle artefact RMS
ERD      = ${n(p.erd)}     # mu/beta suppression during imagery
USE_ICA  = ${p.ica ? 1 : 0}
FS, TRIAL_S, CUE_S = 250, 4.0, 0.5
CH = ["Fp1", "Fp2", "F3", "F4", "C3", "Cz", "C4", "P3", "P4", "O1", "O2"]
rng = np.random.default_rng(7)
`;

const simulate = `
# Simulated montage: replace \`x\` (channels x samples, uV) with your own recording
POS = np.array([[-.28, .86], [.28, .86], [-.38, .46], [.38, .46], [-.5, 0], [0, 0], [.5, 0],
                [-.38, -.46], [.38, -.46], [-.28, -.86], [.28, -.86]])
labels = np.tile([0, 1, 2], 24)                 # left, right, rest
N = int(len(labels) * TRIAL_S * FS)
t = np.arange(N) / FS


def spread(cx, cy, w):
    return np.exp(-((POS - [cx, cy]) ** 2).sum(1) / (2 * w**2))


def rhythm(f, bw):
    r = np.exp(-np.pi * bw / FS)
    s = lfilter([1], [1, -2 * r * np.cos(2 * np.pi * f / FS), r**2], rng.normal(size=N + 500))[500:]
    return s / s.std()


def pink():
    s = sum(np.sqrt(1 - a**2) * lfilter([1], [1, -a], rng.normal(size=N + 5000))[5000:] for a in (.9995, .997, .98, .9, .5))
    return s / s.std()


trial, tau = (t // TRIAL_S).astype(int), t % TRIAL_S
x = sum(5.5 * np.outer(spread(cx, cy, .45), pink()) for cx, cy in
        [(-.6, .5), (.6, .5), (0, .1), (-.5, -.5), (.5, -.5), (0, -.9)])
for side, cls in ((-.5, 1), (.5, 0)):           # C3 desynchronises for right, C4 for left
    idle = np.exp(.42 * rng.normal(size=len(labels)))[trial]
    effort = np.clip(ERD * (1 + .35 * rng.normal(size=len(labels))), 0, .95)[trial]
    gain = idle * np.where((labels[trial] == cls) & (tau > CUE_S + .4), 1 - effort, 1)
    x += np.outer(spread(side, 0, .27), gain * (8.5 * rhythm(10.6, 1.6) + 3.4 * rhythm(21, 4)))
x += 9 * np.outer(spread(0, -1, .42), rhythm(9.8, 1.4))
blink = sum(np.exp(-.5 * ((t - c) / .09) ** 2) for c in np.arange(.9, N / FS, 3.1) + rng.uniform(-.8, .8, len(np.arange(.9, N / FS, 3.1))))
muscle = lfilter([1, -.72], [1], rng.normal(size=N)) * (.35 + .9 * (np.sin(2 * np.pi * t / 5.3) > .35))
x += EOG_UV * 1.15 * np.outer(spread(0, 1.05, .42), blink) + EMG_UV * np.outer(spread(-.75, .42, .38), muscle)
x += 7 * np.sin(2 * np.pi * ${MAINS} * t) + .6 * rng.normal(size=x.shape)
`;

/** MNE-Python pipeline: filter, notch, ICA, PSD, epochs, CSP + LDA. */
export function mneScript(p: NeuroParams): string {
  return `import mne
import numpy as np
from mne.decoding import CSP
from mne.preprocessing import ICA
from scipy.signal import lfilter
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline

mne.set_log_level("WARNING")

${header(p)}${simulate}
info = mne.create_info(CH, FS, "eeg").set_montage("standard_1020")
raw = mne.io.RawArray(x * 1e-6, info)

# Zero-phase filtering
raw.filter(LOW_CUT, HIGH_CUT)
if NOTCH and NOTCH < FS / 2:
    raw.notch_filter(NOTCH)

# Independent components: ocular from frontal channels, muscle from the spectrum
if USE_ICA:
    ica = ICA(n_components=len(CH), method="fastica", random_state=7, max_iter="auto")
    ica.fit(raw)
    ocular = ica.find_bads_eog(raw, ch_name=["Fp1", "Fp2"], measure="correlation", threshold=.6)[0]
    src = ica.get_sources(raw).get_data()
    psd, f = mne.time_frequency.psd_array_welch(src, FS, 1, 100, n_fft=500)
    share = lambda lo, hi: psd[:, (f >= lo) & (f < hi)].sum(1) / psd.sum(1)
    muscle_ics = np.flatnonzero((share(26, 100) > .38) & (share(7, 25) < .55))
    ica.exclude = sorted({int(i) for i in [*ocular, *muscle_ics]})
    print("excluded components:", ica.exclude)
    raw = ica.apply(raw.copy())

# Power spectral density over the motor cortex
spectrum = raw.compute_psd(method="welch", fmin=1, fmax=45, n_fft=2 * FS, picks=["C3", "C4"])
power, freqs = spectrum.get_data(return_freqs=True)
for name, lo, hi in [("theta", 4, 8), ("mu", 8, 13), ("beta", 13, 30), ("gamma", 30, 45)]:
    band = (freqs >= lo) & (freqs < hi)
    print(f"{name:>5}: {power[:, band].mean(0).sum() * (freqs[1] - freqs[0]) * 1e12:7.2f} uV^2")

# Motor-imagery decoder: common spatial patterns + LDA, cross-validated
onsets = (np.arange(len(labels)) * TRIAL_S * FS).astype(int)
events = np.c_[onsets, np.zeros_like(onsets), labels + 1]
epochs = mne.Epochs(raw, events, dict(left=1, right=2, rest=3), tmin=1.4, tmax=3.4, baseline=None, preload=True)
band = epochs.copy().filter(max(7, LOW_CUT), min(30, HIGH_CUT)).get_data()
clf = make_pipeline(CSP(n_components=4, reg="ledoit_wolf"), LinearDiscriminantAnalysis())
cv = StratifiedKFold(6, shuffle=True, random_state=0)
print(f"decoding accuracy: {cross_val_score(clf, band, epochs.events[:, 2], cv=cv).mean():.2f} (chance 0.33)")
`;
}

/** The same chain written with NumPy, SciPy and scikit-learn only. */
export function scipyScript(p: NeuroParams): string {
  return `import numpy as np
from scipy.signal import butter, filtfilt, iirnotch, lfilter, sosfiltfilt, welch
from scipy.stats import kurtosis
from sklearn.decomposition import FastICA
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.model_selection import StratifiedKFold, cross_val_score

${header(p)}${simulate}
# Zero-phase Butterworth band-pass and mains notch
clean = sosfiltfilt(butter(2, [LOW_CUT, HIGH_CUT], "bandpass", fs=FS, output="sos"), x)
if NOTCH and NOTCH < FS / 2:
    clean = filtfilt(*iirnotch(NOTCH, 30, FS), clean)

if USE_ICA:
    ica = FastICA(len(CH), whiten="unit-variance", random_state=7, max_iter=500)
    s = ica.fit_transform(clean.T).T
    f, psd = welch(s, FS, nperseg=500)
    share = lambda lo, hi: psd[:, (f >= lo) & (f < hi)].sum(1) / psd[:, f >= 1].sum(1)
    frontal = np.array([abs(np.corrcoef(c, clean[0] + clean[1])[0, 1]) for c in s])
    ocular = (frontal > .6) & (kurtosis(s, axis=1) > 1.5)
    muscle_ics = (share(26, 100) > .38) & (share(7, 25) < .55)
    print("ocular:", np.flatnonzero(ocular), " muscle:", np.flatnonzero(muscle_ics))
    s[ocular | muscle_ics] = 0
    clean = ica.inverse_transform(s.T).T

f, psd = welch(clean[[4, 6]], FS, nperseg=2 * FS)
psd = psd.mean(0)
for name, lo, hi in [("theta", 4, 8), ("mu", 8, 13), ("beta", 13, 30), ("gamma", 30, 45)]:
    print(f"{name:>5}: {psd[(f >= lo) & (f < hi)].sum() * (f[1] - f[0]):7.2f} uV^2")

# Log band power at C3/C4 in the imagery window, shrinkage LDA
trials = clean.reshape(len(CH), len(labels), -1)[[4, 6], :, int(1.4 * FS):int(3.4 * FS)]
f, psd = welch(trials, FS, nperseg=FS)
X = np.log(np.stack([psd[..., (f >= lo) & (f <= hi)].mean(-1) for lo, hi in ((9, 12), (18, 24))])).reshape(4, -1).T
clf = LinearDiscriminantAnalysis(solver="lsqr", shrinkage="auto")
cv = StratifiedKFold(6, shuffle=True, random_state=0)
print(f"decoding accuracy: {cross_val_score(clf, X, labels, cv=cv).mean():.2f} (chance 0.33)")
`;
}
