"""A small painterly renderer (after Hertzmann 1998): strokes from large to small brushes,
following the direction of the forms in a reference. Everything wraps, so results tile."""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

def tile_noise(n, freqs, rng, gain=0.5):
    """Periodic value-noise fbm, n x n, 0..1."""
    out = np.zeros((n, n), np.float32); amp = 1.0; tot = 0
    yy, xx = np.mgrid[0:n, 0:n] / n
    for f in freqs:
        g = rng.random((f, f)).astype(np.float32)
        out += amp * map_coordinates(g, [yy * f, xx * f], order=3, mode="grid-wrap"); tot += amp; amp *= gain
    return out / tot

def norm(a, lo=2, hi=98):
    p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p + 1e-9), 0, 1)

_brush_cache = {}
def brush(length, width, rng):
    """A bristly dab, returned as alpha of shape (2*length, 2*length) pointing along +x."""
    key = (length, width)
    lst = _brush_cache.setdefault(key, [])
    if len(lst) < 6:
        s = 2 * length; y, x = np.mgrid[0:s, 0:s].astype(np.float32); x = (x - length) / length; y = (y - length) / width
        streak = gaussian_filter(rng.random((s, 6 * s)), (0.8, s * 0.6))[:, :s]; streak = norm(streak)
        body = np.clip((1 - np.abs(x) ** 3 - np.abs(y) ** 2.2) * 2.6, 0, 1)
        lst.append((body * (0.55 + 0.45 * streak)).astype(np.float32))
    return lst[rng.integers(len(lst))]

def paint(ref, brushes=((40, 13), (20, 7), (10, 3.5)), seed=0, jitter=0.10, flow=None, strength=0.85, density=1.0):
    """ref: n x n (x c) float array 0..1. Returns the painted version, tileable."""
    rng = np.random.default_rng(seed)
    ref = ref.astype(np.float32); mono = ref.ndim == 2
    if mono: ref = ref[..., None]
    n = ref.shape[0]
    canvas = gaussian_filter(ref, (n / 24, n / 24, 0), mode="wrap")
    lum = ref.mean(-1)
    for L, W in brushes:
        s = gaussian_filter(lum, L * 0.35, mode="wrap")
        gy, gx = np.gradient(s)
        ang = np.arctan2(gx, -gy)
        conf = np.hypot(gx, gy); conf = conf / (np.percentile(conf, 90) + 1e-9)
        blur = gaussian_filter(ref, (W * 0.5, W * 0.5, 0), mode="wrap")
        step = max(2, int(W * 0.95 / density)); gridn = n // step
        order = rng.permutation(gridn * gridn)
        for o in order:
            cy = (o // gridn + rng.random()) * step; cx = (o % gridn + rng.random()) * step
            iy, ix = int(cy) % n, int(cx) % n
            a = ang[iy, ix] if conf[iy, ix] > 0.25 else (flow[iy, ix] if flow is not None else rng.random() * np.pi)
            a += rng.normal(0, 0.18)
            colr = blur[iy, ix] * (1 + rng.normal(0, jitter)) + rng.normal(0, jitter * 0.25)
            b = brush(L, W, rng); h = L
            c, si = np.cos(a), np.sin(a)
            yy, xx = np.mgrid[-h:h, -h:h].astype(np.float32)
            u = xx * c + yy * si + h; v = -xx * si + yy * c + h
            iu = np.clip(u, 0, 2 * h - 1).astype(np.int32); iv = np.clip(v, 0, 2 * h - 1).astype(np.int32)
            m = (b[iv, iu] * ((u >= 0) & (u < 2 * h) & (v >= 0) & (v < 2 * h)) * strength)[..., None]
            ys = (np.arange(-h, h) + int(cy)) % n; xs = (np.arange(-h, h) + int(cx)) % n
            sub = canvas[np.ix_(ys, xs)]
            canvas[np.ix_(ys, xs)] = sub * (1 - m) + colr * m
    return canvas[..., 0] if mono else canvas
