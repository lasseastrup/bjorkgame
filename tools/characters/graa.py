"""Hr. Grå: a long, thin inspector. Overcoat, waistcoat, bowler hat, waxed moustache and a nose to look down.
Sculpted in his real colours (red hair, rosy skin, moss-green coat, mustard scarf); the game takes them away."""
from sculpt import *
KIND.update(coat=10)  # surfaces drawn by this character's own pattern (GLSL)
m = Model("graa")
m.joint("hips", None, (0, .90, 0)).joint("spine", "hips", (0, 1.02, 0)).joint("chest", "spine", (0, 1.18, 0)).joint("neck", "chest", (0, 1.40, 0)).joint("head", "neck", (0, 1.50, 0))
m.pair("armL", "chest", (.135, 1.335, 0)).pair("foreL", "armL", (.336, 1.154, .005)).pair("handL", "foreL", (.529, .980, .015))
m.pair("legL", "hips", (.062, .840, 0)).pair("shinL", "legL", (.066, .460, .004)).pair("footL", "shinL", (.068, .085, -.012))
m.joint("hat", "head", (0, 1.855, -.01)).joint("nose", "head", (0, 1.715, .135)).joint("stache", "head", (0, 1.628, .165)).pair("stacheL", "stache", (.032, 1.624, .184))
m.joint("tail", "hips", (0, .95, -.10)).pair("flapL", "hips", (.10, .95, .08)).joint("scarf", "chest", (.045, 1.385, .125)).joint("scarf2", "scarf", (.050, 1.24, .172))
m.joint("case", "chest", (.529, .980, .015)).joint("book", "chest", (.20, 1.2, .30)).joint("pencil", "chest", (-.20, 1.2, .30)).joint("hanky", "handR", (-.56, .945, .02))
SQ = .86
moved = lambda t, d: (lambda D: Shape(lambda p: t.f(p - D), t.lo + D, t.hi + D))(np.array(d, np.float32))
tor = lambda y, R, r, sq=SQ, fl=1.0, cz=0.0: Shape(lambda p: np.hypot(np.hypot(p[..., 0], (p[..., 2] - cz) / sq) - R, (p[..., 1] - y) * fl) - r, (-R - r, y - r / fl, cz - R - r), (R + r, y + r / fl, cz + R + r))
ang = lambda p: np.arctan2(p[..., 0], p[..., 2])

# --- Head --------------------------------------------------------------------------------------------
head = m.part("head", "#ffffff", 1900, 96, kind="face", trans=.25, soft=.03)
head.add(ball((0, 1.705, 0), (.152, .200, .160)), "head").add(ball((0, 1.590, .028), (.118, .090, .116)), "head", k=.08).both(ball((.080, 1.628, .078), (.058, .058, .062)), "head", k=.06)
head.add(ball((0, 1.525, .078), (.046, .034, .040)), "head", k=.045).add(limb((0, 1.52, -.01), (0, 1.38, -.004), .054, .052), Slide(("neck", 1.42), ("head", 1.52)), k=.03)
head.both(ball((.112, 1.612, .118), (.035, .030, .030)), "head", k=.05)
for sx in (1, -1): head.paint(ball((sx * .098, 1.628, .125), (.042, .036, .050)), "#ffb09a", .05)
nose = m.part("nose", "#ffffff", 420, 48, kind="skin", trans=.55, soft=.03)
nose.add(tube([(0, 1.772, .128), (0, 1.735, .172), (0, 1.705, .232), (0, 1.672, .286)], [.016, .021, .024, .029]), "nose").add(ball((0, 1.664, .298), (.034, .032, .034)), "nose", k=.02).both(ball((.024, 1.664, .272), (.016, .014, .018)), "nose", k=.014)
nose.paint(ball((0, 1.660, .312), .050), "#ff9e88", .05)
ears = m.part("ears", "#ffffff", 520, 60, kind="skin", trans=.8)
ears.both(ball((.166, 1.688, -.016), (.020, .056, .040)).cut(ball((.182, 1.692, -.002), (.011, .034, .023)), .008).turned(rot(ry=28), (.150, 1.688, -.016)), "head")
ears.paint(Shape(lambda p: .150 - np.abs(p[..., 0]), (-1,) * 3, (1, 2, 1)), "#ffb39c", .06)

