"""Skyggehorn: a dragon who is mostly cat. Dark as the night from far away, a kitten close up.

The body is sculpted; the wings are exact sheets (violet above, a galaxy below) stretched between
ribs, so that every rib has its own joint and the wing can really be folded.
"""
from sculpt import *
import sculpt
_simplify = sculpt.fast_simplification.simplify
def simplify(v, f, **o): u = float(np.ptp(v, 0).max()); v, f = _simplify(v / u, f, **o); return v * u, f
sculpt.fast_simplification.simplify = simplify   # its thresholds are absolute, so big shapes are shrunk first

class Sheet(Part):
    """A part that brings its own finished mesh."""
    def __init__(s, model, name, kind, gloss, trans, data, ao=.4): super().__init__(model, name, "#ffffff", 0, 0, kind, gloss, trans, 0, "base", .02, ao); s.data = data
    def bounds(s): return np.array((0, 3, 0), np.float32), np.array((0, 3, 0), np.float32)
    def field(s, p): return np.full(p.shape[:-1], 1e3, np.float32)
class Winged(Model):
    def mesh(s, q, size): return q.data if isinstance(q, Sheet) else super().mesh(q, size)
m = Winged("horn")

def near(sh, r=.05):
    """Only evaluate a small shape close to it."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
everywhere = lambda f: Shape(f, (-19,) * 3, (19,) * 3)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, np.float32) - a) / (b - a), 0, 1))
class Along(Slide):
    """Weights that glide along a chain of joints: names[i] sits at points[i]."""
    def __init__(s, names, points): s.n, s.p = names, np.array(points, np.float32)
    def weights(s, v):
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i in range(len(s.p) - 1):
            a, d = s.p[i], s.p[i + 1] - s.p[i]; t = np.clip((v - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(v - a - t[:, None] * d, axis=1); at = np.where(r < best, i + t, at); best = np.minimum(best, r)
        out = {}
        for i, n in enumerate(s.n): out[n] = np.maximum(out.get(n, 0), np.clip(1 - np.abs(at - i), 0, 1))
        return out

# --- Skeleton ---------------------------------------------------------------------------------
m.joint("body", None, (0, 2.80, -.20)).joint("chest", "body", (0, 2.95, .55)).joint("rump", "body", (0, 2.85, -.95))
m.joint("neck", "chest", (0, 3.25, 1.30)).joint("neck2", "neck", (0, 3.72, 1.72)).joint("head", "neck2", (0, 4.12, 2.06)).joint("jaw", "head", (0, 4.00, 2.42))
m.joint("saddle", "chest", (0, 4.02, .44)).joint("ruff", "chest", (0, 3.16, 1.72)).joint("tag", "neck", (0, 3.15, 2.26)).joint("lock", "head", (0, 5.12, 2.62))
m.pair("earL", "head", (.62, 5.00, 2.30)).pair("browL", "head", (.46, 4.90, 2.98)).pair("whiskL", "head", (.34, 4.04, 3.24)).pair("lipL", "head", (.42, 4.00, 3.12))
FRONT = [(.56, 2.75, .98), (.60, 1.80, .48), (.60, .46, 1.02)]; BACK = [(.54, 2.70, -1.10), (.66, 1.86, -.52), (.62, 1.10, -1.70), (.62, .42, -1.42)]
for s, x in (("L", 1), ("R", -1)):
    f = [(q[0] * x, *q[1:]) for q in FRONT]; b = [(q[0] * x, *q[1:]) for q in BACK]
    m.joint("legF" + s, "chest", f[0]).joint("shinF" + s, "legF" + s, f[1]).joint("pawF" + s, "shinF" + s, f[2])
    m.joint("legB" + s, "rump", b[0]).joint("shinB" + s, "legB" + s, b[1]).joint("hockB" + s, "shinB" + s, b[2]).joint("pawB" + s, "hockB" + s, b[3])
T = np.array([(0, 3.06, -1.66), (0, 3.06, -2.12), (0, 2.95, -2.57), (0, 2.80, -3.00), (0, 2.68, -3.43), (0, 2.62, -3.87), (0, 2.66, -4.31), (0, 2.80, -4.72)])
for i, q in enumerate(T[:7]): m.joint(f"tail{i + 1}", "rump" if i == 0 else f"tail{i}", q)
class Near(Slide):
    """Mostly `base`, but close to a few points other joints take over."""
    def __init__(s, base, *at): s.b, s.at = base, at
    def weights(s, v):
        out = {n: k * np.exp(-(np.linalg.norm(v - np.array(c, np.float32), axis=1) / r) ** 2) for n, c, r, k in s.at}; out[s.b] = np.clip(1 - sum(out.values()), 0, 1); return out
lips = Near("head", ("lipL", (.42, 4.00, 3.12), .24, .95), ("lipR", (-.42, 4.00, 3.12), .24, .95))
spine = Along(["head", "neck2", "neck", "chest", "body", "rump", "tail1", "tail2"], [(0, 4.2, 2.1), (0, 3.80, 1.76), (0, 3.35, 1.36), (0, 2.95, .62), (0, 2.8, -.2), (0, 2.85, -1.0), T[0], T[1]])

# --- Coat: violet night; the fur gets thinner under the belly until only sky is left ---
NIGHT, DUSK, DEEP, LILAC = "#2f2062", "#3f2c7c", "#1d1340", "#6d55ae"
coat = m.part("coat", NIGHT, 5500, 148, kind="galaxy", trans=.18, fur=.075, soft=.10)
coat.add(ball((0, 2.83, .78), (.80, .97, .97)), spine).add(ball((0, 2.78, -.20), (.68, .77, 1.0)), spine, k=.6).add(ball((0, 2.80, -1.02), (.77, .81, .84)), spine, k=.6)
coat.add(tube([(0, 3.05, 1.08), (0, 3.45, 1.46), (0, 3.95, 1.88), (0, 4.30, 2.18)], [.86, .72, .64, .60]), spine, k=.45).add(limb((0, 3.05, -1.55), T[1], .42, .27), spine, k=.35)
coat.both(ball((.50, 2.98, .88), (.38, .70, .55)), "chest", k=.30).both(ball((.48, 2.62, -1.10), (.42, .78, .70)), "rump", k=.30)
coat.both(limb((.56, 2.62, .92), FRONT[1], .47, .325), "legFL", k=.24).both(limb(FRONT[1], (.60, .56, .98), .325, .255), "shinFL", k=.06)
coat.both(limb((.54, 2.55, -1.05), (.66, 1.88, -.60), .60, .39), "legBL", k=.24).both(limb((.66, 1.88, -.57), (.62, 1.13, -1.64), .375, .225), "shinBL", k=.08).both(limb((.62, 1.12, -1.68), (.62, .48, -1.46), .230, .240), "hockBL", k=.05)
coat.both(ball((.52, 3.56, .40), (.24, .20, .42)), "chest", k=.25)   # the strong place where the wings begin
coat.paint(everywhere(lambda p: 3.32 - p[..., 1] - .14 * noise(p, 1.4, 3)), DUSK, .9)
coat.paint(everywhere(lambda p: p[..., 1] - 1.55 + .12 * noise(p, 2, 5)), DEEP, .9); coat.paint(everywhere(lambda p: p[..., 1] - .52), DUSK, .35)
coat.paint(ball((0, 3.75, 1.55), (.95, .62, .62)), DEEP, .30, fur=.15); # a mane of shadow round the neck
coat.paint(Shape(lambda p: np.linalg.norm((np.abs(p) - np.array((.60, 2.35, 1.55), np.float32)) * (1, .55, 1), axis=-1) - .34, (-9,) * 3, (9,) * 3), DUSK, .25, fur=.14)
belly = ball((0, 1.98, -.10), (.70, .52, 1.62)); coat.paint(everywhere(lambda p: belly(p) + .16 * noise(p, 1.9, 6)), DUSK, .62, fur=.0)

# --- Head: a kitten's, only the size of a small car ---
head = m.part("head", DUSK, 3500, 116, kind="galaxy", trans=.2, fur=.055, soft=.07)
head.add(ball((0, 4.52, 2.42), (.93, .76, .80)), "head").add(ball((0, 4.20, 2.20), (.62, .50, .50)), "head", k=.2).both(ball((.50, 4.17, 2.66), (.46, .39, .44)), "head", k=.22)
head.add(limb((0, 4.56, 3.00), (0, 4.20, 3.30), .27, .175), "head", k=.16).both(ball((.190, 4.045, 3.225), (.265, .195, .240)), lips, k=.07)
head.both(limb((.18, 4.93, 3.02), (.74, 4.90, 2.78), .135, .125), "browL", k=.13)
for a, l in ((8, .40), (-14, .46), (-36, .38)):   # cheek fluff
    d = np.array((np.cos(np.radians(a)), np.sin(np.radians(a)), -.42)); d /= np.linalg.norm(d); c = np.array((.78, 4.20, 2.46)) + (0, np.sin(np.radians(a)) * .25, 0); head.both(near(limb(c, c + d * l, .17, .03), .12), "head", k=.10, color=LILAC, fur=.13)
head.cut(ball((0, 3.90, 2.96), (.30, .105, .44)), .03)
for s in (1, -1): head.cut(ball((s * .455, 4.490, 2.84), .390), .05)
head.paint(ball((0, 4.03, 3.20), (.50, .30, .34)), "#8a72c4", .10, fur=.022); head.paint(ball((0, 4.30, 3.30), (.17, .42, .20)), "#6a50ac", .14)
head.paint(everywhere(lambda p: 4.98 - p[..., 1]), DEEP, .55); head.paint(ball((0, 3.90, 2.94), (.285, .115, .42)), "#5a1230", .03, fur=.0)
for s in (1, -1): head.paint(ball((s * .455, 4.49, 2.92), (.47, .45, .40)), "#1c1138", .10, fur=.020)
lipline = m.part("lips", "#1a0a26", 420, 90, gloss=.35, soft=.03)
lipline.both(near(tube([(0, 3.985, 3.452), (.055, 3.905, 3.440), (.170, 3.858, 3.408), (.300, 3.880, 3.318), (.405, 3.955, 3.205), (.475, 4.055, 3.110), (.505, 4.130, 3.055)], [.014, .019, .021, .021, .021, .018, .008])), lips, k=0).add(near(limb((0, 4.110, 3.500), (0, 3.985, 3.455), .011, .014)), "head", k=0)
nose = m.part("nose", "#e0668f", 200, 28, gloss=.55, trans=.3)
nose.both(ball((.050, 4.215, 3.472), (.082, .052, .052)), "head", k=.03).add(ball((0, 4.165, 3.482), (.050, .058, .045)), "head", k=.05)
jaw = m.part("jaw", "#765fb4", 560, 52, kind="plain", trans=.2, fur=.022, soft=.05)
jaw.add(ball((0, 3.82, 2.82), (.40, .165, .56)), "jaw").add(ball((0, 3.845, 3.235), (.215, .135, .165)), "jaw", k=.12).cut(ball((0, 4.02, 2.95), (.285, .115, .42)), .02)
jaw.paint(ball((0, 4.02, 2.93), (.29, .135, .43)), "#6a1636", .03, fur=.0); jaw.paint(everywhere(lambda p: p[..., 1] - 3.76), "#33225f", .12)
maw = m.part("maw", "#4a0c22", 420, 48, gloss=.35, trans=.25, soft=.05, ao=.8)
maw.add(ball((0, 3.98, 2.56), (.30, .17, .24)), "head", color="#3a0818").add(ball((0, 3.985, 2.96), (.285, .060, .43)), "head", k=0, color="#8a2444").add(ball((0, 3.895, 2.93), (.185, .050, .34)).bump(lambda p: -np.exp(-(p[..., 0] / .03) ** 2), .016), "jaw", k=0, color="#e8708a").add(ball((0, 3.922, 3.18), (.150, .038, .13)), "jaw", k=.04, color="#ee8098")
teeth = m.part("teeth", "#efe6d2", 330, 70, gloss=.6, trans=.3, soft=.01)
teeth.both(near(limb((.185, 3.955, 3.275), (.180, 3.760, 3.315), .046, .010)), "head")
fangs = m.part("fangs", "#efe6d2", 80, 40, gloss=.6, trans=.3, soft=.01); fangs.both(near(limb((.140, 3.900, 3.270), (.142, 3.985, 3.300), .032, .008)), "jaw")
for x in (.030, .090): teeth.both(near(ball((x, 3.930, 3.365 - x * .35), (.026, .032, .018))), "head")
whisk = m.part("whisk", "#d9c8f0", 240, 150, trans=.5)
for i, (y, z) in enumerate(((.16, 2.90), (.0, 2.98), (-.16, 2.98))): whisk.both(near(tube([(.34, 4.05 - i * .035, 3.27), (.80, 4.09 + y * .8, 3.30), (1.32, 4.02 + y * 1.5, z)], [.0135, .0115, .006])), "whiskL", k=0)

# --- Ears and horns: the silhouette ---
def ear(p, w, c0, tip, r0, r1, zs):
    a, b = np.array(c0, np.float32), np.array(tip, np.float32); d = b - a; L = float(d @ d); t = np.clip(((p - a) @ d) / L, 0, 1); q = p - a - t[..., None] * d; r = r0 + (r1 - r0) * t ** .8 + w * np.sin(np.pi * np.clip(t, 0, 1)); return (np.sqrt(q[..., 0] ** 2 + (q[..., 2] * zs) ** 2 + q[..., 1] ** 2) - r) / (1 + .3 * (zs - 1))
ears = m.part("ears", NIGHT, 900, 76, kind="plain", trans=.5, fur=.055, soft=.06)
E0, E1 = (.60, 4.92, 2.26), (1.10, 6.00, 2.02)
ears.both(Shape(lambda p: ear(p, .10, E0, E1, .34, .02, 2.3), (.1, 4.5, 1.8), (1.5, 6.1, 2.7)).cut(Shape(lambda p: ear(p, .08, (.63, 4.98, 2.44), (1.07, 5.82, 2.23), .245, .0, 1.9), (.1, 4.5, 1.8), (1.5, 6.1, 2.9)), .02), "earL")
for s in (1, -1): ears.paint(Shape(lambda p, s=s: ear(p * (s, 1, 1), .07, (.63, 4.98, 2.46), (1.06, 5.80, 2.27), .235, .0, 1.7), (-9,) * 3, (9,) * 3), "#a868c0", .05, fur=.020)
for x, y, l in ((.46, 4.98, .36), (.56, 5.00, .42), (.66, 5.02, .34)): ears.both(near(limb((x, y, 2.50), (x + .14, y + l, 2.46), .062, .012), .05), "earL", k=.02, color=LILAC, fur=.09)
horns = m.part("horns", "#1f1530", 2100, 122, kind="stripes", gloss=.42, trans=.15, soft=.05)
HP = np.array([(.33, 4.98, 2.42), (.54, 5.52, 2.20), (.96, 5.92, 1.76), (1.42, 6.02, 1.20), (1.72, 6.18, .66), (1.76, 6.50, .30)]); seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(HP, axis=0), axis=1))]
def ridges(p):
    q = p * (np.sign(p[..., :1]) * (1, 0, 0) + (0, 1, 1)); best = np.full(q.shape[:-1], 9.); at = np.zeros(q.shape[:-1])
    for i in range(5):
        a, d = HP[i], HP[i + 1] - HP[i]; t = np.clip((q - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(q - a - t[..., None] * d, axis=-1); at = np.where(r < best, seg[i] + t * (seg[i + 1] - seg[i]), at); best = np.minimum(best, r)
    s = at / .155; return (1 - np.abs((s % 1) * 2 - .7) ** 1.5) * sm(2.9, 1.0, at), at
horns.both(near(tube(HP, [.225, .212, .178, .135, .083, .018]), .08).bump(lambda p: ridges(p)[0], .030), "head")
horns.paint(everywhere(lambda p: np.where(p[..., 1] > 4.8, 1.55 - ridges(p)[1], 9.)), "#c9a878", 1.7)
# soft plates down his back, right in front of the rider
fins = m.part("fins", "#8a63d6", 720, 110, gloss=.15, trans=.8, soft=.02)
for z, y, j, h in ((-.08, 3.60, "body", .24), (-.50, 3.54, "body", .27), (-.94, 3.58, "rump", .27), (-1.36, 3.50, "rump", .24), (-1.80, 3.34, "tail1", .20), (-2.24, 3.24, "tail2", .17), (-2.68, 3.09, "tail3", .145), (-3.12, 2.94, "tail4", .125), (-3.56, 2.84, "tail5", .105)):
    leaf = tube([(0, y - h * .5, z + h * .30), (0, y + h * .40, z + h * .05), (0, y + h, z - h * .70)], [h * .52, h * .40, .012]); flat = Shape(lambda p, f=leaf.f: f(p * np.array((2.1, 1, 1), np.float32)) / 1.5, leaf.lo, leaf.hi)
    fins.add(near(flat, .06), j, k=0); fins.paint(ball((0, y - h * .1, z + h * .2), (.3, h * .55, h * .8)), DUSK, .10)

# --- Paws, big and soft, with pink beans underneath ---
paws = m.part("paws", LILAC, 2200, 118, kind="plain", trans=.2, fur=.045, soft=.05); beans = m.part("beans", "#e8809c", 640, 112, gloss=.25, trans=.45)
for j, (x, y, z), k in (("pawFL", FRONT[2], 1.16), ("pawBL", BACK[3], 1.07)):
    c = np.array((x, .265 * k, z + .17)); paws.both(ball(c, (.355 * k, .265 * k, .43 * k)), j).both(limb((x, y + .05, z - .02), (x, .30, z + .08), .215 * k, .25 * k), j, k=.12)
    for i, (dx, dz) in enumerate(((-.250, .275), (-.088, .365), (.088, .365), (.250, .275))): paws.both(ball(c + np.array((dx, -.090, dz)) * k, np.array((.125, .150, .165)) * k), j, k=.05, color=LILAC); beans.both(near(ball((x + dx * k, .030, c[2] + (dz + .050) * k), (.070 * k, .034, .080 * k))), j, k=0)
    for dx, dz, r in ((0, .0, .15), (-.10, -.07, .11), (.10, -.07, .11)): beans.both(near(ball((x + dx * k, .028, c[2] + dz * k), (r * k, .036, r * .9 * k))), j, k=.03)
paws.cut(plane((0, 1, 0), .010), .02); paws.paint(everywhere(lambda p: .36 - p[..., 1] - .05 * noise(p, 5, 2)), DUSK, .22)

# --- Tail with a brush of night at the end ---
tail = m.part("tail", NIGHT, 1100, 120, kind="galaxy", trans=.2, fur=.060, soft=.08); names = [f"tail{i}" for i in range(1, 8)] + ["tail7"]
tail.add(tube(T, [.29, .255, .225, .200, .178, .160, .150, .13]), Along(names, T), k=.05)
TE = np.array((0, 2.86, -4.84)); tail.add(near(tube([TE + (0, 0, .30), TE + (0, .08, -.10), TE + (0, .26, -.55), TE + (0, .46, -.92)], [.14, .21, .13, .012]), .12), "tail7", k=.10, color="#5f46a8", fur=.13)
for i in range(7):
    a = i / 7 * 2 * np.pi; o = np.array((np.cos(a), np.sin(a), 0)); tail.add(near(tube([TE + o * .10 + (0, .02, .12), TE + o * .185 + (0, .10, -.20), TE + o * .13 + (0, .26 + .05 * np.sin(i * 2.1), -.56 - .10 * np.cos(i * 1.7))], [.10, .085, .012]), .10), "tail7", k=.08, color="#6d50bc", fur=.13)
tail.paint(everywhere(lambda p: p[..., 2] + 5.05), "#b79af0", .5); tail.paint(everywhere(lambda p: 2.95 - p[..., 1] + (p[..., 2] + 3) * .2), DEEP, .5)

# --- Fluff on the chest and a forelock ---
ruff = m.part("ruff", LILAC, 1050, 78, trans=.35, fur=.30, soft=.08)
ruff.add(ball((0, 2.86, 1.46), (.46, .62, .34)), "ruff")
for i, (x, y, l) in enumerate(((0, 2.62, .56), (-.22, 2.78, .52), (.22, 2.78, .52), (-.38, 3.02, .46), (.38, 3.02, .46), (-.14, 3.02, .50), (.14, 3.02, .50))): ruff.add(near(tube([(x, y + .18, 1.56), (x * 1.12, y - .06, 1.84 - abs(x) * .4), (x * 1.18, y - l * .75, 1.92 - abs(x) * .5)], [.20, .17, .03]), .12), "ruff", k=.12, color="#8f79cc" if i % 2 else "#7c66bc", fur=.24)
ruff.paint(everywhere(lambda p: .40 - np.hypot(p[..., 0], (p[..., 1] - 2.75) * .55) + .05 * noise(p, 4, 9)), DUSK, .22)
for x, dx, l in ((0, .02, .40), (-.13, -.16, .33), (.13, .17, .34)): ruff.add(near(tube([(x, 5.08, 2.58), (x + dx * .5, 5.32, 2.78), (x + dx, 5.30, 2.78 + l)], [.12, .095, .015]), .08), "lock", k=.06, color="#4c3790", fur=.12)

# --- Georg's collar ---
CC = np.array((0, 3.58, 1.62), np.float32); CR = rot(rx=40); fwd = CR @ np.array((0, 0, 1), np.float32)
collar = m.part("collar", "#7a4a26", 700, 76, kind="cloth", gloss=.22, trans=.1, soft=.03); brass = m.part("brass", "#d9a441", 760, 110, kind="metal", soft=.02)
coat.paint(ring(CC, .74, .10, "y", 2.0).turned(CR, CC), DEEP, .09, fur=.02)
collar.add(ring(CC, .725, .045, "y", 3.0).turned(CR, CC), "neck").add(ring(CC, .742, .030, "y", 1.7).turned(CR, CC), "neck", k=.02, color="#8d5a30")
bk = CC + CR @ np.array((.765, 0, 0)); brass.add(near(box(bk, (.030, .165, .150), .025).cut(box(bk, (.09, .110, .095), .02), .01).turned(CR, bk)), "neck", k=0).add(near(box(bk + CR @ np.array((.015, 0, 0)), (.022, .026, .15), .02).turned(CR, bk)), "neck", k=0)
tr = CC + fwd * .790; brass.add(near(ring(tr + (0, -.045, .02), .075, .020, "z")), "tag", k=0)
TC = np.array((0, float(tr[1]) - .36, float(tr[2]) + .06)); disc = Shape(lambda p: np.maximum(np.hypot(p[..., 0] - TC[0], p[..., 1] - TC[1]) - .235, np.abs(p[..., 2] - TC[2]) - .016) - .012, TC - (.26, .26, .04), TC + (.26, .26, .04))
brass.add(near(disc), "tag", k=0).add(near(ring(TC + (0, 0, .024), .215, .016, "z")), "tag", k=.01); m.meta["tag"] = [float(x) for x in TC]; m.joint("collar", "tag", TC)

# --- Wings --------------------------------------------------------------------------------------
xz = lambda x, y, z: np.array((x, y, z), np.float64)
S, E, W = xz(.52, 3.52, .55), xz(1.95, 3.74, -.05), xz(3.40, 3.82, 1.05); R = xz(.50, 3.30, -1.35)
TIP = [xz(6.50, 3.66, -.45), xz(5.62, 3.62, -1.95), xz(4.15, 3.60, -2.68), xz(2.62, 3.56, -2.58)]; MID = [xz(5.20, 3.86, .74), xz(4.86, 3.84, -.32), xz(4.02, 3.82, -.84), xz(3.12, 3.78, -.84)]
m.pair("wingL", "chest", S).pair("wing2L", "wingL", E).pair("wing3L", "wing2L", W)
rib = lambda k, t: (lambda t: W * (1 - t) * (1 - 2 * t) + MID[k] * 4 * t * (1 - t) + TIP[k] * t * (2 * t - 1))(np.asarray(t, float)[..., None])
for k in range(4): m.pair(f"rib{k + 1}L", "wing3L", W); m.pair(f"rib{k + 1}bL", f"rib{k + 1}L", rib(k, .5))
m.pair("wingTipL", "rib1bL", TIP[0])
NAMES = [j[0] for j in m.joints]; J = {n: i for i, n in enumerate(NAMES)}
def wt(n, **w):
    o = np.zeros((n, len(NAMES)))
    for k, v in w.items(): o[:, J[k]] = v
    return o
def ribw(k, t): t = np.asarray(t, float); b = sm(.30, .70, t); return wt(len(t), **{f"rib{k + 1}L": 1 - b, f"rib{k + 1}bL": b})
UE = .463
def arm(u):
    u = np.asarray(u, float)[..., None]; a, b = S + (E - S) * u / UE, E + (W - E) * (u - UE) / (1 - UE); P = np.where(u < UE, a, b); s = .10; q = np.clip((u - UE + s) / (2 * s), 0, 1); A, B = S + (E - S) * (UE - s) / UE, E + (W - E) * s / (1 - UE); return np.where(np.abs(u - UE) < s, A * (1 - q) ** 2 + E * 2 * q * (1 - q) + B * q * q, P)
def armw(u): u = np.asarray(u, float); b = sm(UE - .07, UE + .07, u); c = 1 - sm(.0, .09, u); w3 = sm(.95, 1.0, u); return wt(len(u), chest=c * .8, wingL=(1 - c * .8) * (1 - b), wing2L=b * (1 - w3), wing3L=w3)
def rootw(z): z = np.asarray(z, float); c = sm(-.45, .45, z); r = 1 - sm(-1.25, -.55, z); return wt(len(z), chest=c, rump=r * (1 - c), body=(1 - c) * (1 - r))
class Mesh:
    def __init__(s): s.v, s.w, s.f, s.c, s.k = [], [], [], [], 0
    def grid(s, P, Wt, C, nu, nv, up=False): i = np.arange(nu * nv).reshape(nu, nv) + s.k; a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel(); s.v.append(P); s.w.append(Wt); s.c.append(C); f = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); q = P[f - s.k]; s.f.append(f[:, ::-1] if up and np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1].sum() < 0 else f); s.k += nu * nv; return s
    def done(s):
        v, w, c, f = np.concatenate(s.v), np.concatenate(s.w), np.concatenate(s.c), np.concatenate(s.f); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); key = np.round(v, 4); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); N = np.zeros((inv.max() + 1, 3))
        for q in range(3): np.add.at(N, inv[f[:, q]], fn)
        n = N[inv]; return v, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), f, c, w
def pack(v, n, f, c, w, fur=0.):
    # both sides at once: the right one is the mirror image
    other = lambda x: x[:-1] + {"L": "R", "R": "L"}.get(x[-1], x[-1]); mj = [J.get(other(x), J[x]) for x in NAMES]; w2 = np.zeros_like(w); w2[:, mj] = w
    v = np.concatenate([v, v * (-1, 1, 1)]); n = np.concatenate([n, n * (-1, 1, 1)]); f = np.concatenate([f, f[:, ::-1] + len(c)]); c = np.concatenate([c, c]); w = np.concatenate([w, w2])
    top = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, top, 1); ww = ww / ww.sum(1, keepdims=True); wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    return dict(v=v.astype(np.float32), n=n.astype(np.float32), f=f, col=np.clip(c, 0, 1).astype(np.float32), fur=np.full(len(v), fur, np.float32), bone=top, w=wi)
mixc = lambda a, b, t: hexc(a) * (1 - np.asarray(t)[:, None]) + hexc(b) * np.asarray(t)[:, None]
sheet = Mesh()
for k in range(3):   # between the ribs
    nu, nv = 8, 11; u, v = [q.ravel() for q in np.meshgrid(np.linspace(0, 1, nu), np.linspace(.015, 1, nv), indexing="ij")]
    A, B = rib(k, v), rib(k + 1, v); P = A * (1 - u)[:, None] + B * u[:, None]; dip = (.20, .19, .18)[k] * 4 * u * (1 - u) * v ** 2.2; P = W + (P - W) * (1 - dip)[:, None]; P[:, 1] += .16 * np.sin(np.pi * u) * np.sin(np.pi * v * .85)
    edge = np.maximum(sm(.80, 1, v), .55 * (1 - np.sin(np.pi * u)) ** 2); sheet.grid(P, ribw(k, v) * (1 - u)[:, None] + ribw(k + 1, v) * u[:, None], mixc("#3a2878", "#7452c4", sm(.2, 1.0, v)) * (1 - .30 * edge)[:, None] + hexc("#e08ae0") * (.30 * edge * sm(.7, 1, v))[:, None], nu, nv, True)
nu, nv = 13, 9; U, Vv = np.linspace(0, 1, nu), np.linspace(0, 1, nv); u, v = [q.ravel() for q in np.meshgrid(U, Vv, indexing="ij")]; o = lambda q: q[:, None]   # between the arm, the last rib and the flank
root = lambda t: S + (R - S) * np.asarray(t, float)[..., None] + np.asarray(np.sin(np.pi * np.asarray(t, float)) * .10)[..., None] * np.array((1, 0, 0)); trail = lambda t: R + (TIP[3] - R) * np.asarray(t, float)[..., None] + np.asarray(4 * np.asarray(t, float) * (1 - np.asarray(t, float)))[..., None] * np.array((0, .05, .46))
P = o(1 - v) * arm(u) + o(v) * trail(u) + o(1 - u) * root(v) + o(u) * rib(3, v) - (o((1 - u) * (1 - v)) * S + o(u * (1 - v)) * W + o((1 - u) * v) * R + o(u * v) * TIP[3]); P[:, 1] += .20 * np.sin(np.pi * u) * np.sin(np.pi * v * .9)
one = np.ones(1); cS, cW, cR, cT = armw(0 * one), armw(one), rootw(R[2] * one), ribw(3, one); wT = lambda t: cR * o(1 - t) + cT * o(t)
Wt = np.clip(o(1 - v) * armw(u) + o(v) * wT(u) + o(1 - u) * rootw(root(v)[:, 2]) + o(u) * ribw(3, v) - (o((1 - u) * (1 - v)) * cS + o(u * (1 - v)) * cW + o((1 - u) * v) * cR + o(u * v) * cT), 0, None)
sheet.grid(P, Wt, mixc("#33236c", "#6a4aba", sm(.1, .95, v * .7 + u * .3)) + hexc("#e08ae0") * o(.22 * sm(.85, 1, v)), nu, nv, True); first = sheet.k - nu * nv, sheet.k   # the panel next to his back has stars on both sides: the rider sees it all the time
nu, nv = 10, 4; u, v = [q.ravel() for q in np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")]   # the small sail in front of the elbow
F0 = lambda t: S + (W - S) * o(t) + o(4 * t * (1 - t)) * np.array((0, .02, -.10)) + o(1 - t) * np.array((0, 0, .16)); P = F0(u) * o(1 - v) + arm(u) * o(v); fw = o(1 - u) * (wt(len(u), chest=.6, wingL=.4)) + o(u) * wt(len(u), wing2L=1.); sheet.grid(P, fw * o(1 - v) + armw(u) * o(v), mixc("#2f2062", "#583d9e", 1 - v), nu, nv, True)
v_, n_, f_, c_, w_ = sheet.done()
g_ = c_.copy(); g_[:, 0] = .25 + .75 * sm(.35, .9, c_[:, 0]); inner = (f_[:, 0] >= first[0]) & (f_[:, 0] < first[1])
def cutout(f): used = np.unique(f); back = np.zeros(len(v_), int); back[used] = np.arange(len(used)); return used, back[f]
i1, f1 = cutout(f_[~inner]); i2, f2 = cutout(f_[inner]); up = v_ + n_ * .014
m.parts.append(Sheet(m, "wingtop", "plain", .12, .95, pack(up[i1], n_[i1], f1, c_[i1], w_[i1])))
m.parts.append(Sheet(m, "wingback", "galaxy", 0, .2, pack(up[i2], n_[i2], f2, g_[i2], w_[i2]), ao=0))
m.parts.append(Sheet(m, "wingsky", "galaxy", 0, .2, pack(v_ - n_ * .014, -n_, f_[:, ::-1], g_, w_), ao=0))
bones = Mesh()
def pipe(P, r, Wt, c, sides=7):
    n = len(P); T_ = np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); up = np.array((0, 1., 0)); a = np.cross(T_, up); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(a, T_); q = np.linspace(0, 2 * np.pi, sides + 1); r = np.asarray(r)[:, None, None]
    ringv = P[:, None] + r * (np.cos(q)[None, :, None] * a[:, None] + np.sin(q)[None, :, None] * b[:, None]); bones.grid(ringv.reshape(-1, 3), np.repeat(Wt, sides + 1, 0), np.repeat(c, sides + 1, 0), n, sides + 1)
t = np.r_[np.linspace(0, UE - .09, 5), np.linspace(UE - .06, UE + .06, 5), np.linspace(UE + .10, 1, 6)]; bulge = .060 * np.exp(-((t - .20) / .13) ** 2) + .045 * np.exp(-((t - .62) / .12) ** 2)
pipe(arm(t), .165 - .045 * t + bulge + .030 * np.exp(-((t - 1) / .05) ** 2), armw(t), mixc("#241748", "#2f2062", t), 9)
for k in range(4): t = np.linspace(0, 1, 9); pipe(rib(k, t), np.interp(t, [0, .08, .5, .52, 1], [.120, .092, .066, .072, .016]) * (1.12, 1, .95, .92)[k], ribw(k, t), mixc("#241748", "#4a3490", t), 6)
CL = np.array([W + (.02, .06, .04), W + (.05, .22, .20), W + (.10, .26, .42)]); pipe(CL, [.085, .062, .006], wt(3, wing3L=1.), np.tile(hexc("#c9a878"), (3, 1)), 6)
m.parts.append(Sheet(m, "ribs", "plain", .25, .3, pack(*bones.done()), ao=.3))

for s in (1, -1): m.eye("head", (s * .455, 4.490, 2.800), .410, iris="#f0a020", iris2="#fff08a", ring="#8a3c12", white="#5a2a4a", lid="#51378f", size=1.30, pupil=.44, emit=.28, aim=[s * 9, 1])
m.build("public/models/horn.mdl")
