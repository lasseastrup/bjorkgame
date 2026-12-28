"""Gab: whoever lives under the bed. As large and soft as the bedclothes when one has shaken them, blue as a quarter past nine in the
evening, with a mouth that goes from ear to ear, and that is where he keeps the night: the sky is in there, and a small moon hangs
where others have a uvula. A nightcap with a star in the end to see by, one slipper (the other one has been lost for sixty years),
and a patch of red cloth that somebody has sewn on with great care.

He is made with his mouth almost shut: the head turns about a hinge far back, and the jaw drops a little (src/actors/small.js)."""
from sculpt import *

m = Model("gab")
YM, A, HY, HZ = .520, .52, .588, -.130 # the mouth: how high in the middle, how much of a smile, and the hinge
sheet = lambda p: p[..., 1] - (YM + A * p[..., 0] ** 2)
BIG = ((-9,) * 3, (9,) * 3)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

class Hinge(Slide):
    """Above the mouth all is head, and below it all is belly; behind the hinge the one goes over into the other."""
    def __init__(s): pass
    def weights(s, v):
        x, y, z = v[:, 0], v[:, 1], v[:, 2]; above = (sheet(v) > 0).astype(np.float32); behind = sm(HZ + .070, HZ - .090, z)
        head = above * (1 - behind) + sm(HY - .15, HY + .15, y) * behind
        jaw = (1 - head) * sm(.33, .47, y) * sm(-.06, .16, z); rest = 1 - head - jaw; low = sm(.30, .16, y)
        return dict(head=head, jaw=jaw, chest=rest * (1 - low), body=rest * low)
soul = Hinge()

m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .160, 0)).joint("chest", "body", (0, .300, 0)).joint("jaw", "chest", (0, HY - .05, HZ + .02)).joint("head", "chest", (0, HY, HZ))
m.pair("armL", "chest", (.352, .440, .050)).pair("handL", "armL", (.478, .268, .130)).pair("footL", "base", (.165, .110, .030))
m.pair("earL", "head", (.292, .930, -.040)).pair("tipL", "earL", (.430, .790, -.040))
m.joint("tongue", "jaw", (0, .455, .000)).joint("moon", "head", (0, .735, .010))
CAP = [(.000, .960, -.045), (.006, 1.080, -.075), (-.045, 1.180, -.090), (-.170, 1.235, -.075), (-.310, 1.205, -.035), (-.425, 1.110, .015), (-.485, .985, .060)]
RAD = [.232, .186, .143, .105, .074, .050, .030]
for i in range(4): m.joint(f"cap{i}", "head" if i == 0 else f"cap{i - 1}", CAP[(0, 2, 4, 5)[i]])

NIGHT, DEEP, SOFT, PALE, ROSE = "#3149a6", "#1c2a70", "#7f9cf2", "#b4c6ff", "#ec9ad6"
pillow = ball((0, .405, -.004), (.418, .345, .338)).join(ball((0, .748, -.016), (.378, .318, .312)), .16).join(ball((.232, .590, .118), (.158, .108, .150)), .07).join(ball((-.232, .590, .118), (.158, .108, .150)), .07)
def front(x, y, lift=0.):
    """How far to the front one finds him here."""
    z = np.linspace(.60, .0, 900, dtype=np.float32); p = np.stack([np.full_like(z, x), np.full_like(z, y), z], -1); return float(z[np.argmax(pillow(p) < 0)]) + lift
slit = Shape(lambda p: np.abs(sheet(p)) - np.clip((p[..., 2] - HZ - .030) * .036, -.02, .0145), *BIG)
hollow = ball((0, .565, .040), (.262, .190, .218))
inside = lambda grow: Shape(lambda p: np.maximum(hollow(p) - grow, -(p[..., 2] - HZ - .010) * 1.0), hollow.lo - .02, hollow.hi + .02)