hair = m.part("hair", "#ffffff", 1700, 92, kind="hair", gloss=.16, soft=.02)
hf = ball((0, 1.655, .150), (.142, .170, .170))
hair.add(ball((0, 1.738, -.018), (.163, .186, .172)).cut(hf, .03).cut(plane((0, 1, 0), 1.610), .03), "head")
for s in (1, -1): hair.add(tube([(s * .142, 1.755, .045), (s * .152, 1.690, .056), (s * .142, 1.640, .066)], [.022, .019, .010]), "head", k=.016)
# Hair combed flat with a side parting, and one tuft that has never obeyed
for x0, y0, x1, y1, z0, z1 in ((.070, 1.905, -.070, 1.880, .075, .110), (.070, 1.918, -.105, 1.895, .030, .055), (.070, 1.920, -.115, 1.890, -.02, -.01)):
    hair.add(tube([(x0, y0, z0), ((x0 + x1) / 2, y0 + .014, (z0 + z1) / 2 + .01), (x1, y1, z1), (x1 - .045, y1 - .060, z1 - .010)], [.018, .030, .030, .012]), "head", k=.018)
hair.add(tube([(.095, 1.905, .06), (.130, 1.865, .070), (.146, 1.80, .050)], [.022, .026, .016]), "head", k=.018)
hair.add(tube([(.010, 1.915, -.085), (.022, 1.955, -.105), (.052, 1.985, -.100), (.082, 1.985, -.085)], [.026, .020, .013, .004]), "head", k=.02).add(tube([(-.020, 1.910, -.085), (-.030, 1.945, -.115), (-.020, 1.970, -.140)], [.024, .016, .004]), "head", k=.02)
st = m.part("stache", "#ffffff", 460, 70, kind="hair", gloss=.5, soft=.02)
for s in (1, -1): st.add(tube([(0, 1.634, .184), (s * .036, 1.622, .190), (s * .074, 1.622, .176), (s * .106, 1.640, .156), (s * .118, 1.668, .148), (s * .104, 1.684, .152)], [.0125, .0155, .0125, .0085, .0055, .0028]), Slide(("stache", s * .018), ("stacheL" if s > 0 else "stacheR", s * .066), axis=0), k=.008)

# --- Bowler hat ----------------------------------------------------------------------------------------
HZ = -.010
def brim(p):
    x, y, z = p[..., 0], p[..., 1] - 1.858 - 1.15 * p[..., 0] ** 2 + .35 * (p[..., 2] - HZ) ** 2, p[..., 2] - HZ; r = np.hypot(x, z / 1.06)
    q = np.stack([np.maximum(r - .218, 0), np.abs(y)], -1); return np.minimum(np.linalg.norm(q, axis=-1) - .0065, np.hypot(r - .219, y - .006) - .0125)
hat = m.part("hat", "#54503a", 1300, 84, kind="plain", soft=.02, gloss=.12, group="hat")
hat.add(lathe([(1.850, .158), (1.880, .166), (1.930, .162), (1.980, .140), (2.020, .098), (2.045, .040), (2.050, .004)], c=(0, HZ), squash=1.05), "hat").add(Shape(brim, (-.24, 1.82, -.26), (.24, 1.95, .24)), "hat", k=.012)
hat.cut(ball((0, 1.830, HZ), (.150, .135, .158)), .008)
band = m.part("hatband", "#c98f2a", 520, 64, kind="plain", gloss=.25, group="hat")
band.add(tor(1.890, .1665, .0165, 1.05, .55, HZ), "hat").add(box((.166, 1.890, -.012), (.010, .021, .026), .008), "hat", k=.004)

