"""Gridded k-space masks. Same families as src/engines/mri/sampling.ts."""
import numpy as np

N = 256


def _radius():
    g = np.arange(N) - N / 2
    return np.hypot(*np.meshgrid(g, g, indexing="ij")) / (N / 2)


R = _radius()


def cartesian(accel, rng):
    m = np.zeros((N, N), bool)
    r = int(round(accel))
    m[int(rng.integers(0, r)) :: r] = True
    m[N // 2 - 10 : N // 2 + 10] = True
    return m


def poisson(accel, rng):
    """Variable-density random sampling with a fully sampled centre."""
    target = N * N / accel
    p = (1 - np.clip(R, 0, 1)) ** rng.uniform(1.5, 3.0) + 0.02
    lo, hi = 0.0, 1e4
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if np.minimum(p * mid, 1).sum() < target else (lo, mid)
    m = rng.random((N, N)) < p * lo
    m[R < 0.08] = True
    return m


def radial(accel, rng):
    m = np.zeros((N, N), bool)
    t = np.arange(-N / 2, N / 2, 0.5)
    a = rng.uniform(0, np.pi)
    target = N * N / accel
    while m.sum() < target:
        for _ in range(4):
            y = np.clip(np.round(N / 2 + t * np.sin(a)), 0, N - 1).astype(int)
            x = np.clip(np.round(N / 2 + t * np.cos(a)), 0, N - 1).astype(int)
            m[y, x] = True
            a += np.pi * 0.6180339887
    return m


def spiral(accel, rng):
    """Variable-density spiral, 16 interleaves, turns solved for the target coverage."""
    arms, target = 16, min(N * N / accel, 0.96 * np.pi * (N / 2) ** 2)
    rot = rng.uniform(0, 2 * np.pi)

    def draw(turns):
        m = R < 0.08
        s = np.linspace(0, 1, int(turns * N * 5) + 400)
        for i in range(arms):
            th = 2 * np.pi * (i / arms + turns * s) + rot
            r = N / 2 * s**1.5
            y = np.clip(np.round(N / 2 + r * np.sin(th)), 0, N - 1).astype(int)
            x = np.clip(np.round(N / 2 + r * np.cos(th)), 0, N - 1).astype(int)
            m[y, x] = True
        return m

    lo, hi = 0.2, 16.0
    for _ in range(8):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if draw(mid).sum() < target else (lo, mid)
    return draw(hi)


def random_mask(rng):
    accel = rng.uniform(1.5, 8.0)
    m = [cartesian, poisson, radial, spiral][int(rng.choice(4, p=[0.3, 0.3, 0.2, 0.2]))](accel, rng)
    if rng.random() < 0.12:  # reduced acquisition matrix
        k = rng.choice([0.25, 0.5, 0.75])
        g = np.abs(np.arange(N) - N / 2) <= k * N / 2
        m = m & g[:, None] & g[None, :]
    return m
