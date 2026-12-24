"""Holger: the giant under the hill. The lawn is his hat, the hedges are his eyebrows.

Real metres. The island centre at sea level is the origin; he is sculpted facing +z (the class turns
him towards the sea in the east). Everything he has must stay below the cap: y <= 17.5 at r = 27.
"""
from sculpt import *
import sculpt
_simplify = sculpt.fast_simplification.simplify
def simplify(v, f, **o): u = float(np.ptp(v, 0).max()); v, f = _simplify(v / u, f, **o); return v * u, f
sculpt.fast_simplification.simplify = simplify   # its thresholds are absolute, so big shapes are shrunk first

m = Model("holger")
def near(sh, r=.6):
    """Only evaluate a small shape close to it."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
everywhere = lambda f: Shape(f, (-120,) * 3, (120,) * 3)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, np.float32) - a) / (b - a), 0, 1))
class Near(Slide):
    """Mostly `base`, but around a few points other joints take over."""
    def __init__(s, base, *at): s.b, s.at = base, at
    def weights(s, v):
        out = {n: k * np.exp(-(np.linalg.norm((v - np.array(c, np.float32)) / np.array(r, np.float32), axis=1)) ** 2) for n, c, r, k in s.at}; total = np.maximum(sum(out.values()), 1); out = {n: w / total for n, w in out.items()}; out[s.b] = np.clip(1 - sum(out.values()), 0, 1); return out
class Along(Slide):
    """Weights that glide along a chain of joints."""
    def __init__(s, names, points): s.n, s.p = names, np.array(points, np.float32)
    def weights(s, v):
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i in range(len(s.p) - 1):
            a, d = s.p[i], s.p[i + 1] - s.p[i]; t = np.clip((v - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(v - a - t[:, None] * d, axis=1); at = np.where(r < best, i + t, at); best = np.minimum(best, r)
        return {n: np.clip(1 - np.abs(at - i), 0, 1) for i, n in enumerate(s.n)}
def rough(part, *waves):
    """Lumps and ledges in the surface: (size in metres, height)."""
    old = part.field
    def field(p):
        d = old(p); i = np.abs(d) < 3
        if i.any():
            q = p[i]; d[i] -= sum(h * noise(q, 1 / w, 3 + n) for n, (w, h) in enumerate(waves))
        return d
    part.field = field; return part

# --- Skeleton -----------------------------------------------------------------------------------
EYE = np.array((10.6, 8.9, 20.0)); R = 4.2
m.joint("head", None, (0, 8, 16)).joint("nose", "head", (0, 11, 25)).joint("noseTip", "nose", (0, 6.6, 40.8)).joint("jaw", "head", (0, -2, 6))
m.pair("browL", "head", (11, 15.5, 25)).pair("lidL", "head", EYE).pair("lowL", "head", EYE).pair("cheekL", "head", (15, -1, 17)).pair("lipL", "head", (10.5, -6.0, 21))
m.pair("nosL", "nose", (3.4, 2.4, 34.5)).pair("stacheL", "head", (3, -1.5, 30)).pair("stache2L", "stacheL", (12.4, -4.6, 26.0)).pair("earL", "head", (24.5, 6, 1.5))
m.joint("beard", "jaw", (0, -14, 21)).joint("beard2", "beard", (0, -20, 19)).pair("sideL", "jaw", (12.5, -12, 14))
m.joint("tree", "earL", (28.6, 9.5, 1.2)).joint("nest", "earR", (-28.4, 10.6, 1.4)).joint("stork", "nest", (-28.4, 11.6, 1.4)).joint("bill", "stork", (-28.4, 13.4, 1.9))

# --- Face: earth and stone, warm as an old grandfather ------------------------------------------------------
EARTH, CLAY, ROSE, DARK = "#8a7158", "#97775a", "#a66d55", "#4d3a2a"
smiling = lambda sh, k=.017: Shape(lambda p, f=sh.f: f(p - np.stack([0 * p[..., 0], k * np.minimum(p[..., 0] ** 2, 170), 0 * p[..., 0]], -1)), sh.lo, sh.hi + np.array((0, 3, 0), np.float32))   # everything about his mouth is bent upwards
skin = Near("head", ("cheekL", (15, -1, 18), (7, 6, 8), .95), ("cheekR", (-15, -1, 18), (7, 6, 8), .95), ("nose", (0, 6, 34), (8, 8, 9), 1.1), ("lipL", (10.5, -6, 22), (4, 3.4, 5), .9), ("lipR", (-10.5, -6, 22), (4, 3.4, 5), .9), ("nosL", (4.4, 3.2, 33.5), (2.6, 2.8, 4), .7), ("nosR", (-4.4, 3.2, 33.5), (2.6, 2.8, 4), .7), ("browL", (10.5, 15, 25.5), (7, 2.6, 4), .75), ("browR", (-10.5, 15, 25.5), (7, 2.6, 4), .75))
face = m.part("face", EARTH, 11500, 150, trans=.10, soft=1.6)
face.add(cone(-9, 17.4, 22.5, 26.2, round=6.5, squash=.955), skin).add(ball((0, 9, 0), (24.5, 12.6, 23.6)), "head", k=3).add(ball((0, -4.5, 3), (23.6, 14.5, 19.8)), skin, k=6)
face.add(tube([(-23, 10.5, 9), (-17.5, 14.0, 19.0), (-9.5, 15.2, 24.6), (0, 13.6, 25.4), (9.5, 15.2, 24.6), (17.5, 14.0, 19.0), (23, 10.5, 9)], [1.6, 2.5, 2.9, 2.3, 2.9, 2.5, 1.6]), skin, k=2.6)
face.both(ball((14.8, -1.2, 17.6), (7.6, 6.4, 6.6)), skin, k=2.6)
face.add(ball((0, -3.4, 22.6), (11.5, 4.0, 5.4)), skin, k=3)
face.add(tube([(0, 14.0, 24.0), (0, 10.4, 27.6), (0, 7.4, 32.0)], [2.6, 3.3, 5.0]), skin, k=2.6).add(ball((0, 6.6, 34.0), (7.1, 6.3, 6.7)), skin, k=1.6).both(ball((5.5, 4.4, 31.6), (3.9, 3.6, 4.4)), skin, k=1.5)
for x in (1, -1):
    face.cut(near(ball((x * EYE[0], EYE[1], EYE[2] + 1.2), 4.95), 2.5), 1.3)
    face.cut(near(limb((x * 2.75, .7, 38.6), (x * 3.3, 4.6, 34.0), 1.85, 1.0), 1.5), .7)
    face.add(near(tube([(x * 5.4, 5.6, 24.6), (x * 10.2, 3.2, 25.2), (x * 15.2, 5.4, 21.6)], [.5, 1.05, .5]), 2), skin, k=1.0)       # bags under the eyes
    for i, (y0, y1) in enumerate(((10.6, 13.0), (8.7, 9.2), (6.8, 5.4))): face.cut(near(tube([(x * 15.2, y0, 21.0 - i * .1), (x * 18.0, (y0 + y1) / 2 + .1, 18.9), (x * 20.8, y1, 15.6)], [.10, .42, .10]), 1.2), .5)   # laughter lines
    face.cut(near(tube([(x * 6.6, 1.6, 29.0), (x * 10.8, -1.4, 26.2), (x * 13.2, -5.6, 22.6)], [.15, .55, .2]), 1.5), .8)
face.cut(smiling(ball((0, -7.9, 20.2), (10.6, 1.7, 9.2))), .7)
def cap(under):
    """Where the lawn lies: he is tucked in below it."""
    def f(p): r = np.hypot(p[..., 0], p[..., 2]); return np.maximum(np.where(r > 24, 17.5 + .667 * (27 - r), np.minimum(22, 19.5 + .417 * (24 - r))) - under - p[..., 1], r - 27.7)
    return everywhere(f)
face.cut(cap(.75), .8)
rough(face, (9, .34), (3.6, .17))
face.paint(ball((0, 5.6, 35), (8.5, 7.5, 8)), ROSE, 2.6); face.paint(smiling(ball((0, -8.1, 19.6), (10.7, 2.2, 8.4))), "#5a2a22", .5)
for x in (1, -1):
    face.paint(ball((x * 15, -.8, 20.5), (6, 5, 6)), "#b0704f", 3.0); face.paint(ball((x * EYE[0], EYE[1], EYE[2] + 2), 5.4), "#6d4f38", .9)
    face.paint(near(limb((x * 2.75, .7, 38.6), (x * 3.3, 4.6, 34.0), 1.80, 1.45), 1.5), "#2a1510", .30)
face.paint(everywhere(lambda p: 12.2 - p[..., 1] + 1.5 * noise(p, .10, 4) + np.maximum(0, p[..., 2] - 17) * .9), DARK, 2.0)
face.paint(everywhere(lambda p: p[..., 1] + 7.5 + 1.5 * noise(p, .13, 8) + np.maximum(0, p[..., 2] - 10) * .8), "#5f4631", 3.0)

# --- Eyelids of stone -----------------------------------------------------------------------------------------
lids = m.part("lids", "#a48a6c", 1500, 74, soft=.1, trans=.35, ao=.3)
def lid(up, e):
    e = np.radians(e); n = np.array((0, np.cos(e), -np.sin(e)), np.float32) * (1 if up else -1)
    return near(ball(EYE, 4.98).cut(ball(EYE, 4.38), .05).cut(Shape(lambda p: (p - EYE.astype(np.float32)) @ n, (-99,) * 3, (99,) * 3), .22), 1)
lids.both(lid(True, 34), "lidL").both(lid(False, -40), "lowL", k=0)

# --- Jaw, lips, mouth -------------------------------------------------------------------------------------------
chin = m.part("chin", CLAY, 2900, 86, trans=.10, soft=1.2)
lower = Near("jaw", ("lipL", (10.8, -6.6, 21), (3.2, 2.6, 5), .8), ("lipR", (-10.8, -6.6, 21), (3.2, 2.6, 5), .8))
chin.add(ball((0, -12.6, 12.5), (17.5, 7.6, 12.0)), lower).add(ball((0, -12.6, 20.8), (8.4, 5.2, 6.0)), lower, k=2.5).add(tube([(-11.4, -6.1, 19.0), (-6.8, -8.2, 24.4), (0, -9.0, 26.4), (6.8, -8.2, 24.4), (11.4, -6.1, 19.0)], [1.2, 1.9, 2.25, 1.9, 1.2]), lower, k=1.2)
chin.cut(smiling(ball((0, -7.0, 17.6), (10.2, 2.2, 7.8))), .6); rough(chin, (7, .28), (3, .14))
chin.paint(smiling(ball((0, -8.6, 24.6), (9.8, 2.2, 4.2))), "#a4695a", 1.0); chin.paint(smiling(ball((0, -7.0, 17.4), (10.2, 2.4, 7.8))), "#5a2a22", .5); chin.paint(everywhere(lambda p: p[..., 1] + 13.5), "#5f4631", 3.0)
maw = m.part("maw", "#3a1512", 900, 54, gloss=.2, trans=.1, soft=.3, ao=.8)
maw.add(ball((0, -6.0, 13.5), (10.8, 4.6, 5.6)), "head").add(ball((0, -9.4, 19.6), (6.4, 1.5, 6.0)).bump(lambda p: -np.exp(-(p[..., 0] / .7) ** 2), .4), "jaw", k=0, color="#b2604f")
teeth = m.part("teeth", "#c9bfa8", 700, 60, kind="stone", gloss=.12, soft=.1)
teeth.add(near(box((-3.2, -6.4, 24.6), (1.35, 1.7, .7), .5)), "head", k=0).add(near(box((3.7, -7.4, 22.9), (1.25, 1.6, .7), .5).turned(rot(rz=7), (3.7, -7.4, 22.9))), "jaw", k=0).add(near(box((.7, -8.2, 23.6), (1.0, 1.1, .6), .45)), "jaw", k=0, color="#b3aa92")

# --- Neck: the inside of a hill ------------------------------------------------------------------------------------
neck = m.part("neck", "#6d4f36", 3600, 120, soft=1)
neck.add(cone(-70, -6, 21.0, 19.4, round=2), "head").add(ball((0, -14, 1), (20.6, 10, 18.6)), "head", k=5)
_nf = neck.field
def ledges(p):
    d = _nf(p); i = np.abs(d) < 4
    if i.any(): q = p[i]; d[i] -= .55 * np.sin((q[:, 1] + 1.9 * noise(q, .09, 5)) * .95) * .8 + .55 * noise(q, .16, 6) + .25 * noise(q, .42, 7) - .2
    return d
neck.field = ledges
neck.paint(everywhere(lambda p: np.sin((p[..., 1] + 1.9 * noise(p, .09, 5)) * .95)), "#94714c", .7); neck.paint(everywhere(lambda p: noise(p, .07, 9) * 3 - 1.2), "#4a3626", 1.2)

# --- Hedges, moustache, beard: everything that grows on him ------------------------------------------------------------
brows = m.part("brows", "#486b2c", 1900, 96, kind="moss", trans=.4, fur=1.15, soft=.5)
for x, y, z, r in ((4.4, 15.0, 28.1, 1.55), (7.4, 15.8, 28.7, 1.95), (10.8, 16.1, 28.0, 2.1), (14.2, 15.4, 26.0, 1.95), (17.2, 13.9, 23.1, 1.65), (19.6, 12.2, 19.7, 1.2)): brows.both(ball((x, y, z), (r * 1.35, r, r)), "browL", k=1.5)
brows.cut(cap(.5), .4)
rough(brows, (2.6, .42), (1.2, .2))
brows.paint(everywhere(lambda p: noise(p, .30, 2) * 2 - .3), "#6d8a36", .9)
STRAW, HAY, FRESH = "#b39a5c", "#cdb87c", "#6f8436"
SP = [(1.5, -.3, 31.0), (6.6, -2.3, 29.8), (12.4, -4.6, 26.4), (18.2, -4.7, 22.9), (23.2, -.6, 21.4)]
stache = m.part("stache", STRAW, 3000, 112, kind="moss", trans=.5, fur=1.25, soft=.6); sw = Along(["stacheL", "stacheL", "stache2L", "stache2L", "stache2L"], SP); sr = Along(["stacheR", "stacheR", "stache2R", "stache2R", "stache2R"], [(-x, y, z) for x, y, z in SP])
class Merge(Slide):
    def __init__(s, w): s.w = w
    def weights(s, v):
        out = {}; at = s.w.weights(v)
        a, b = s.w.n[0], s.w.n[-1]; best = np.linalg.norm(v[:, None] - s.w.p[None], axis=2).argmin(1); t = sm(6.0, 14.0, np.abs(v[:, 0])); out[a] = 1 - t; out[b] = t; return out
for dy, dz, r0, k in ((0, 0, 1, 0), (-1.5, -.9, .72, .8), (1.0, -.6, .66, .8)):
    pts = [(x + (.5 if dy < 0 else 0), y + dy * (1 + i * .22), z + dz) for i, (x, y, z) in enumerate(SP)]; L = tube(pts, np.array([1.8, 2.75, 2.45, 1.7, .30]) * r0); stache.add(near(L, 1.2), Merge(sw), k=k).add(near(L.mirrored(), 1.2), Merge(sr), k=k)
for x in (1, -1):   # and loose tufts that hang down in front of his mouth
    for a, y, z, l in ((2.6, -2.6, 30.6, 3.0), (5.2, -3.6, 30.0, 3.4), (8.4, -4.8, 28.8, 3.6), (11.4, -6.0, 26.8, 3.6), (14.4, -6.2, 24.4, 3.0)): stache.add(near(tube([(x * a, y + 1.4, z), (x * (a + .9), y - l * .45, z + .4), (x * (a + 2.3), y - l, z - .5)], [1.35, .80, .10]), 1.2), ("stache" if a < 9 else "stache2") + ("L" if x > 0 else "R"), k=1.3)
for x in (1, -1): stache.add(near(ball((x * 3.0, 2.7, 36.0), (.60, .45, .70)), 1), "nosL" if x > 0 else "nosR", k=0)   # grandfathers have grass in their noses
stache.paint(everywhere(lambda p: np.abs(p[..., 0]) - 4.5 + 2 * noise(p, .2, 3)), FRESH, 3); stache.paint(everywhere(lambda p: 14 - np.abs(p[..., 0])), HAY, 3)
beard = m.part("beard", STRAW, 4000, 116, kind="moss", trans=.45, fur=1.15, soft=.8)
bw = Along(["jaw", "beard", "beard2"], [(0, -11, 21), (0, -15, 21), (0, -21, 19)])
beard.add(ball((0, -16.0, 18.6), (11.0, 5.0, 7.2)), bw)
for x, z, y1, r in ((0, 23.0, -29.0, 3.3), (4.2, 22.6, -26.4, 3.1), (-4.2, 22.6, -27.0, 3.1), (8.2, 20.6, -24.2, 3.0), (-8.2, 20.6, -23.8, 3.0), (2.4, 19.0, -27.6, 2.8), (-2.4, 19.0, -27.0, 2.8)): beard.add(near(tube([(x, -14.6, z), (x * 1.04, -18.5, z + .3), (x * .90, y1, z - 2.0)], [r, r * .82, .3]), 1.5), bw, k=1.1)
for x in (1, -1):
    j = "sideL" if x > 0 else "sideR"
    for a, z, y1, r in ((12.0, 17.4, -22.4, 2.9), (15.6, 13.6, -20.4, 2.8), (18.8, 9.0, -17.6, 2.5)): beard.add(near(tube([(x * a, -11.6 + (a - 11) * .5, z), (x * a * 1.02, -15.0, z), (x * a * .96, y1, z - 1.2)], [r, r * .85, .3]), 1.5), j, k=1.1)
for x in (1, -1):
    for a, y, z, r in ((20.4, -9.6, 7.4, 2.3), (21.8, -6.6, 5.8, 2.2), (23.0, -3.4, 4.6, 1.9), (23.9, -.4, 3.6, 1.5)): beard.add(near(ball((x * a, y, z), (r, r * 1.5, r * 1.2)), 2.2), "head", k=2.0)
beard.paint(everywhere(lambda p: -15.0 - p[..., 1] + 1.6 * noise(p, .22, 6) - np.maximum(0, np.abs(p[..., 0]) - 12) * .3), FRESH, 2.6); beard.paint(everywhere(lambda p: p[..., 1] + 22.0 + 1.4 * noise(p, .3, 1)), HAY, 2.2)

# --- Ears: a tree on one, the stork's nest on the other ---------------------------------------------------------------------
ears = m.part("ears", CLAY, 1000, 100, trans=.35, soft=.5)
ears.both(ball((25.6, 6.0, 1.4), (3.4, 5.0, 3.0)), "earL").both(ball((26.6, 9.0, 1.4), (2.6, 2.6, 2.3)), "earL", k=1.2).both(ball((25.0, 1.9, 2.0), (2.2, 2.0, 2.0)), "earL", k=1)
for x in (1, -1): ears.cut(ball((x * 27.4, 5.9, 4.0), (1.7, 3.1, 2.0)), .7); ears.paint(ball((x * 27.0, 5.9, 3.6), (2.2, 3.6, 2.4)), "#8a4a3a", .6)
wood = m.part("wood", "#5d4128", 2700, 160, soft=.15)
wood.add(near(tube([(27.8, 9.0, 1.2), (28.9, 11.4, 1.5), (30.4, 13.2, .9), (31.0, 15.4, 1.6)], [.85, .55, .42, .22])), "tree").add(near(limb((29.9, 12.6, 1.1), (31.8, 13.4, 3.0), .34, .15)), "tree", k=.2).add(near(limb((29.3, 12.0, 1.3), (28.7, 13.8, 3.2), .3, .14)), "tree", k=.2)
wood.add(near(ring((-28.4, 11.0, 1.4), 1.75, .55, "y", 1.2), .3), "nest", k=0, color="#7a5c38").add(near(ball((-28.4, 10.7, 1.4), (1.9, .6, 1.9))), "nest", k=.2, color="#6a4c2c")
rng = np.random.default_rng(8)
for i in range(11): a = i * .571; c = np.array((-28.4 + np.cos(a) * 1.8, 11.0 + rng.uniform(-.3, .45), 1.4 + np.sin(a) * 1.8)); d = np.array((-np.sin(a), rng.uniform(-.25, .25), np.cos(a))) * 1.25 + np.array((np.cos(a), 0, np.sin(a))) * rng.uniform(-.2, .5); wood.add(near(limb(c - d, c + d, .13, .06), .2), "nest", k=0, color="#8d6b42")
for i in range(15):   # roots that hang out of the hill behind his forehead
    a = np.radians(62 + i * 236 / 14 + rng.uniform(-5, 5)); o = np.array((np.sin(a), 0, np.cos(a) * .955)); r0, y0, L = 25.9, 14.4, rng.uniform(7, 16); w = rng.uniform(-3.4, 3.4); s = np.array((np.cos(a), 0, -np.sin(a)))
    P = [o * r0 + (0, y0, 0), o * (r0 + .3) + s * w * .4 + (0, y0 - L * .35, 0), o * (r0 - .3 - .06 * L) + s * w + (0, y0 - L * .72, 0), o * (r0 - .2 - .12 * L) + s * w * .5 + (0, y0 - L, 0)]; wood.add(near(tube(P, [.72, .50, .34, .08]), .4), "head", k=0, color="#6b4c30" if i % 3 else "#7d5c3a")
leaves = m.part("leaves", "#4c8a2e", 900, 60, kind="moss", trans=.5, fur=.55, soft=.4)
for c, r in (((31.6, 17.2, 1.7), 2.7), ((33.4, 14.6, 3.6), 2.0), ((29.9, 15.0, 4.3), 1.8), ((32.0, 14.8, -1.2), 1.9)): leaves.add(ball(c, r), "tree", k=.5)
leaves.paint(everywhere(lambda p: p[..., 1] - 16 + noise(p, .5)), "#7fae3c", 1.6)

# --- Boulders and pebbles that have grown into him ------------------------------------------------------------------------------
rocks = m.part("rocks", "#8b857b", 2300, 150, kind="stone", soft=.2)
for c, r, a in (((21.4, -5.4, 11.4), (3.4, 2.7, 3.2), 20), ((-23.0, 1.6, 9.0), (2.7, 2.2, 3.0), 60), ((-19.6, -9.4, 10.4), (2.7, 2.3, 2.6), 10), ((3.2, 15.6, 24.8), (1.6, 1.2, 1.5), 30), ((13.0, -17.6, 11.0), (4.6, 3.6, 4.4), 45), ((-12.0, -22.4, 13.6), (4.2, 3.0, 4.0), 70), ((17.5, -26.0, 7.0), (4.6, 3.6, 5.0), 15), ((-18.0, -31.0, 5.0), (5.0, 4.0, 4.6), 35), ((2.0, -33.0, 18.6), (5.6, 3.6, 3.6), 5), ((14, -42, 13), (5, 4, 5), 5), ((-16.0, 5.0, -18.5), (4.4, 3.4, 4.0), 30), ((12.0, -4.0, -19.6), (4.0, 3.2, 3.6), 50), ((22.0, -1.0, -8.5), (3.0, 2.6, 3.4), 0), ((-6, -16, -19), (5, 4, 4), 20), ((-22, -10, -4), (3, 3, 4), 80)):
    rocks.add(near(ball(c, r).turned(rot(ry=a, rz=a * .3), c), 1), "head", k=0, color=("#8b857b", "#a2988a", "#767068")[int(a) // 10 % 3])
rough(rocks, (3.4, .45), (1.5, .2)); rocks.paint(everywhere(lambda p: noise(p, .35, 2) * 2 - .8), "#6f6a62", .5)
stork = m.part("stork", "#f0ece2", 420, 64, soft=.03, trans=.3)
B = np.array((-28.4, 12.3, 1.3)); stork.add(near(ball(B, (.42, .42, .75))), "stork").add(near(ball(B + (0, .02, -.55), (.32, .26, .42))), "stork", k=.12, color="#23242a").add(near(tube([B + (0, .2, .5), B + (0, .75, .72), B + (0, 1.2, .62)], [.20, .13, .14])), Along(["stork", "bill"], [B, B + (0, 1.0, .65)]), k=.1).add(near(ball(B + (0, 1.32, .68), (.22, .2, .25))), "bill", k=.06).add(near(limb(B + (0, 1.30, .85), B + (0, 1.16, 1.75), .085, .02)), "bill", k=.02, color="#d8432a")
for x in (1, -1): stork.add(near(ball(B + (x * .19, 1.38, .80), .035)), "bill", k=0, color="#101010")

for s in (1, -1): m.eye("head", (s * EYE[0], EYE[1], EYE[2]), R, iris="#6f7a34", iris2="#d9b25a", ring="#33240f", white="#f1e6cf", lid="#7a5e44", size=.96, pupil=.50, aim=[s * 5, 0])
m.build("public/models/holger.mdl")