# --- Waistcoat, collar, scarf ------------------------------------------------------------------------------
up = Slide(("hips", .92), ("spine", 1.04), ("chest", 1.20))
wc = m.part("waistcoat", "#b98d56", 700, 64, kind="outfit", soft=.03)
wc.add(lathe([(.90, .118), (.96, .130), (1.08, .127), (1.20, .142), (1.31, .131), (1.38, .080), (1.41, .058)], squash=.88), up).both(ball((.034, .905, .098), (.040, .040, .022)), "hips", k=.02)
brass = m.part("brass", "#d39a34", 620, 110, kind="metal", gloss=.9, soft=.02)
for y, z in ((1.255, .1245), (1.195, .1265), (1.135, .1215), (1.075, .1165), (1.015, .1175)): brass.add(ball((0, y, z), (.0105, .0105, .0065)), up, k=0)
brass.add(tube([(.004, 1.135, .124), (.028, 1.100, .127), (.056, 1.098, .121), (.074, 1.120, .108)], [.0042, .0042]), up, k=0)
brass.add(ball((.102, 1.262, .126), (.019, .021, .008)).turned(rot(ry=32), (.102, 1.262, .126)), "chest", k=0)  # the inspector's badge
col = m.part("collar", "#e6dfd2", 460, 54, kind="plain", soft=.03)
col.add(lathe([(1.385, .070), (1.43, .066), (1.472, .070)], squash=.95).cut(lathe([(1.36, .058), (1.43, .056), (1.50, .062)], squash=.95), .004).cut(ball((0, 1.485, .080), (.026, .040, .040)), .008), "neck")
for s in (1, -1): col.add(tube([(s * .020, 1.462, .070), (s * .036, 1.435, .080), (s * .050, 1.415, .080)], [.011, .013, .006]), "neck", k=.006)
sc = m.part("scarf", "#dda02a", 1300, 76, kind="knit", soft=.03)
sc.add(tor(1.402, .083, .031, .98).bump(lambda p: np.cos(ang(p) * 3 + p[..., 1] * 60), .004), "chest").add(ball((.040, 1.385, .100), (.036, .034, .028)), "chest", k=.015)
flat = lambda pts, w, t: (lambda T: Shape(lambda p: T.f(p * V(1, 1, w / t) - V(0, 0, 0)) * (t / w), T.lo * V(1, 1, t / w), T.hi * V(1, 1, t / w)))(tube([(x, y, z * w / t) for x, y, z in pts], [w]))
sc.add(flat([(.044, 1.380, .122), (.052, 1.300, .150), (.056, 1.200, .168), (.052, 1.085, .176)], .034, .0125), Slide(("scarf2", 1.16), ("scarf", 1.28)), k=.01)
sc.add(flat([(.028, 1.380, .110), (.010, 1.300, .142), (.004, 1.215, .153)], .030, .0115), Slide(("scarf2", 1.12), ("scarf", 1.26)), k=.01)
for i in range(4): sc.add(limb((.026 + i * .0175, 1.065, .176), (.024 + i * .0185, 1.022, .178), .0072, .0060), "scarf2", k=.006)
for i in range(3): sc.add(limb((-.016 + i * .0185, 1.195, .153), (-.018 + i * .0195, 1.158, .154), .0068, .0056), "scarf2", k=.006)

# --- Overcoat --------------------------------------------------------------------------------------------------
class Skirts(Slide):
    """Below the waist the coat has three flaps: one in front of each leg and a tail behind."""
    def __init__(s): super().__init__(("hips", 0))
    def weights(s, v):
        y = v[:, 1]; c = np.interp(y, [1.04, 1.20], [0, 1]); h = np.interp(y, [.92, 1.04], [0, 1]) * (1 - c); lo = 1 - np.interp(y, [.90, 1.0], [0, 1])
        f = np.clip((v[:, 2] - .0) / .06 + .5, 0, 1); l = np.clip(v[:, 0] / .04 + .5, 0, 1); hip = np.interp(y, [.90, .98], [0, 1]) * (1 - np.interp(y, [.96, 1.06], [0, 1]))
        return dict(chest=c, spine=h, hips=hip, tail=lo * (1 - f), flapL=lo * f * l, flapR=lo * f * (1 - l))