fur = m.part("fur", NIGHT, 9600, 150, fur=.034, trans=.34, soft=.03)
fur.add(pillow, soul)
arm = limb((.338, .446, .046), (.470, .282, .124), .078, .066)
fur.cut(inside(0.), .010).cut(slit, .016)
fur.paint(ball((0, .285, .330), (.270, .215, .230)), SOFT, .07, fur=.026).paint(ball((0, .610, .330), (.265, .130, .150)), SOFT, .05, fur=.016)
for s in (1, -1): fur.paint(ball((s * .148, .812, .250), (.105, .100, .110)), PALE, .022, fur=.007).paint(ball((s * .262, .640, .245), (.066, .046, .080)), ROSE, .06)
fur.paint(plane((0, 1, 0), .100), DEEP, .16).paint(ball((0, .62, -.42), (.36, .46, .20)), DEEP, .16)
fur.paint(inside(.014), "#10123a", .006, fur=.001).paint(slit.grow(.0045), "#4b3aa0", .006, fur=.004)
limbs = m.part("arms", NIGHT, 2600, 110, fur=.030, trans=.34, soft=.035)
limbs.both(arm, Slide(("armL", .345), ("handL", .455), axis=0), k=.02).both(ball((.496, .246, .142), (.082, .080, .078)), "handL", k=.03)
limbs.paint(ball((.500, .218, .205), (.055, .050, .035)), PALE, .02, fur=.006).paint(ball((-.500, .218, .205), (.055, .050, .035)), PALE, .02, fur=.006)
# The slide goes from the shoulder outwards; on the right hand side that is the other way round
limbs.ops[1] = ("+", arm.mirrored(), Slide(("handR", -.455), ("armR", -.345), axis=0), .02, None, None)
for x in (.462, .500, .538):
    limbs.both(ball((x, .190, .176), (.026, .030, .030)), "handL", k=.012)
# Ears that hang, because they have been slept on
ears = m.part("ears", "#293f96", 2200, 110, fur=.024, trans=.40, soft=.045)
ears.both(tube([(.270, .925, -.045), (.375, .895, -.045), (.448, .790, -.040), (.470, .655, -.026)], [.052, .062, .082, .066]), Slide(("earL", .36), ("tipL", .45), axis=0), k=.02)
ears.ops[1] = ("+", ears.ops[1][1], Slide(("tipR", -.45), ("earR", -.36), axis=0), .02, None, None)
ears.cut(Shape(lambda p: -(np.abs(p[..., 2] + .040) - .052), *BIG), .03)
for s in (1, -1): ears.paint(ball((s * .455, .735, .035), (.050, .115, .050)), ROSE, .025, fur=.008)

# What is in there: the night
sky = m.part("night", "#6a4ad0", 3000, 120, kind="galaxy", ao=0, soft=.03)
sky.add(inside(-.004).shell(.0042), soul).cut(slit.grow(.006), .002)
tongue = m.part("tongue", "#ff7f9c", 900, 80, gloss=.5, trans=.6, soft=.05)
tongue.add(ball((0, .452, .075), (.150, .040, .150)), Slide(("jaw", -.04), ("tongue", .10), axis=2)).add(ball((0, .470, .165), (.120, .034, .085)), "tongue", k=.04)
tongue.cut(Shape(lambda p: np.hypot(p[..., 0], (p[..., 1] - .512)) - .017, *BIG), .02)
moon = m.part("moon", "#ffd35c", 700, 90, kind="glow", ao=0)
c = (0, .655, .012); moon.add(ball(c, (.050, .050, .017)), "moon").cut(ball((.026, .667, .012), (.041, .041, .06)), .004).add(limb((-.010, .700, .010), (0, .745, .008), .0045), "moon", k=.004)
teeth = m.part("teeth", "#fff6dc", 700, 80, gloss=.7, trans=.4)
for s in (1, -1): x = s * .168; z = front(x, YM + A * x * x + .012); teeth.add(limb((x, YM + A * x * x - .030, z - .012), (x * 1.01, YM + A * x * x + .036, z + .010), .0290, .0190), "jaw")
nose = m.part("nose", "#17123a", 600, 72, gloss=.85)
z = front(0, .700); nose.add(ball((0, .704, z + .008), (.064, .044, .040)), "head").add(ball((0, .690, z + .010), (.040, .040, .034)), "head", k=.03)

