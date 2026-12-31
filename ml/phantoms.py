"""Digital phantoms used to train PhasorNet.

Brain anatomy comes from the BrainWeb-derived label volume distributed with
KomaMRI.jl (MIT). Cardiac anatomy is generated analytically. No patient data
is used anywhere in this pipeline.
"""
from __future__ import annotations

import numpy as np
from scipy import io, ndimage

N = 256
# Label codes in KomaMRI's brain3D.mat -> compact index (0 = air / no signal)
KOMA_LABELS = [0, 23, 46, 70, 93, 116, 139, 162, 185, 209, 232, 255]
HELD_OUT = range(160, 201)  # slab around the slice shipped in the web app (z = 180)


def load_brain(path: str) -> np.ndarray:
    vol = io.loadmat(path)["data"]
    lut = np.zeros(256, np.uint8)
    for i, code in enumerate(KOMA_LABELS):
        lut[code] = i
    return lut[vol]


def _resample_labels(lab: np.ndarray, rng: np.random.Generator, size: int) -> np.ndarray:
    ang, scale = rng.uniform(-0.35, 0.35), rng.uniform(0.85, 1.15)
    fov = 460 * scale
    c, s = np.cos(ang), np.sin(ang)
    g = (np.arange(size) - size / 2 + 0.5) / size * fov
    yy, xx = np.meshgrid(g, g, indexing="ij")
    sy, sx = rng.uniform(-15, 15, 2)
    # low-frequency elastic warp, so the network cannot memorise one skull
    def bump():
        f = ndimage.zoom(rng.normal(size=(5, 5)), size / 5, order=3)
        return f * rng.uniform(0, 9)
    y = c * yy - s * xx + lab.shape[0] / 2 + sy + bump()
    x = s * yy + c * xx + lab.shape[1] / 2 + sx + bump()
    out = ndimage.map_coordinates(lab, [y, x], order=0, mode="constant")
    return out[:, ::-1] if rng.random() < 0.5 else out


def _ellipse(yy, xx, cy, cx, ry, rx, th):
    c, s = np.cos(th), np.sin(th)
    u, v = (xx - cx) * c + (yy - cy) * s, -(xx - cx) * s + (yy - cy) * c
    return (u / rx) ** 2 + (v / ry) ** 2 < 1


def cardiac_labels(rng: np.random.Generator, size: int) -> np.ndarray:
    """Random short-axis thorax: fat, wall, lungs, liver, RV, myocardium, LV, papillaries."""
    g = np.linspace(-1, 1, size)
    yy, xx = np.meshgrid(g, g, indexing="ij")
    j = lambda a: rng.uniform(-a, a)
    lab = np.zeros((size, size), np.uint8)
    lab[_ellipse(yy, xx, 0, 0, 0.72 + j(0.06), 0.92 + j(0.05), j(0.1))] = 1
    lab[_ellipse(yy, xx, 0, 0, 0.64 + j(0.05), 0.84 + j(0.05), j(0.1))] = 2
    lab[_ellipse(yy, xx, -0.02, -0.42 + j(0.05), 0.5 + j(0.06), 0.33 + j(0.05), j(0.2))] = 3
    lab[_ellipse(yy, xx, -0.02, 0.42 + j(0.05), 0.5 + j(0.06), 0.33 + j(0.05), j(0.2))] = 3
    if rng.random() < 0.7:
        lab[_ellipse(yy, xx, 0.42 + j(0.1), -0.45 + j(0.1), 0.25, 0.4, j(0.3))] = 4
    cy, cx = -0.05 + j(0.12), 0.12 + j(0.12)
    r = rng.uniform(0.16, 0.26)
    w = rng.uniform(0.05, 0.1)
    e = rng.uniform(0.88, 1.12)
    lab[_ellipse(yy, xx, cy + 0.02, cx - r, r * 1.25, r * 1.15, j(0.5))] = 5
    lab[_ellipse(yy, xx, cy + 0.02, cx - r, r * 1.12, r * 1.02, j(0.5))] = 6
    lab[_ellipse(yy, xx, cy, cx, (r + w) * e, r + w, 0)] = 5
    lab[_ellipse(yy, xx, cy, cx, r * e, r, 0)] = 6
    for a in (rng.uniform(0.3, 1.0), rng.uniform(2.2, 3.2)):
        lab[_ellipse(yy, xx, cy + 0.62 * r * np.sin(a), cx + 0.62 * r * np.cos(a), 0.035, 0.03, j(1))] = 5
    lab[_ellipse(yy, xx, 0.42 + j(0.04), 0.05 + j(0.05), 0.12, 0.13, 0)] = 7
    lab[_ellipse(yy, xx, 0.3 + j(0.04), 0.2 + j(0.05), 0.06, 0.06, 0)] = 6
    return lab


def ellipses_labels(rng, size):
    g = np.linspace(-1, 1, size)
    yy, xx = np.meshgrid(g, g, indexing="ij")
    lab = np.zeros((size, size), np.uint8)
    for i in range(1, 12):
        k = 0.9 if i == 1 else rng.uniform(0.03, 0.5)
        lab[_ellipse(yy, xx, 0 if i == 1 else rng.uniform(-.6, .6), 0 if i == 1 else rng.uniform(-.6, .6),
                     k * rng.uniform(.5, 1), k * rng.uniform(.5, 1), rng.uniform(0, 3.1))] = i
    return lab


def random_image(brain: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Complex image in [0, 1] magnitude with partial volume, texture and smooth phase."""
    size, u = N * 2, rng.random()
    if u < 0.6:
        while True:
            z = int(rng.integers(95, 275))
            if z not in HELD_OUT:
                break
        lab = _resample_labels(brain[:, :, z], rng, size)
        lut = rng.uniform(0.05, 1.0, 12)
        lut[0] = 0
        lut[7] = rng.uniform(0, 0.05)
        if rng.random() < 0.6:  # keep plausible WM/GM/CSF orderings most of the time
            wm = rng.uniform(0.25, 0.7)
            gm = wm * rng.uniform(0.7, 1.45)
            lut[3], lut[2], lut[1] = wm, gm, rng.uniform(0.02, 0.25) if rng.random() < 0.4 else rng.uniform(0.75, 1.0)
    elif u < 0.88:
        lab = cardiac_labels(rng, size)
        lut = np.array([0, rng.uniform(.4, 1), rng.uniform(.15, .5), rng.uniform(0, .06), rng.uniform(.2, .5),
                        rng.uniform(.2, .55), rng.uniform(.5, 1), rng.uniform(.1, .4), 0, 0, 0, 0])
    else:
        lab, lut = ellipses_labels(rng, size), np.r_[0, rng.uniform(0, 1, 11)]
    img = lut[lab].reshape(N, 2, N, 2).mean((1, 3))
    tex = ndimage.zoom(rng.normal(size=(32, 32)), N / 32, order=1)
    bias = ndimage.zoom(rng.normal(size=(4, 4)), N / 4, order=3)
    img = img * (1 + 0.03 * tex) * np.clip(1 + 0.1 * bias, 0.6, 1.4)
    phase = ndimage.zoom(rng.normal(size=(4, 4)), N / 4, order=3) * rng.uniform(0, 0.8)
    img = np.clip(img, 0, None) / max(img.max(), 1e-6)
    return (img * np.exp(1j * phase)).astype(np.complex64)