down = Skirts()
cp = [(.99, .149), (1.08, .144), (1.20, .165), (1.285, .166), (1.35, .140), (1.40, .099), (1.425, .078)]
sp = [(.545, .222), (.60, .217), (.72, .197), (.86, .171), (.95, .154), (1.012, .1465)]
coat = m.part("coat", "#566142", 2100, 112, kind="cloth", trans=.1, soft=.02)
coat.add(lathe(cp, squash=SQ), down).both(ball((.132, 1.332, 0), (.070, .058, .064)), "armL", k=.04)
coat.cut(lathe([(.95, .128), (1.06, .124), (1.20, .143), (1.30, .136), (1.38, .086), (1.46, .06)], squash=SQ), .006)
skirts = m.part("coatSkirts", "#566142", 1900, 116, kind="cloth", trans=.1, soft=.02)
skirts.add(lathe(sp, squash=SQ).bump(lambda p: np.cos(ang(p) * 6 + .5) * np.clip((.95 - p[..., 1]) / .4, 0, 1), .007), down)
skirts.cut(lathe([(.45, .200), (.60, .195), (.72, .175), (.86, .149), (.96, .130), (1.06, .122)], squash=SQ), .004)
gap = Shape(lambda p: np.maximum(np.abs(p[..., 0]) - np.interp(p[..., 1], [.5, .75, .95, 1.10, 1.30, 1.40, 1.46], [.100, .066, .046, .044, .064, .070, .085]).astype(np.float32), -p[..., 2]), (-.1, .4, 0), (.1, 1.5, .4))
coat.cut(gap, .008); skirts.cut(gap, .008).cut(Shape(lambda p: np.maximum(np.abs(p[..., 0]) - .010 - .06 * np.clip(.82 - p[..., 1], 0, 1), np.maximum(p[..., 2], p[..., 1] - .82)), (-.1, .4, -.4), (.1, .9, 0)), .006)
coat.both(limb((.118, 1.338, 0), (.336, 1.154, .005), .061, .050), "armL", k=.035).both(limb((.336, 1.154, .005), (.485, 1.020, .012), .050, .055), "foreL", k=.015)
coat.cut(limb((.488, 1.017, .012), (.54, .970, .016), .042, .046).join(limb((-.488, 1.017, .012), (-.54, .970, .016), .042, .046)), .006)
lap = m.part("lapels", "#434d31", 1500, 128, kind="cloth", soft=.02)
for s in (1, -1):
    L = lambda pts, r: tube([(s * x, y, z) for x, y, z in pts], r)
    lap.add(L([(.072, 1.408, .070), (.090, 1.352, .112), (.099, 1.285, .137), (.082, 1.205, .145), (.056, 1.125, .137)], [.016, .021, .023, .017, .006]), "chest", k=.006)
    lap.add(L([(.030, 1.432, -.066), (.074, 1.430, -.022), (.084, 1.415, .040), (.080, 1.395, .085)], [.017, .018, .019, .017]), "chest", k=.008)
    lap.add(box((s * .140, .925, .100), (.044, .017, .010), .008).turned(rot(ry=s * 48, rx=-6), (s * .140, .925, .100)), "hips", k=0)
lap.both(limb((.478, 1.026, .012), (.500, 1.006, .013), .0585, .0585).cut(limb((.488, 1.017, .012), (.54, .970, .016), .046, .048), .004), "foreL", k=0)
lap.add(tor(1.010, .1535, .0100, SQ, .42).within(plane((0, 0, 1), -.085), .01), "spine", k=0)
but = m.part("buttons", "#7b4a26", 520, 140, gloss=.65, soft=.02)
for s in (1, -1):
    for y, r in ((1.060, .148), (.965, .153)): a = np.radians(s * 33); but.add(ball((np.sin(a) * r, y, np.cos(a) * r * SQ + .003), (.0145, .0145, .009)), up, k=0)
    but.add(ball((s * .052, 1.010, -.134), (.013, .013, .008)), "spine", k=0)

# --- Trousers and shoes ------------------------------------------------------------------------------------------
tr = m.part("trousers", "#74604f", 1000, 92, kind="coat", soft=.025)
tr.both(limb((.058, .90, 0), (.066, .460, .004), .057, .044), "legL", k=0).both(limb((.066, .460, .004), (.068, .130, -.008), .044, .046), "shinL", k=.015).add(ball((0, .915, 0), (.108, .060, .092)), "hips", k=.03)
tr.both(limb((.068, .150, -.008), (.068, .122, -.009), .050, .051), "shinL", k=.002)
sh = m.part("shoes", "#7c4122", 1200, 76, gloss=.75, soft=.015)
sh.both(tube([(.068, .048, -.050), (.070, .053, .020), (.078, .048, .110), (.088, .040, .205)], [.044, .050, .050, .036]), "footL").both(limb((.068, .095, -.012), (.068, .06, -.010), .040, .044), "footL", k=.02).cut(plane((0, 1, 0), .010), .010)
sh.both(box((.068, .012, -.052), (.042, .012, .036), .008), "footL", k=.002, color="#3d2619")
spat = m.part("spats", "#ded5c4", 520, 66, kind="plain", soft=.02)
spat.both(limb((.068, .105, -.012), (.069, .066, .012), .0475, .0555), "footL").cut(plane((0, 1, 0), .038), .006)