# The nightcap, in stripes. It is so long that it hangs down on one side, and there is the star
P = np.array(CAP, np.float32); n = 26
def along(u):
    u = u * (len(P) - 1); i = min(int(u), len(P) - 2); t = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
    q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); r0, r1 = RAD[i], RAD[i + 1]; return q, r0 + (r1 - r0) * t
cap = m.part("cap", "#e2402f", 4400, 150, kind="knit", trans=.06, soft=.035)
reach = Slide(("cap0", 0.), ("cap1", 2.2), ("cap2", 4.0), ("cap3", 5.4))
class Along(Slide):
    """Weights by how far out on the cap one is."""
    def __init__(s): pass
    def weights(s, v):
        w = np.zeros((len(v), 3), np.float32); w[:, 1] = far(v) * (len(P) - 1); return reach.weights(w)
U = np.linspace(0, 1, 200); C = np.stack([along(u)[0] for u in U])
far = lambda v: U[np.argmin(((v[:, None] - C[None]) ** 2).sum(-1), 1)]
out = Along()
for i in range(n - 1):
    (a, ra), (b, rb) = along(i / (n - 1)), along((i + 1) / (n - 1)); cap.add(limb(tuple(a), tuple(b), ra, rb), out, k=.004)
cap.cut(ball((0, .800, -.020), (.352, .260, .290)), .01)
# Its stripes are drawn by the shader, which has to know how far along the cap it is: that is the red in it (and all of the blue)
trip = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
cap.paint(plane((0, 1, 0), 9.), lambda v: np.stack([np.interp(far(v), U, trip / trip[-1]), 0 * v[:, 0], 0 * v[:, 0] + 1], 1), .01)
cap.add(ball((0, .930, -.085), (.236, .110, .215)), "cap0", k=.03)
brim = m.part("brim", "#fff3da", 2000, 110, fur=.022, trans=.5, soft=.02)
R = rot(-15, 0, 0); brim.add(ring((0, .958, -.050), .238, .042).turned(R, (0, .958, -.050)), "head")
star = m.part("star", "#ffd84a", 900, 100, kind="glow", ao=0)
S = np.array((-.505, .892, .088))
def five(p):
    q = p - S; a = np.arctan2(q[..., 0], q[..., 1]); r = np.hypot(q[..., 0], q[..., 1]); k = np.abs((a / (2 * np.pi / 5)) % 1 - .5) * 2; edge = .040 + .044 * k ** 1.4; return np.maximum((r - edge) * .72, np.abs(q[..., 2]) - .022 + .010 * r / .08)
star.add(Shape(five, S - .10, S + .10), "cap3")

# One foot has a slipper on, and the other has not
foot = m.part("foot", NIGHT, 1500, 90, fur=.022, trans=.35, soft=.02)
foot.add(limb((-.165, .150, .010), (-.168, .070, .030), .085, .075), "footR").add(ball((-.170, .058, .085), (.098, .060, .128)), "footR", k=.04)
for x in (-.222, -.170, -.118): foot.add(ball((x, .050, .196 - abs(x + .17) * .5), (.034, .036, .036)), "footR", k=.016, color=PALE, fur=.006)
foot.add(limb((.165, .150, .010), (.166, .080, .020), .085, .070), "footL").cut(plane((0, 1, 0), .003), .006)
shoe = m.part("slipper", "#f7659f", 2400, 110, fur=.018, trans=.25, soft=.02)
shoe.add(ball((.170, .066, .085), (.116, .066, .162)), "footL").add(limb((.136, .105, .172), (.098, .235, .150), .030, .026), "footL", k=.015).add(limb((.204, .105, .172), (.246, .225, .130), .030, .026), "footL", k=.015)
shoe.cut(ball((.166, .150, -.010), (.076, .100, .085)), .012).cut(plane((0, 1, 0), .003), .006)
shoe.paint(ball((.170, .052, .252), (.056, .036, .044)), "#fff3f6", .02, fur=.010).paint(limb((.128, .140, .205), (.098, .228, .180), .015), "#ffd3e4", .01, fur=.006).paint(limb((.212, .140, .203), (.246, .218, .160), .015), "#ffd3e4", .01, fur=.006)
dots = m.part("slipperface", "#2a1c30", 300, 60, gloss=.8)
for x in (.126, .214): dots.add(ball((x, .100, .222), (.0165, .0195, .016)), "footL", k=0)
dots.add(ball((.170, .078, .262), (.020, .014, .014)), "footL", k=0, color="#c2255c")

