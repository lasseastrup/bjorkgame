"""Sol: a golden lion cub with a mane of small soft flames, and far too much energy for four legs."""
from sculpt import *
m = Model("sol")
K = 1.10; HC = np.array((0, .588, .238)); H = lambda x, y, z: tuple(np.array((x, y - .625, z - .235)) * K + HC); R = lambda *r: tuple(np.array(r) * K)
m.joint("body", None, (0, .275, -.05)).joint("rump", "body", (0, .275, -.11)).joint("chest", "body", (0, .285, .055)).joint("neck", "chest", (0, .350, .125)).joint("head", "neck", (0, .440, .175))
m.pair("legFL", "chest", (.094, .238, .115)).pair("shinFL", "legFL", (.103, .138, .098)).pair("pawFL", "shinFL", (.103, .050, .120))
m.pair("legBL", "rump", (.098, .242, -.165)).pair("shinBL", "legBL", (.114, .138, -.130)).pair("pawBL", "shinBL", (.110, .050, -.185))
T = np.array([(0, .330, -.285), (0, .372, -.385), (0, .455, -.462), (0, .568, -.495), (0, .682, -.472)])
for i, q in enumerate(T): m.joint(f"tail{i + 1}", "rump" if i == 0 else f"tail{i}", q)
m.pair("earL", "head", H(.140, .755, .185))

