"""Prut: an extremely polite, extremely round gentleman in orange velvet, built like a clementine."""
from sculpt import *
m = Model("prut")
m.joint("body", None, (0, .115, 0)).joint("belly", "body", (0, .350, 0)).joint("head", "belly", (0, .500, 0))
m.pair("cheekL", "head", (.150, .455, .210)).pair("browL", "head", (.105, .610, .235)).pair("stacheL", "head", (.020, .440, .315))
m.joint("hat", "head", (.022, .728, .005)).joint("bow", "belly", (0, .322, .335)).joint("lens", "head", (.112, .535, .27))
m.pair("armL", "belly", (.290, .450, .030)).pair("foreL", "armL", (.392, .358, .055)).pair("handL", "foreL", (.402, .232, .115)).joint("cane", "handR", (-.408, .205, .132))
m.pair("wingL", "belly", (.085, .490, -.280)).pair("legL", "body", (.112, .165, .0)).pair("footL", "legL", (.112, .060, .012))

def near(sh, r=.03):
    """Only evaluate a small shape close to it, so many little things stay cheap."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)
SW = Slide(("body", .10), ("belly", .30), ("head", .56))

# --- The clementine ---
segments = lambda p: np.cos(np.arctan2(p[..., 0], p[..., 2]) * 9) * np.clip(np.abs(p[..., 1] - .425) * 4.2 - .25, 0, 1)
fruit = m.part("fruit", "#ee7a1c", 3400, 96, fur=.016, trans=.28, soft=.05)
fruit.add(ball((0, .425, 0), (.330, .306, .318)), SW).both(ball((.150, .455, .195), (.108, .088, .098)), "cheekL", k=.07).add(ball((0, .335, .040), (.285, .198, .268)), "belly", k=.08)
fruit.field = lambda p: Part.field(fruit, p) - segments(p) * .0065
fruit.paint(everywhere(lambda p: .36 - p[..., 1]), "#dd6417", .32)
fruit.paint(everywhere(lambda p: p[..., 1] - .27), "#c9540f", .26)
fruit.paint(ball((0, .300, .285), (.190, .140, .130)), "#ea7826", .14)
def skin(x, y, lift=.0):
    """How far forward the velvet reaches at (x, y)."""
    a, b = .05, .60
    for _ in range(24):
        c = (a + b) / 2; a, b = (c, b) if fruit.field(np.array([[x, y, c]], np.float32))[0] < 0 else (a, c)
    return a + .013 + lift
for s in (1, -1): fruit.paint(ball((s * .178, .462, .268), .066), "#e2491f", .07); fruit.paint(ball((s * .110, .535, .270), .092), "#e4701c", .03, fur=.004)
face = m.part("lips", "#ef8430", 700, 44, kind="face", trans=.3)
face.add(ball((0, .384, .250), (.086, .046, .094)), "head")

limbs = m.part("limbs", "#dc6516", 900, 74, fur=.010, trans=.25, soft=.02)
limbs.both(limb((.275, .455, .028), (.392, .358, .055), .036, .031), "armL").both(limb((.392, .358, .055), (.402, .255, .105), .031, .030), "foreL", k=.01).both(limb((.112, .180, 0), (.112, .085, .008), .044, .036), "legL")
gloves = m.part("gloves", "#e9e3d6", 1500, 74, kind="cloth", trans=.2, soft=.01)
gloves.both(ball((.404, .208, .130), (.041, .045, .040)), "handL").both(ring((.402, .250, .108), .0290, .0105).turned(rot(rx=-24), (.402, .250, .108)), "handL", k=.006)
for i, x in enumerate((.430, .406, .381)): gloves.both(limb((x, .188, .146), (x + (.405 - x) * .22, .158, .166), .0165, .0150), "handL", k=.010)
gloves.both(limb((.374, .214, .142), (.362, .206, .176), .0155, .0135), "handL", k=.012)

shoes = m.part("shoes", "#33283a", 900, 62, kind="plain", gloss=.62)
shoes.both(ball((.116, .036, .062), (.054, .036, .080)), "footL").both(ball((.112, .034, -.018), (.044, .034, .046)), "footL", k=.02).cut(plane((0, 1, 0), .004), .006)
spats = m.part("spats", "#ebe5d8", 900, 62, kind="cloth", trans=.15)
spat = cone(.046, .118, .058, .043, c=(.112, .004), round=.008).join(ball((.114, .056, .036), (.050, .026, .050)), .022).cut(plane((0, 1, 0), .034), .006)
spats.both(spat, "footL")
for i in range(3): spats.both(near(ball((.166 - i * .0045, .058 + i * .021, .012), .0062)), "footL", k=0, color="#3a2f42")

# --- Top hat, monocle, moustache, bow tie, walking stick ---
hat = m.part("hat", "#352b41", 1500, 82, kind="cloth", gloss=.22, ao=.8)
B = np.array((.022, .722, .005))
hs = lathe([(.0, .068), (.05, .070), (.12, .073), (.165, .081), (.176, .079)]).cut(lathe([(.158, .066), (.18, .071)]), .003)
hs = Shape(lambda p, f=hs.f: f(p - B.astype(np.float32)), hs.lo + B, hs.hi + B)
hat.add(hs, "hat").add(Shape(lambda p: np.hypot(np.maximum(np.hypot(p[..., 0] - B[0], p[..., 2] - B[2]) - .108, 0), p[..., 1] - B[1] - .008 - 1.9 * np.clip(np.hypot(p[..., 0] - B[0], p[..., 2] - B[2]) - .070, 0, .06) ** 2 * (1 + np.abs(p[..., 0] - B[0]) * 14)) - .0085, B - (.125, .01, .125), B + (.125, .055, .125)), "hat", k=.010)
band = m.part("band", "#c5405c", 420, 60, kind="cloth", gloss=.2)
band.add(Shape(lambda p: np.maximum(np.abs(np.hypot(p[..., 0] - B[0], p[..., 2] - B[2]) - .0705) - .0035, np.abs(p[..., 1] - B[1] - .037) - .0170) - .001, B - (.08, 0, .08), B + (.08, .06, .08)), "hat")
leaf = m.part("leaf", "#4f9a35", 420, 60, kind="plain", trans=.8, gloss=.2)
L0 = B + (.066, .034, .030); leaf.add(near(ball(L0 + (.012, .034, .008), (.0075, .042, .021)).turned(rot(rz=-26, rx=16), L0)), "hat").add(near(ball(L0 + (.006, .026, -.012), (.0065, .031, .016)).turned(rot(rz=-52, rx=-22), L0)), "hat", k=.004, color="#6fb340").add(near(ball(L0, .011)), "hat", k=.004, color="#e9e2cf")
gold = m.part("gold", "#e0a52e", 1300, 150, kind="metal", gloss=.7)
gold.add(near(ring((.110, .538, .338), .0830, .0074, axis="z").turned(rot(ry=17, rx=-13), (.110, .538, .338))), "lens")
for y in (.246, .186): z = skin(0, y); gold.add(near(ball((0, y, z), (.0170, .0170, .011)).turned(rot(rx=(.36 - y) * 230), (0, y, z))), "belly", k=0)
gold.add(near(ball((-.408, .300, .137), .0235)), "cane", k=0).add(near(cone(.268, .281, .0125, .0125, c=(-.408, .136))), "cane", k=.003)
chain = [(.186, .505, .322)] + [(x, y, skin(x, y, .004)) for x, y in ((.226, .450), (.238, .385), (.214, .320), (.165, .285))]
from scipy.interpolate import CubicSpline
S = CubicSpline(np.linspace(0, 1, 5), np.array(chain)); L = np.linalg.norm(np.diff(S(np.linspace(0, 1, 200)), axis=0), axis=1).sum(); n = int(L / .0135)
for i in range(n + 1): gold.add(near(ball(S(i / n), .0056), .012), Slide(("belly", .33), ("lens", .48)), k=.0025)
stache = m.part("stache", "#5b2f1e", 1200, 84, kind="plain", gloss=.28, trans=.2, soft=.015)
stache.both(tube([(.003, .444, .326), (.052, .434, .344), (.120, .412, .322), (.186, .420, .280), (.228, .458, .238), (.224, .500, .230), (.196, .506, .250), (.190, .482, .262)], [.0160, .0265, .0215, .0140, .0100, .0078, .0062, .0048]), "stacheL", k=.008)
brow = m.part("brows", "#5b2f1e", 420, 50, kind="plain", gloss=.2)
brow.both(tube([(.046, .640, .262), (.098, .655, .246), (.156, .628, .218)], [.0095, .0135, .0065]), "browL")
nose = m.part("nose", "#e8571a", 260, 26, trans=.45, gloss=.2)
nose.add(ball((0, .482, .332), (.035, .031, .031)), "head")
tie = m.part("tie", "#146069", 700, 58, kind="cloth", gloss=.15)
bx, by = .352, .318
wing = limb((.016, by, bx), (.070, by, bx - .004), .012, .040).cut(ball((.118, by, bx + .004), (.026, .020, .05)), .010).within(box((.06, by, bx - .002), (.08, .06, .0165), .012), .008)
tie.both(wing, "bow").add(box((0, by, bx + .004), (.0175, .0205, .0190), .010), "bow", k=.003, color="#0f474f")
for x, y in ((.044, .012), (.074, -.012), (.078, .020), (.050, -.014)): tie.both(near(ball((x, by + y, bx + .0135), (.0062, .0062, .0035))), "bow", k=0, color="#efe4c4")
cane = m.part("cane", "#4a2c1d", 260, 90, gloss=.5)
cane.add(limb((-.408, .290, .137), (-.408, .010, .137), .0095, .0080), "cane")

# --- Wings that are far too small ---
wings = m.part("wings", "#c04a12", 1300, 96, trans=.9, soft=.02)
W0 = np.array((.085, .480, -.282)); WR = rot(ry=26, rz=8)
def poly(pts):
    pts = np.array(pts, np.float32)
    def f(x, y):
        d = np.full(x.shape, 9., np.float32); inside = np.zeros(x.shape, bool)
        for i in range(len(pts)):
            (ax, ay), (bx, by) = pts[i - 1], pts[i]; ex, ey = bx - ax, by - ay; wx, wy = x - ax, y - ay; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
            d = np.minimum(d, np.hypot(wx - ex * t, wy - ey * t)); inside ^= ((ay > y) != (by > y)) & (x < ex * (y - ay) / (ey if abs(ey) > 1e-9 else 1e-9) + ax)
        return np.where(inside, -d, d)
    return f
fan = poly([(0, 0), (.040, .095), (.120, .142), (.232, .128), (.196, .020), (.118, -.052), (.012, -.058)])
def bat(p):   # three fingers and a scalloped edge, drawn flat and then turned into place
    q = (p - W0) @ WR; x, y, z = q[..., 0], q[..., 1], q[..., 2]
    bays = np.minimum.reduce([np.hypot(x - a, y - b) - c for a, b, c in ((.242, .062, .050), (.180, -.045, .053), (.062, -.088, .050))])
    return np.maximum.reduce([fan(x, y), -bays, np.abs(z - .9 * x * (x - .23)) - .0050]) - .003
wings.both(Shape(bat, (.05, .38, -.45), (.34, .68, -.20)), "wingL")
for q in ([(0, .0, 0), (.040, .092, 0), (.120, .138, 0), (.226, .124, 0)], [(.040, .092, 0), (.125, .080, 0), (.190, .022, 0)], [(.040, .092, 0), (.092, .030, 0), (.114, -.046, 0)]):
    wings.both(near(tube([W0 + WR @ (np.array(v) + (0, 0, .9 * v[0] * (v[0] - .23))) for v in q], [.0100, .0085, .0050])), "wingL", k=.006, color="#e2701f")

for s in (1, -1): m.eye("head", (s * .108, .537, .252), .073, iris="#3f6f3a", iris2="#a8d36a", ring="#1d3319", lid="#f08a2c", size=.78, pupil=.56, aim=[s * 7, 0])
m.build("public/models/prut.mdl")
