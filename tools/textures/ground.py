"""Painterly ground details. ground_a: R grass, G dirt, B sand. ground_b: R leaf litter, G rock, B snow."""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from painter import paint, tile_noise, norm
N = 512
which = sys.argv[1]; out = sys.argv[2]
rng = np.random.default_rng(5)
SS = 2

def wrap_draw(fn, count, size=N * SS):
    im = Image.new("L", (size, size), 0); 
    d = ImageDraw.Draw(im)
    for i in range(count):
        x, y = rng.random(2) * size
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                if -90 < x + ox < size + 90 and -90 < y + oy < size + 90: fn(d, x + ox, y + oy, i)
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.0

def leafpts(x, y, a, L, W):
    t = np.linspace(0, 1, 9); w = np.sin(t * np.pi) ** 0.85 * W
    c, s = np.cos(a), np.sin(a)
    up = [(x + c * (u - .5) * L - s * v, y + s * (u - .5) * L + c * v) for u, v in zip(t, w)]
    dn = [(x + c * (u - .5) * L + s * v, y + s * (u - .5) * L - c * v) for u, v in zip(t[::-1], w[::-1])]
    return up + dn

if which == "a":
    g = tile_noise(N, (6, 12, 24, 48, 96), rng, 0.72)
    grass = paint(norm(g), ((26, 6), (15, 3.5), (9, 2.2)), 1, 0.16)
    base = tile_noise(N, (5, 11, 23, 47, 90), rng, 0.6) * 0.8
    st = []
    def pebble(d, x, y, i):
        while len(st) <= i: st.append((rng.uniform(4, 17) ** 1.0, rng.uniform(.6, 1), rng.uniform(150, 235), rng.random() * 3))
        r, q, v, a = st[i]
        d.ellipse((x - r - 2, y - r * q - 1, x + r + 3, y + r * q + 4), fill=40)
        d.ellipse((x - r, y - r * q, x + r, y + r * q), fill=int(v)); d.ellipse((x - r * .6, y - r * q * .75, x + r * .35, y + r * q * .1), fill=min(255, int(v + 25)))
    pb = wrap_draw(pebble, 230)
    dirt = np.where(pb > 0.05, pb, norm(base) * 0.62)
    dirt = paint(gaussian_filter(dirt, 0.6, mode="wrap"), ((22, 8), (10, 4), (5, 2)), 2, 0.09)
    yy, xx = np.mgrid[0:N, 0:N] / N
    warp = tile_noise(N, (3, 6, 12), rng) * 1.1
    rip = 0.5 + 0.5 * np.sin((yy * 13 + warp * 2.2 + 0.25 * np.sin(xx * 2 * np.pi * 2)) * 2 * np.pi)
    sand = paint(norm(rip * 0.55 + tile_noise(N, (16, 40, 90), rng, .8) * 0.6), ((30, 6), (14, 3)), 3, 0.06)
    chans = [grass, dirt, sand]
else:
    data = []
    def leaf(d, x, y, i):
        while len(data) <= i:
            k = len(data) / 2300
            data.append((rng.random() * 6.28, rng.uniform(26, 46), rng.uniform(.30, .42), 60 + 165 * (0.35 * k + 0.65 * rng.random())))
        a, L, w, v = data[i]
        d.polygon(leafpts(x + 3, y + 4, a, L * 1.04, L * w * .62), fill=int(v * .25))
        d.polygon(leafpts(x, y, a, L, L * w * .6), fill=int(v))
        c, s = np.cos(a), np.sin(a); d.line((x - c * L * .48, y - s * L * .48, x + c * L * .45, y + s * L * .45), fill=int(min(255, v * 1.28)), width=2)
        for t in (-.25, -.08, .1, .26):
            px, py = x + c * L * t, y + s * L * t
            for sg in (-1, 1): d.line((px, py, px + c * L * .12 - sg * s * L * w * .42, py + s * L * .12 + sg * c * L * w * .42), fill=int(v * .8), width=1)
    litter = wrap_draw(leaf, 2300)
    litter = 0.55 * litter + 0.45 * paint(litter, ((9, 3), (6, 2)), 4, 0.05)
    # Rock: faceted cells with cracks, then brushed
    pts = rng.random((46, 2)); val = rng.random(46); tilt = rng.normal(0, 1, (46, 2))
    yy, xx = np.mgrid[0:N, 0:N] / N
    wx = xx + 0.05 * (tile_noise(N, (4, 9), rng) - .5); wy = yy + 0.05 * (tile_noise(N, (4, 9), rng) - .5)
    dd = np.full((46, N, N), 9., np.float32); rel = np.zeros((46, N, N), np.float32)
    for i, (px, py) in enumerate(pts):
        dx = (wx - px + .5) % 1 - .5; dy = (wy - py + .5) % 1 - .5
        dd[i] = np.hypot(dx * 1.5, dy); rel[i] = val[i] * .55 + .3 + (dx * tilt[i, 0] + dy * tilt[i, 1]) * 2.2
    o = np.argsort(dd, 0)[:2]; d1 = np.take_along_axis(dd, o[:1], 0)[0]; d2 = np.take_along_axis(dd, o[1:2], 0)[0]
    facet = np.take_along_axis(rel, o[:1], 0)[0]; crack = np.clip((d2 - d1) / 0.022, 0, 1)
    rock = facet * (0.25 + 0.75 * crack) + 0.32 * (tile_noise(N, (12, 30, 70), rng, .75) - .5)
    rock = paint(norm(rock), ((24, 9), (12, 4), (7, 2)), 6, 0.08)
    snow = paint(norm(tile_noise(N, (4, 8, 17, 40), rng, .55)), ((36, 14), (18, 7)), 7, 0.03)
    chans = [litter, rock, snow]
im = np.stack([np.clip(0.5 + (norm(c, 1, 99) - norm(c, 1, 99).mean()) * 0.95, 0, 1) for c in chans], -1)
Image.fromarray((im * 255).astype(np.uint8)).save(f"{out}/ground_{which}.webp", quality=84, method=6)
print(which, im.mean((0, 1)), im.std((0, 1)))
