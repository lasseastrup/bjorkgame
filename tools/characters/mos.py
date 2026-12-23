"""Mos: half sleepy animal, half forest mound. A whole little garden grows on his head and back."""
from sculpt import *
m = Model("mos")
m.joint("body", None, (0, .10, 0)).joint("skirt", "body", (0, .14, 0)).joint("spine", "body", (0, .34, 0)).joint("chest", "spine", (0, .50, 0)).joint("head", "chest", (0, .635, 0))
m.pair("armL", "chest", (.182, .595, .02)).pair("foreL", "armL", (.352, .405, .045)).pair("handL", "foreL", (.420, .180, .095))
m.pair("legL", "body", (.140, .15, .06)).joint("face", "head", (0, .71, .06)).pair("eyeL", "face", (.090, .772, .10)).joint("tooth", "face", (-.058, .642, .22)).joint("nose", "face", (0, .70, .19))
m.pair("earL", "head", (.185, .860, -.01))
m.joint("mushA", "head", (-.075, .925, -.02)).joint("mushB", "head", (.030, .945, .050)).joint("mushC", "chest", (-.125, .58, -.19)).joint("mushD", "spine", (.17, .42, -.265))
m.joint("fern1", "head", (.075, .925, -.06)).joint("fern2", "fern1", (.170, 1.085, -.115)).joint("bloomA", "head", (.150, .900, .055)).joint("bloomB", "chest", (.06, .64, -.20)).joint("bloomC", "spine", (-.03, .43, -.30))
m.joint("snail", "chest", (.150, .655, -.12))