def near(sh, r=.04):
    """Only evaluate a small shape close to it, so many rays stay cheap."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
class Mix(Slide):
    """Fixed shares of several joints."""
    def __init__(s, **w): s.w = w
    def weights(s, v): return {k: np.full(len(v), x) for k, x in s.w.items()}
class Along(Slide):
    """Weights that glide along a chain of joints: names[i] sits at points[i]."""
    def __init__(s, names, points): s.n, s.p = names, np.array(points, np.float32)
    def weights(s, v):
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i in range(len(s.p) - 1):
            a, d = s.p[i], s.p[i + 1] - s.p[i]; t = np.clip((v - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(v - a - t[:, None] * d, axis=1); at = np.where(r < best, i + t, at); best = np.minimum(best, r)
        return {n: np.clip(1 - np.abs(at - i), 0, 1) for i, n in enumerate(s.n)}
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)

# --- Body: a loaf on four chunky legs ---
coat = m.part("coat", "#e2952a", 3700, 118, fur=.028, trans=.3, soft=.035)
coat.add(ball((0, .292, .070), (.150, .140, .150)), "chest").add(ball((0, .288, -.155), (.160, .146, .156)), "rump", k=.09).add(ball((0, .268, -.040), (.150, .124, .16)), "body", k=.06)
coat.add(limb((0, .340, .095), (0, .470, .175), .130, .120), "neck", k=.07)
coat.both(limb((.086, .260, .108), (.103, .142, .100), .086, .064), "legFL", k=.045).both(limb((.103, .142, .100), (.104, .060, .118), .064, .060), "shinFL", k=.02)
coat.both(limb((.082, .265, -.160), (.114, .148, -.135), .106, .074), "legBL", k=.05).both(limb((.114, .148, -.135), (.111, .060, -.185), .070, .058), "shinBL", k=.02)
coat.both(ball((.105, .046, .146), (.072, .049, .086)), "pawFL", k=.02).both(ball((.112, .046, -.160), (.072, .049, .088)), "pawBL", k=.02)
for dx in (-.038, 0, .038): coat.both(ball((.105 + dx, .038, .214 - abs(dx) * .45), (.0265, .034, .032)), "pawFL", k=.010).both(ball((.112 + dx, .038, -.090 - abs(dx) * .45), (.0265, .034, .032)), "pawBL", k=.010)
coat.add(near(tube([(0, .300, -.225), *T, (0, .705, -.462)], [.040, .036, .029, .025, .022, .021, .022])), Along(["rump", "tail1", "tail2", "tail3", "tail4", "tail5"], [(0, .28, -.18), *T]), k=.03)
coat.cut(plane((0, 1, 0), .002), .008)
coat.paint(ball((0, .425, -.13), (.080, .080, .28)), "#c87219", .11)
coat.paint(everywhere(lambda p: .33 + .42 * p[..., 2] - p[..., 1] + 9 * (p[..., 2] > -.24)), "#c87219", .10)
coat.paint(ball((0, .235, .175), (.118, .140, .110)), "#f4dfae", .06, fur=.040)
coat.paint(ball((0, .155, -.05), (.110, .055, .22)), "#f2d9a0", .05)
for z in (.170, -.135):
    for s in (1, -1): coat.paint(ball((s * .108, .030, z), (.088, .052, .110)), "#f4dfae", .035, fur=.013)

# --- Head: almost all of him ---
head = m.part("head", "#e59c2e", 3000, 104, fur=.026, trans=.35, soft=.03)
head.add(ball(H(0, .625, .235), R(.206, .182, .182)), "head").both(ball(H(.108, .570, .290), R(.096, .082, .092)), "head", k=.06).add(ball(H(0, .745, .235), R(.12, .06, .11)), "head", k=.05)
head.both(limb(H(.035, .730, .372), H(.128, .724, .318), .028, .033), "head", k=.04)
head.both(ball(H(.152, .800, .200), R(.068, .070, .036)).cut(ball(H(.150, .802, .240), R(.046, .048, .034)), .010), "earL", k=.02)
head.paint(ball(H(0, .640, .420), R(.050, .120, .080)), "#f0c574", .05, fur=.012)
head.paint(ball(H(0, .560, .400), R(.150, .070, .085)), "#f5e2b8", .05, fur=.014)
for s in (1, -1):
    head.paint(ball(H(s * .150, .802, .250), R(.040, .044, .040)), "#c96a4a", .02, fur=.004); head.paint(ball(H(s * .090, .648, .375), .104), "#efbb5c", .035, fur=.005); head.paint(ball(H(s * .164, .578, .325), .055), "#ec8a4c", .06)
head.paint(ball(H(0, .800, .250), R(.040, .070, .09)), "#c87219", .05)

face = m.part("muzzle", "#f6e4bd", 1400, 62, kind="face", trans=.4, soft=.02)
face.both(ball(H(.040, .570, .398), R(.056, .044, .052)), "head", k=.018).add(ball(H(0, .538, .372), R(.062, .034, .054)), "head", k=.016).add(ball(H(0, .600, .385), R(.036, .040, .055)), "head", k=.03)
face.paint(ball(H(0, .642, .43), R(.040, .040, .05)), "#f0c878", .03)
nose = m.part("nose", "#8a3b2a", 300, 30, kind="plain", gloss=.55, trans=.3)
nose.add(ball(H(0, .604, .446), R(.0290, .0175, .0150)), "head").add(ball(H(0, .592, .446), R(.0145, .0150, .0125)), "head", k=.012)
fang = m.part("fang", "#f3ead2", 90, 22, gloss=.5, trans=.3)
fang.add(limb(H(.0345, .5505, .4365), H(.0360, .5225, .4370), .0102, .0032), "head")

# --- The mane: rings of small flames. Dark at the root, light at the tip (the tips glow) ---
C = np.array(H(0, .612, .150)); N = 13
mane = m.part("mane", "#e8701a", 5000, 150, kind="stripes", fur=.013, trans=.75, soft=.016)
mane.add(ring(tuple(C), .160, .050, axis="z", squash=1.25), "head").add(ball(tuple(C + (0, .005, -.02)), (.165, .160, .085)), "head", k=.03)
rnd = np.random.default_rng(5)
def flame(a, L, z, w, root=.145, back=-.24, curl=.078):
    r, t = np.array((np.sin(a), np.cos(a), 0)), np.array((np.cos(a), -np.sin(a), 0)); low = .5 - .5 * np.cos(a); b = C + r * root + (0, 0, z + .035 * low); d = r + (0, 0, back + .16 * low)
    return near(tube([b, b + d * L * .42 - t * .010, b + d * L * .78 + t * .012, b + d * L * 1.02 + t * curl], [w * .92, w, w * .62, w * .13]))
for i in range(N):
    a = i / N * 2 * np.pi; m.joint(f"ray{i}", "head", tuple(C + np.array((np.sin(a), np.cos(a), 0)) * .160))
for i in range(N):
    a = i / N * 2 * np.pi; low = .5 - .5 * np.cos(a); L = (.215 - .060 * low) * (1 + .10 * rnd.uniform(-1, 1))
    mane.add(flame(a, L, .022, .054 - .006 * low), f"ray{i}", k=.014, color="#f0811a")
for i in range(N):
    a = (i + .5) / N * 2 * np.pi; low = .5 - .5 * np.cos(a); L = (.262 - .085 * low) * (1 + .10 * rnd.uniform(-1, 1)); half = Mix(**{f"ray{i}": .5, f"ray{(i + 1) % N}": .5})
    mane.add(flame(a, L, -.050, .060 - .006 * low), half, k=.014, color="#e06414")
for i in range(8):
    a = (i + .25) / 8 * 2 * np.pi; j = f"ray{round(a / 2 / np.pi * N) % N}"
    mane.add(flame(a, .150, -.095, .056, root=.045, back=-.62, curl=.04), Mix(**{j: .55, "head": .45}), k=.016, color="#d95c14")
rad = lambda p: np.hypot(p[..., 0], (p[..., 1] - C[1]) * np.where(p[..., 1] < C[1], 1.22, 1.0)) - .35 * np.clip(C[2] - .10 - p[..., 2], 0, .2)
mane.paint(everywhere(lambda p: .292 - rad(p)), "#ffa41f", .08); mane.paint(everywhere(lambda p: .378 - rad(p)), "#ffd45a", .075)
mane.paint(everywhere(lambda p: rad(p) - .200), "#c9500f", .09)

tuft = m.part("tuft", "#ee7d1c", 1000, 74, kind="stripes", fur=.011, trans=.75, soft=.02)
c = np.array((0, .735, -.452)); tuft.add(ball(tuple(c), .050), "tail5", color="#d9661a")
for i in range(7):
    a = i / 7 * 2 * np.pi; d = np.array((np.sin(a), np.cos(a), 0)); t = np.array((np.cos(a), -np.sin(a), 0)); L = .135 if np.cos(a) > -.5 else .090
    tuft.add(near(tube([c + d * .02, c + d * L * .55 - t * .005, c + d * L + t * .030], [.034, .031, .005])), "tail5", k=.012, color="#ffab28")
tuft.paint(everywhere(lambda p: .095 - np.linalg.norm(p - c, axis=-1)), "#ffd95c", .06)

for s in (1, -1): m.eye("head", H(s * .088, .652, .336), .084, iris="#b85a0c", iris2="#ffc93e", ring="#4c1f08", lid="#e3a038", size=.90, pupil=.56, aim=[s * 8, 0])
m.build("public/models/sol.mdl")
