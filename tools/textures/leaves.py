"""Painted leaf clumps. 4 x 2 tiles: beech, oak, birch, bush / spruce, willow, fern, twigs.
R = shade, G = coverage, B = random per leaf (hue)."""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
out = sys.argv[1]
T, SS = 512, 2
S = T * SS
rng = np.random.default_rng(11)

class Tile:
    def __init__(s):
        s.im = [Image.new("L", (S, S), v) for v in (128, 0, 128)]
        s.d = [ImageDraw.Draw(i) for i in s.im]
    def poly(s, pts, shade, hue):
        p = [(float(x), float(y)) for x, y in pts]
        s.d[0].polygon(p, fill=int(np.clip(shade, 0, 255))); s.d[1].polygon(p, fill=255); s.d[2].polygon(p, fill=int(hue))
    def line(s, a, b, w, shade, hue=None, cover=True):
        s.d[0].line((*a, *b), fill=int(np.clip(shade, 0, 255)), width=int(w))
        if cover: s.d[1].line((*a, *b), fill=255, width=int(w))
        if hue is not None: s.d[2].line((*a, *b), fill=int(hue), width=int(w))
    def done(s):
        r, g, b = [i.resize((T, T), Image.LANCZOS) for i in s.im]
        # Bleed colours outwards so mip levels never pull in the background.
        A = np.asarray(g, np.float32) / 255
        o = []
        for c in (r, b):
            c = np.asarray(c, np.float32); acc = c * A; w = A.copy(); col = np.where(A > 0.02, acc / np.maximum(A, 1e-3), 0); known = A > 0.02
            for rad in (1, 2, 4, 8, 16, 32):
                bl = gaussian_filter((col * known).astype(np.float32), rad); bw = gaussian_filter(known.astype(np.float32), rad)
                fill = bl / np.maximum(bw, 1e-4); nk = bw > 1e-3
                col = np.where(known, col, np.where(nk, fill, col)); known = known | nk
            o.append(col)
        return np.stack([o[0], A * 255, o[1]], -1)

def leaf(t, x, y, a, L, W, shade, hue, shape="beech", fold=0.35):
    n = 15; u = np.linspace(0, 1, n)
    if shape == "beech": w = np.sin(np.pi * u ** 0.85) ** 0.75; w *= 1 + 0.05 * np.sin(u * 26)
    elif shape == "oak": w = np.sin(np.pi * u ** 1.25) ** 0.7 * (0.72 + 0.28 * np.abs(np.sin(u * np.pi * 3.6)))
    elif shape == "birch": w = np.where(u < .3, u / .3, (1 - u) / .7) ** 0.8 * (1 + 0.08 * np.sin(u * 40))
    elif shape == "slim": w = np.sin(np.pi * u) ** 0.8
    c, s = np.cos(a), np.sin(a)
    P = lambda k, side: (x + c * k * L - s * side, y + s * k * L + c * side)
    up = [P(k, v * W) for k, v in zip(u, w)]; dn = [P(k, -v * W) for k, v in zip(u, w)]
    t.poly(up + dn[::-1], shade, hue)
    # one half catches a little more light: a fold along the vein
    lit = 1 if (np.cos(a + np.pi / 2) - np.sin(a + np.pi / 2) * -1) > 0 else -1
    half = up if lit > 0 else dn
    t.poly(half + [P(1, 0), P(0, 0)], shade * (1 + fold * .55), hue)
    t.line(P(0, 0), P(.96, 0), max(1, SS * .7), shade * 1.32, None, False)
    if shape in ("beech", "oak") and L > 20 * SS:
        for k in (.22, .38, .54, .70):
            for sd in (1, -1): t.line(P(k, 0), P(k + .16, sd * W * np.interp(k + .1, u, w) * .82), max(1, SS * .45), shade * 1.18, None, False)

def clump(count, R, L, asp, shape, spread=1.0, droop=0.0, fill=1.0, squash=1.0):
    t = Tile(); C = S / 2
    items = []
    for i in range(count):
        q = (i + .5) / count; r = R * np.sqrt(1 - q) ; th = i * 2.399963 + rng.normal(0, .35)
        items.append((r, th, q))
    # outside in: rim leaves are dark and point outwards, the middle is light and faces us
    for r, th, q in items:
        x, y = C + np.cos(th) * r * S, C + np.sin(th) * r * S * squash
        a = th + rng.normal(0, .55) * spread
        if droop: a = a * (1 - droop) + (np.pi / 2) * droop + rng.normal(0, .25)
        l = L * SS * rng.uniform(.75, 1.2) * (1.0 - .18 * q)
        x -= np.cos(a) * l * .5; y -= np.sin(a) * l * .5
        up = -np.sin(th) * r / R
        shade = 104 + 58 * q + 26 * up + rng.normal(0, 17)
        leaf(t, x, y, a, l, l * asp, shade, rng.integers(30, 226), shape)
    return t.done()