def near(sh, r=.03):
    """Only evaluate a small shape close to it, so many leaves and petals stay cheap."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)

# --- The mound itself: soft cushions of moss, lighter in front, darker and earthier below ---
cushions = lambda p: noise(p, 8.5) * .62 + noise(p, 17, 2) * .38
moss = m.part("moss", "#4f8a38", 5600, 124, kind="moss", trans=.22, fur=.042, soft=.04)
moss.add(ball((0, .285, -.005), (.352, .235, .320)), "body").add(ball((0, .330, .085), (.270, .200, .250)), "spine", k=.10)
moss.add(ball((0, .545, -.01), (.226, .215, .216)), "chest", k=.15).add(ball((0, .775, -.005), (.232, .196, .212)), "head", k=.09)
moss.add(ball((.0, .925, -.02), (.140, .072, .128)), "head", k=.09).both(ball((.126, .668, .110), (.100, .078, .094)), "head", k=.06)
moss.both(limb((.040, .868, .172), (.160, .852, .120), .030, .036), "head", k=.045)
moss.both(ball((.248, .842, -.015), (.088, .046, .056)).turned(rot(rz=-24), (.248, .842, -.015)), "earL", k=.05, color="#3f7434", fur=.050)
for i in range(9):   # a ragged hem that opens in front for the feet
    a = (i + .5) / 9 * 1.36 * np.pi + .32 * np.pi; r = .262 + .016 * np.sin(i * 2.3); moss.add(ball((np.sin(a) * r, .100 + .016 * np.cos(i * 1.7), np.cos(a) * r * .88), (.092, .082 + .014 * np.sin(i * 1.3), .092)), "skirt", k=.10, fur=.056)
moss.both(limb((.178, .600, .02), (.352, .405, .045), .064, .044), "armL", k=.05, color="#3b7533").both(limb((.352, .405, .045), (.420, .190, .093), .044, .060), "foreL", k=.015, color="#2f6630", fur=.060)
moss.both(limb((.135, .20, .04), (.150, .085, .105), .105, .088), "legL", k=.035, color="#3f7434", fur=.036)
moss.cut(ball((0, -.22, .0), (.9, .235, .9)), .02)
moss.field = lambda p: Part.field(moss, p) - cushions(p) * .015
arms = lambda p: np.clip(np.abs(p[..., 0]) - .27, 0, .2) * 3
moss.paint(everywhere(lambda p: .26 - p[..., 1] - .04 * noise(p, 9, 5)), "#3b6c30", .30)
moss.paint(everywhere(lambda p: .10 - noise(p, 6.5, 3) * .20 + np.clip(p[..., 2] - .1, 0, 1) + arms(p)), "#6fa040", .12)
moss.paint(everywhere(lambda p: .13 - noise(p, 7.5, 8) * .20 + np.clip(p[..., 2] - .1, 0, 1)), "#2f6238", .12)
moss.paint(ball((0, .375, .285), (.205, .190, .160)), "#a3bf62", .08, fur=.026)
moss.paint(everywhere(lambda p: p[..., 1] - .060), "#54502e", .06)
moss.paint(ball((0, .745, .235), (.186, .145, .125)), "#7fae4a", .05, fur=.012)
for sx in (1, -1): moss.paint(ball((sx * .178, .672, .150), .050), "#a98a58", .07)
for x, r in ((.090, .104), (-.088, .083)): moss.paint(ball((x, .772, .185), r), "#4f8236", .03, fur=.004)

muzzle = m.part("muzzle", "#a9c566", 1000, 56, kind="face", trans=.3, soft=.03)
muzzle.add(ball((0, .642, .148), (.166, .080, .114)), "face").both(ball((.098, .652, .146), (.074, .062, .086)), "face", k=.05)
muzzle.paint(everywhere(lambda p: .608 - p[..., 1]), "#86ab4a", .05)
bits = m.part("nose", "#3f5f2c", 260, 26, kind="plain", gloss=.38, trans=.3)
bits.add(ball((0, .708, .250), (.036, .026, .024)), "nose")
tooth = m.part("tooth", "#e6d6ae", 180, 34, kind="plain", gloss=.5, trans=.2)
tooth.add(box((-.062, .624, .260), (.0205, .030, .0115), .0113).turned(rot(rx=-12, ry=-16, rz=5), (-.062, .64, .26)), "tooth")

# --- Hands like soft roots, toes of round beach stones ---
hands = m.part("hands", "#8f7743", 1300, 66, kind="plain", trans=.25, soft=.012)
hands.both(ball((.432, .128, .112), (.062, .070, .058)), "handL")
for i, (x, z) in enumerate(((.474, .128), (.438, .154), (.397, .148))): hands.both(limb((x - .004, .100, z - .012), (x + (.435 - x) * -.12, .034 + .010 * (i != 1), z + .016), .0285, .0245), "handL", k=.014)
hands.both(limb((.396, .142, .102), (.364, .094, .092), .0245, .0215), "handL", k=.016)
hands.paint(everywhere(lambda p: .075 - p[..., 1]), "#66522c", .05)
stone = m.part("toes", "#9a9a92", 1100, 84, kind="stone", gloss=.12)
for x, y, z, r, c in ((.082, .046, .196, (.050, .046, .062), "#74797c"), (.156, .052, .214, (.054, .052, .066), "#8f8c82"), (.230, .044, .176, (.048, .043, .058), "#6b7278")): stone.both(ball((x, y, z), r).turned(rot(ry=x * 180), (x, y, z)), "legL", k=0, color=c)
stone.cut(plane((0, 1, 0), .003), .006)

# --- The garden ---
caps = m.part("caps", "#d93a2c", 1700, 132, kind="plain", gloss=.36, trans=.25)
stems = m.part("stems", "#ead9b4", 620, 110, kind="plain", trans=.45)
def mushroom(j, base, top, R, H, col, dots=0, under="#f0dfbf", stem=.021, seed=1):
    base, top = np.array(base, float), np.array(top, float); d = (top - base) / np.linalg.norm(top - base)
    ang = rot(rx=np.degrees(np.arctan2(d[2], d[1])), rz=-np.degrees(np.arctan2(d[0], np.hypot(d[1], d[2])))); t = tuple(top)
    cap = ball(t, (R, H, R)).cut(plane((0, 1, 0), t[1] - H * .10), R * .16).cut(ball((t[0], t[1] - H * .62, t[2]), (R * .78, H * .74, R * .78)), R * .10)
    caps.add(near(cap.turned(ang, t)), j, k=0, color=col)
    caps.paint(ball((t[0], t[1] - H * .72, t[2]), (R * 1.02, H * .74, R * 1.02)).turned(ang, t), under, R * .06)
    rnd = np.random.default_rng(seed)
    for i in range(dots):
        a = i * 2.4 + seed; e = .25 + .95 * ((i + .4) / dots); v = np.array([np.sin(a) * np.sin(e) * R, np.cos(e) * H, np.cos(a) * np.sin(e) * R]); q = ang @ v + top; r = R * (.115 + .07 * rnd.random())
        caps.add(near(ball(q, r)), j, k=.004, color="#f6ead0")
    stems.add(near(limb(base, tuple(top - d * H * .05), stem, stem * .72).join(ball(tuple(base + d * .008), stem * 1.32), .02)), j, k=0)
mushroom("mushA", (-.075, .925, -.02), (-.112, 1.098, -.030), .122, .086, "#d2382a", dots=12, stem=.033)
mushroom("mushB", (.030, .945, .050), (.048, 1.056, .072), .066, .050, "#dd4c2c", dots=7, stem=.021, seed=4)
mushroom("mushC", (-.125, .580, -.190), (-.158, .672, -.262), .074, .046, "#9c5a2a", stem=.022, under="#e6c998")
mushroom("mushC", (-.050, .560, -.205), (-.056, .618, -.276), .046, .032, "#b06c34", stem=.016, under="#e6c998")
mushroom("mushD", (.170, .420, -.265), (.202, .508, -.334), .070, .050, "#d2382a", dots=7, stem=.021, seed=7)
mushroom("mushD", (.100, .395, -.285), (.104, .442, -.348), .042, .031, "#dd4c2c", dots=4, stem=.015, seed=9)

fern = m.part("fern", "#4f9a2c", 2300, 150, kind="plain", trans=.8, soft=.02)
from scipy.interpolate import CubicSpline
def frond(P, joint, n, size, r=.0115):
    P = np.array(P, float); S = CubicSpline(np.linspace(0, 1, len(P)), P); fern.add(near(tube(P, [r, r * .85, r * .6, r * .35])), joint, k=0, color="#6c8f2e")
    for i in range(n):
        t = .20 + .78 * i / (n - 1); c, dv = S(t), S(t, 1); dv /= np.linalg.norm(dv); side = np.cross(dv, (0, 1, 0)); side /= np.linalg.norm(side); up = np.cross(side, dv); L = size * (np.sin(np.pi * min(1, (1 - i / (n - .3)) * .80 + .12)) * .95 + .05)
        for s in (1, -1):
            d = side * s * .92 + dv * .42 - up * .22; d /= np.linalg.norm(d); w = np.cross(d, up); w /= np.linalg.norm(w); q = c + d * L * .52; R = np.stack([d, np.cross(w, d), w], 1).astype(np.float32)
            fern.add(near(ball(q, (L * .58, .0068, L * .20 + .004)).turned(R, q)), joint, k=.003, color=("#3f8a2c", "#5fa834", "#8cc63f")[min(2, i * 3 // n)])
frond([(.075, .915, -.06), (.105, 1.010, -.08), (.170, 1.095, -.115), (.262, 1.125, -.155), (.350, 1.085, -.185), (.395, 1.015, -.195)], Slide(("fern1", .12), ("fern2", .24), axis=0), 9, .098)
frond([(.060, .915, -.09), (.055, .990, -.135), (.040, 1.050, -.205), (.030, 1.045, -.285), (.028, .985, -.335)], "fern1", 7, .070, .0095)

bloom = m.part("blooms", "#f4efe2", 1500, 176, kind="plain", trans=.7)
def daisy(j, c, n, r, petal="#f3ecdd", heart="#f2b820", stalk=.0):
    n = np.array(n, float); n /= np.linalg.norm(n); c = np.array(c, float); u = np.cross(n, (0, 1, .2)); u /= np.linalg.norm(u); w = np.cross(n, u)
    for i in range(6):
        a = i / 6 * 2 * np.pi; d = u * np.cos(a) + w * np.sin(a); R = np.stack([d, n, np.cross(d, n)], 1).astype(np.float32); q = c + d * r * .56 + n * r * .08
        bloom.add(near(ball(q, (r * .50, r * .17, r * .36)).turned(R, q)), j, k=.002, color=petal)
    bloom.add(near(ball(c + n * r * .16, r * .33)), j, k=.002, color=heart)
daisy("bloomA", (.196, .930, .085), (.70, .55, .45), .054); daisy("bloomA", (.232, .905, .020), (.85, .45, .05), .040, petal="#ee9ab4")
daisy("bloomB", (.050, .742, -.236), (.12, .30, -.95), .052); daisy("bloomB", (.105, .648, -.250), (.35, .1, -.93), .040, petal="#ee9ab4")
daisy("bloomC", (-.045, .480, -.345), (-.05, .28, -.95), .050, petal="#ee9ab4"); daisy("bloomC", (-.128, .400, -.335), (-.35, .15, -.93), .042)

# A snail that has lived here for years.
snail = m.part("snail", "#c98a45", 760, 72, kind="plain", gloss=.35, trans=.35)
sc = np.array((.176, .742, -.128)); spin = everywhere(lambda p: (np.abs(((np.hypot(p[..., 1] - sc[1], p[..., 2] - sc[2]) * 52 + np.arctan2(p[..., 1] - sc[1], p[..., 2] - sc[2]) / (2 * np.pi)) % 1) - .5) - .20) * .02)
snail.add(ball(sc, (.026, .038, .038)).bump(lambda p: -np.clip(-spin(p) * 60, 0, 1), .0045), "snail").add(limb((.174, .705, -.168), (.186, .706, -.086), .0085, .0140), "snail", k=.006, color="#cdb98a").add(limb((.186, .706, -.086), (.191, .732, -.066), .0130, .0125), "snail", k=.01, color="#cdb98a")
snail.add(limb((.187, .738, -.066), (.182, .764, -.057), .0036, .0048), "snail", k=.004, color="#cdb98a").add(limb((.196, .737, -.064), (.204, .761, -.054), .0036, .0048), "snail", k=.004, color="#cdb98a")
snail.paint(spin, "#8f5527", .006)

m.eye("eyeL", (.090, .774, .148), .088, iris="#7a4a1c", iris2="#d99a3a", ring="#2f1c0a", lid="#6f9c44", size=.80, pupil=.56, aim=[7, 0])
m.eye("eyeR", (-.088, .772, .154), .068, iris="#7a4a1c", iris2="#d99a3a", ring="#2f1c0a", lid="#6f9c44", size=.82, pupil=.56, aim=[-7, 0])
m.build("public/models/mos.mdl")