# The patch: a piece of a red coat, with one of its buttons, sewn on by somebody who had not done it before
K, W2, rz = np.array((.205, .290)), .082, np.radians(-13)
def uv(p):
    x, y = p[..., 0] - K[0], p[..., 1] - K[1]; return x * np.cos(rz) + y * np.sin(rz), -x * np.sin(rz) + y * np.cos(rz)
def at(u, v, lift=0.):
    x, y = K[0] + u * np.cos(rz) - v * np.sin(rz), K[1] + u * np.sin(rz) + v * np.cos(rz); return (x, y, front(x, y) + lift)
low = Slide(("body", .16), ("chest", .30))
patch = m.part("patch", "#d8342f", 900, 130, kind="cloth", trans=.2, soft=.02)
def cloth(p):
    u, v = uv(p); r = .020; q = np.stack([np.abs(u) - W2 + r, np.abs(v) - W2 + r], -1); d = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r; return np.maximum(d, np.abs(pillow(p) - .0215) - .0080)
patch.add(Shape(cloth, (K[0] - .125, K[1] - .125, .16), (K[0] + .125, K[1] + .125, .42)), low)
thread = m.part("thread", "#fff0cf", 1400, 170, kind="knit", trans=.2, soft=.02)
for side in range(4):
    for t in np.linspace(-.70, .70, 4):
        w = t * W2 + .004 * np.sin(side * 7 + t * 9); a, b = (W2 - .017, W2 + .015); e = .006 * np.cos(side * 5 + t * 13)
        q = [(w, a, w + e, b), (a, w, b, w + e), (w, -a, w + e, -b), (-a, w, -b, w + e)][side]; thread.add(limb(at(q[0], q[1], .031), at(q[2], q[3], .024), .0062), low, k=0)
knob = m.part("button", "#ffe58a", 700, 110, kind="metal", gloss=.9, soft=.02)
kx, ky, kz = at(0, 0, .034); nx = np.array((kx / .418 ** 2, (ky - .405) / .345 ** 2, kz / .338 ** 2)); nx /= np.linalg.norm(nx); kq = np.array((kx, ky, kz))
def disc(R, h, lift=0.): return Shape(lambda p: np.maximum(np.linalg.norm((p - kq) - ((p - kq) @ nx)[..., None] * nx, axis=-1) - R, np.abs((p - kq) @ nx - lift) - h), kq - R - .02, kq + R + .02)
knob.add(disc(.033, .0055), low).add(disc(.033, .0035, .006).cut(disc(.025, .02, .006)), low, k=.004)
u0 = np.cross(nx, (0, 1, 0)); u0 /= np.linalg.norm(u0); v0 = np.cross(nx, u0)
for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)): knob.cut(ball(tuple(kq + (u0 * sx + v0 * sy) * .0090), .0050), .001)

brow = m.part("brows", "#141d55", 800, 76, kind="hair", fur=.007, trans=.1)
m.pair("browL", "head", (.150, .912, .225)); z = front(.15, .925); brow.both(tube([(.090, .932, front(.090, .932) + .010), (.148, .936, z + .012), (.206, .912, front(.206, .912) + .010)], [.0125, .0165, .0095]), "browL")
for s in (1, -1): m.eye("head", (s * .148, .806, front(.148, .806) - .050), .086, iris="#f5a623", iris2="#ffe98a", ring="#6b2f05", white="#f6f4ff", lid="#5f7be0", size=.92, pupil=.60, aim=(s * 5, -3), squash=(1, 1.06, .9))
m.build("public/models/gab.mdl")