# --- Hands ----------------------------------------------------------------------------------------------------------
hands = m.part("hands", "#ffffff", 1100, 116, kind="skin", trans=.4, soft=.01)
h = lambda x, y, z: (x - .306 + .553, y - .403 + .956, z)
hands.both(ball(h(.306, .403, .019), (.032, .050, .035)).turned(rot(rz=42), h(.306, .403, .019)), "handL").both(limb((.505, 1.002, .014), h(.300, .412, .018), .024, .027), "handL", k=.01)
hands.both(tube([h(.300, .420, .040), h(.312, .398, .066), h(.330, .374, .072)], [.0135, .0125, .010]), "handL", k=.012)
for i in range(3): hands.both(tube([h(.320, .388, .040 - i * .021), h(.348, .358, .044 - i * .022), h(.362, .326, .046 - i * .022)], [.0140, .0128, .0105]), "handL", k=.010)

# --- Things to hold (optional groups) ---------------------------------------------------------------------------------
C = V(.529, .980, .015)
cs = m.part("case", "#8c4f2b", 900, 70, gloss=.45, group="case", soft=.01)
cs.add(box(C + V(0, -.190, 0), (.042, .118, .168), .020), "case").add(box(C + V(0, -.150, 0), (.0455, .084, .172), .018), "case", k=.002, color="#7a4324")
cs.add(tube([C + V(0, -.074, -.052), C + V(0, -.030, -.044), C + V(0, -.022, 0), C + V(0, -.030, .044), C + V(0, -.074, .052)], [.0085, .0095]), "case", k=.004, color="#4b2a18")
cm = m.part("caseMetal", "#cf9a3c", 420, 90, kind="metal", gloss=.9, group="case")
for z in (.095, -.095): cm.add(box(C + V(.045, -.205, z), (.006, .024, .014), .004), "case", k=0)
for z in (.150, -.150):
    for y in (-.290, -.090): cm.add(ball(C + V(0, y, z), (.046, .026, .026)), "case", k=0)
nb = m.part("notebook", "#8f3b2c", 420, 64, gloss=.2, group="notes")
N = V(.20, 1.20, .30)
nb.add(box(N, (.070, .098, .006), .004), "book").add(box(N + V(0, 0, -.008), (.064, .091, .006), .003), "book", k=0, color="#efe6d2")
for i in range(6): nb.add(ring(N + V(-.050 + i * .020, .100, -.003), .0095, .0024, axis="x"), "book", k=0, color="#b9b9c0")
pc = m.part("pencil", "#e0a82e", 220, 56, gloss=.4, group="notes")
P = V(-.20, 1.20, .30)
pc.add(limb(P + V(0, .0, -.050), P + V(0, 0, .082), .0068), "pencil").add(limb(P + V(0, 0, .084), P + V(0, 0, .106), .0062, .0012), "pencil", k=0, color="#e9d2a8").add(limb(P + V(0, 0, -.052), P + V(0, 0, -.064), .0074), "pencil", k=0, color="#d9607a")
hk = m.part("hanky", "#e4ecee", 420, 50, kind="cloth", trans=.3, group="hanky", soft=.02)
hk.add(ball((-.575, .925, .030), (.052, .060, .046)).bump(lambda p: np.cos(p @ V(120, 60, 0)) * np.cos(p @ V(0, 70, 130)), .008), "hanky").add(limb((-.590, .900, .035), (-.625, .800, .040), .040, .052).bump(lambda p: np.cos(p @ V(90, 0, 150)), .010), "hanky", k=.02)
# Characters here have big heads: scale everything above the collar, then tuck it down a little.
HC, HS, HD = V(0, 1.52, 0), 1.14, V(0, -.055, 0)
grow = lambda t: Shape(lambda p: t.f((p - HD - HC) / HS + HC) * HS, (t.lo - HC) * HS + HC + HD, (t.hi - HC) * HS + HC + HD)
for q in m.parts:
    if q.name in ("head", "nose", "ears", "hair", "stache", "hat", "hatband"):
        q.ops = [(o[0], grow(o[1]), *o[2:]) for o in q.ops]; q.paints = [(grow(o[0]), *o[1:]) for o in q.paints]
m.joints = [(n, p, [float(x) for x in ((np.array(c) - HC) * HS + HC + HD)] if n in ("hat", "nose", "stache", "stacheL", "stacheR") else c) for n, p, c in m.joints]
m.meta["head"] = [1.52, HS, float(HD[1])]
if __name__ == "__main__": m.build("public/models/graa.mdl")