tiles = [
    clump(210, .405, 60, .30, "beech"),
    clump(180, .40, 66, .27, "oak"),
    clump(270, .41, 44, .34, "birch", droop=.35),
    clump(260, .415, 46, .33, "beech"),
]
# Spruce branch: tip to the right, hanging needles
t = Tile()
def needles(t, x0, y0, x1, y1, ln, dens, shade):
    L = np.hypot(x1 - x0, y1 - y0); n = int(L / SS * dens); a = np.arctan2(y1 - y0, x1 - x0)
    for i in range(n):
        k = i / n; x, y = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
        for sd in (1, -1):
            b = a + sd * rng.uniform(.65, 1.05); l = ln * SS * rng.uniform(.75, 1.15) * (1 - .45 * k)
            t.line((x, y), (x + np.cos(b) * l, y + np.sin(b) * l), 3.6 * SS, shade + rng.normal(0, 22) + 34 * k - 14 * (sd > 0), rng.integers(40, 216))
    t.line((x0, y0), (x1, y1), 4 * SS, shade * .62, 20)
mid = S * .47
subs = []
for i in range(13):
    k = .06 + .88 * i / 13
    for sd in (1, -1):
        l = S * .43 * (1 - k * .84) * rng.uniform(.86, 1.08); a = sd * rng.uniform(.62, .82) + .12
        subs.append((sd, k, l, a))
for sd, k, l, a in subs:
    x, y = S * (.02 + .9 * k), mid + S * .05 * k * k
    needles(t, x, y, x + np.cos(a) * l, y + np.sin(a) * l + S * .03, 21, .42, 96 + 40 * k - 10 * (sd > 0))
needles(t, S * .02, mid, S * .97, mid + S * .06, 23, .45, 136)
tiles.append(t.done())
# Willow curtain: hangs from the top edge
t = Tile()
for i in range(15):
    x = S * (.06 + .88 * (i + .5) / 15) + rng.normal(0, 8); ln = S * rng.uniform(.62, .97); px, py = x, 0
    ph = rng.uniform(0, 6)
    n = int(ln / (13 * SS))
    pts = [(x + np.sin(ph + j / n * 3) * S * .018, ln * j / n) for j in range(n + 1)]
    for j in range(n): t.line(pts[j], pts[j + 1], 2.4 * SS, 80, 60)
    for j in range(1, n + 1):
        for sd in (1, -1):
            a = np.pi / 2 + sd * rng.uniform(.25, .6); l = 46 * SS * rng.uniform(.7, 1.1) * (1 - .3 * j / n)
            leaf(t, *pts[j], a, l, l * .13, 112 + 60 * j / n + rng.normal(0, 20), rng.integers(30, 226), "slim")
tiles.append(t.done())
# Fern frond: stem to the left, tip to the right
t = Tile()
n = 19
for i in range(n):
    k = i / n; x = S * (.05 + .89 * k); y = S * .5
    l = S * .40 * np.sin(np.pi * (k * .80 + .16)) ** .9 * (1 - .30 * k)
    for sd in (1, -1):
        a = sd * (1.22 - .42 * k); m = 11; wd = S * .021 * (1 - .45 * k)
        for j in range(m):
            q = (j + .5) / m; px, py = x + np.cos(a) * l * q, y + np.sin(a) * l * q
            for s2 in (1, -1):
                w = wd * (1 - q * .72) * 1.5
                leaf(t, px, py, a + s2 * .95, w, w * .33, 118 + 46 * k - 16 * (sd > 0) + 18 * q + rng.normal(0, 10), 110 + 80 * q, "slim", .25)
        t.line((x, y), (x + np.cos(a) * l * .97, y + np.sin(a) * l * .97), 1.5 * SS, 150, 100)
t.line((S * .01, S * .5), (S * .95, S * .5), 3 * SS, 84, 40)
tiles.append(t.done())
# Bare twigs
t = Tile()
def twig(x, y, a, l, w, dep):
    n = 5
    for i in range(n):
        x2, y2 = x + np.cos(a) * l / n, y + np.sin(a) * l / n
        t.line((x, y), (x2, y2), max(SS, w * (1 - .5 * i / n)), 96 + 30 * rng.random(), 128); x, y = x2, y2; a += rng.normal(0, .16)
        if dep and i > 0:
            for sd in (1, -1):
                if rng.random() < .72: twig(x, y, a + sd * rng.uniform(.4, .95), l * rng.uniform(.42, .62), w * .55, dep - 1)
for b in (-1.57, -1.22, -1.92): twig(S * .5, S * .97, b, S * .50, 9 * SS, 3)
tiles.append(t.done())
at = np.concatenate([np.concatenate(tiles[:4], 1), np.concatenate(tiles[4:], 1)], 0)
Image.fromarray(np.clip(at, 0, 255).astype(np.uint8)).save(out, quality=88, method=6)
a = at.astype(np.float32); g = a[..., 1:2] / 255
pv = np.stack([a[..., 0] * .55 + a[..., 2] * .25, a[..., 0] * 1.05, a[..., 0] * .3], -1)
Image.fromarray(np.clip(pv * g + 235 * (1 - g), 0, 255).astype(np.uint8)).save(sys.argv[2])
