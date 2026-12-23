"""Bakes a sheet of volumetric cumulus clouds with six-way lighting.

Each cloud is a 3D density field (metaball cauliflower eroded with noise). For every axis
the transmittance is an exact cumulative sum, so light from left/right/top/bottom/front/back
is baked separately and mixed at runtime from the real sun direction.
  clouds_a.webp  R = lit from right, G = lit from left, B = lit from top
  clouds_b.webp  R = lit from behind (silver lining), G = alpha, B = lit from the viewer's side
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter

W, H, D = 320, 160, 128
COLS, ROWS = 4, 2

def noise3(shape, cells, rng):
    g = rng.random([c + 3 for c in cells])
    z = zoom(g, [(s) / (c) for s, c in zip(shape, cells)], order=3)[: shape[0], : shape[1], : shape[2]]
    return z

def fbm(shape, base, rng, octaves=4):
    out = np.zeros(shape, np.float32); a = 1.0; n = 0
    for i in range(octaves):
        cells = [max(2, int(b * 2 ** i)) for b in base]
        out += a * noise3(shape, cells, rng).astype(np.float32); n += a; a *= 0.55
    return out / n

def cloud(seed):
    rng = np.random.default_rng(seed)
    y, x, z = np.meshgrid(np.linspace(0, 1, H), np.linspace(-1, 1, W), np.linspace(-0.8, 0.8, D), indexing="ij")
    y = 1 - y  # up
    f = np.full(x.shape, -9.0, np.float32)
    towers = rng.integers(3, 6)
    puffs = []
    for t in range(towers):
        cx = rng.uniform(-0.55, 0.55); top = rng.uniform(0.35, 0.86) * (1 - 0.45 * abs(cx)); 
        n = rng.integers(5, 9)
        for i in range(n):
            h = i / (n - 1)
            r = (0.30 * (1 - 0.55 * h) + 0.03) * rng.uniform(0.8, 1.15)
            puffs.append((cx + rng.normal(0, 0.09 + 0.05 * h), 0.10 + top * h * 0.86, rng.normal(0, 0.18), r))
    for i in range(10):
        a = rng.uniform(-0.8, 0.8); puffs.append((a, 0.13 + rng.uniform(0, 0.05), rng.normal(0, 0.2), rng.uniform(0.12, 0.2) * (1.1 - abs(a) * 0.6)))
    k = 0.045
    acc = np.zeros(x.shape, np.float32)
    for cx, cy, cz, r in puffs:
        d = np.sqrt((x - cx) ** 2 + ((y - cy) * 1.05) ** 2 + (z - cz) ** 2) - r
        acc += np.exp(np.clip(-d / k, -30, 30))
    f = k * np.log(acc + 1e-9)          # smooth union, >0 inside
    n = fbm(x.shape, (6, 10, 6), rng, 4)
    f = f + (n - 0.5) * 0.26
    base = np.clip((y - 0.045 - 0.02 * noise3(x.shape, (3, 14, 6), rng)) / 0.05, 0, 1)
    dens = np.clip(f / 0.05, 0, 1) * base
    edge = np.clip((1 - np.abs(x)) / 0.08, 0, 1) * np.clip((1 - y) / 0.05, 0, 1)
    dens *= edge
    dens = gaussian_filter(dens, 0.7).astype(np.float32)
    ext = 0.16
    def T(axis, flip):
        d = np.flip(dens, axis) if flip else dens
        c = np.cumsum(d, axis=axis) - d
        c = np.flip(c, axis) if flip else c
        # Two lobes imitate multiple scattering: a sharp one and a deep soft one.
        soft = gaussian_filter(c, 3)
        return 0.62 * np.exp(-c * ext * 0.55) + 0.38 * np.exp(-soft * ext * 0.10)
    lights = {"right": T(1, True), "left": T(1, False), "top": T(0, False), "back": T(2, True), "front": T(2, False)}
    tau = np.cumsum(dens, axis=2) * ext * 1.5
    vis = np.exp(-(tau - dens * ext * 1.5)) * (1 - np.exp(-dens * ext * 1.5))
    alpha = 1 - np.exp(-tau[..., -1])
    out = {k2: (vis * v).sum(2) / np.maximum(alpha, 1e-3) for k2, v in lights.items()}
    # Silver lining: thin parts glow when lit from behind.
    out["back"] = np.clip(np.exp(-tau[..., -1] * 0.55) * 1.3, 0, 1)
    return out, alpha

def main(out_dir):
    A = np.zeros((ROWS * H, COLS * W, 3), np.float32); B = np.zeros_like(A)
    for i in range(COLS * ROWS):
        o, a = cloud(100 + i * 7)
        r, c = divmod(i, COLS)
        s = (slice(r * H, (r + 1) * H), slice(c * W, (c + 1) * W))
        A[s] = np.stack([o["right"], o["left"], o["top"]], -1)
        B[s] = np.stack([o["back"], a, o["front"]], -1)
    # Bleed colour outwards under transparent pixels so mipmaps stay clean.
    al = B[..., 1:2]
    for ch in (A,):
        bl = gaussian_filter(ch * al, (6, 6, 0)) / np.maximum(gaussian_filter(al, (6, 6, 0)), 1e-3)
        ch[:] = np.where(al > 0.05, ch, bl)
    for n, im in (("clouds_a", A), ("clouds_b", B)):
        Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f"{out_dir}/{n}.webp", quality=88, method=6)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "public/tex")
