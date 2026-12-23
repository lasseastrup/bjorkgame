"""Boble: a dreamy axolotl made of mint jelly. The soap bubble around him is drawn by the game."""
from sculpt import *
m = Model("boble")
m.joint("body", None, (0, .56, -.01)).joint("hips", "body", (0, .500, -.030)).joint("chest", "body", (0, .620, .005)).joint("head", "chest", (0, .700, .030))
m.pair("armL", "chest", (.078, .640, .030)).pair("foreL", "armL", (.140, .592, .060)).pair("handL", "foreL", (.182, .556, .098))
m.pair("legL", "hips", (.066, .470, -.015)).pair("shinL", "legL", (.112, .418, .018)).pair("footL", "shinL", (.128, .374, .046))
T = np.array([(0, .440, -.060), (0, .372, -.095), (0, .300, -.122), (0, .226, -.136), (0, .150, -.134)])
for i, q in enumerate(T): m.joint(f"tail{i + 1}", "hips" if i == 0 else f"tail{i}", q)
G = [((.150, .905, -.010), (.62, .78, -.12), .165), ((.182, .835, -.020), (.97, .22, -.16), .180), ((.166, .760, -.015), (.88, -.42, -.20), .150)]
for i, (a, d, L) in enumerate(G):
    d = np.array(d) / np.linalg.norm(d); m.pair(f"gill{i}L", "head", a); m.pair(f"tip{i}L", f"gill{i}L", np.array(a) + d * L * .48)

def near(sh, r=.03):
    """Only evaluate a small shape close to it, so many little things stay cheap."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
class Along(Slide):
    """Weights that glide along a chain of joints: names[i] sits at points[i]."""
    def __init__(s, names, points): s.n, s.p = names, np.array(points, np.float32)
    def weights(s, v):
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i in range(len(s.p) - 1):
            a, d = s.p[i], s.p[i + 1] - s.p[i]; t = np.clip((v - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(v - a - t[:, None] * d, axis=1); at = np.where(r < best, i + t, at); best = np.minimum(best, r)
        return {n: np.clip(1 - np.abs(at - i), 0, 1) for i, n in enumerate(s.n)}
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)
spine = Along(["head", "chest", "body", "hips", *[f"tail{i}" for i in range(1, 6)]], [(0, .74, .03), (0, .64, .01), (0, .56, -.01), (0, .49, -.035), *T])

# --- Body: one soft drop from the wide head to the tip of the tail ---
jelly = m.part("jelly", "#3cc4b0", 5200, 116, kind="jelly", gloss=.62, trans=.6, soft=.03)
jelly.add(ball((0, .822, .055), (.196, .134, .158)), "head").both(ball((.100, .786, .105), (.094, .080, .098)), "head", k=.06).add(ball((0, .870, .03), (.150, .100, .125)), "head", k=.06)
jelly.add(limb((0, .720, .030), (0, .620, .005), .082, .090), spine, k=.06).add(ball((0, .565, .012), (.098, .100, .094)), spine, k=.05).add(ball((0, .492, -.022), (.088, .080, .084)), spine, k=.05)
jelly.add(near(tube([(0, .500, -.035), *T, (0, .095, -.122)], [.078, .064, .050, .037, .026, .017, .008])), spine, k=.03)
jelly.both(limb((.070, .645, .028), (.140, .592, .060), .034, .027), "armL", k=.03).both(limb((.140, .592, .060), (.182, .556, .098), .027, .023), "foreL", k=.012)
jelly.both(limb((.060, .478, -.015), (.112, .418, .018), .046, .031), "legL", k=.035).both(limb((.112, .418, .018), (.128, .374, .046), .030, .025), "shinL", k=.012)
jelly.both(ball((.192, .546, .112), (.030, .022, .030)), "handL", k=.014).both(ball((.131, .360, .062), (.031, .022, .034)), "footL", k=.014)
for i in range(4):
    a = np.radians(-52 + i * 36); d = np.array((np.sin(a) * .8 + .35, -.10, np.cos(a))); d /= np.linalg.norm(d); c = np.array((.194, .545, .114)); jelly.both(near(limb(c, c + d * .046, .0105, .0115)), "handL", k=.011)
    a = np.radians(-50 + i * 33); d = np.array((np.sin(a), -.12, np.cos(a))); d /= np.linalg.norm(d); c = np.array((.131, .359, .066)); jelly.both(near(limb(c, c + d * .048, .0108, .0120)), "footL", k=.012)
jelly.paint(ball((0, .575, .115), (.095, .150, .085)), "#bfeed6", .06); jelly.paint(ball((0, .745, .175), (.150, .062, .09)), "#a6ead2", .07)
jelly.paint(ball((0, .930, -.03), (.150, .070, .150)), "#22a3a6", .11); jelly.paint(everywhere(lambda p: p[..., 1] - .22), "#2fb1b2", .16)
for s in (1, -1):
    for c in ((.194, .545, .150), (.131, .356, .112)): jelly.paint(ball((s * c[0], *c[1:]), .040), "#8fe3d0", .03)

# --- A fin along the back that becomes the paddle ---
fin = m.part("fin", "#8be6d4", 1700, 120, kind="jelly", gloss=.5, trans=1.0, soft=.03)
from scipy.interpolate import CubicSpline
path = np.array([(.885, -.095), (.800, -.130), (.700, -.100), (.600, -.105), (.500, -.125), *[(q[1], q[2]) for q in T], (.085, -.118)]); S = CubicSpline(np.linspace(0, 1, len(path)), path); fine = S(np.linspace(0, 1, 240)); wide = np.interp(np.linspace(0, 1, 240), [0, .08, .30, .42, .58, .76, .90, 1], [.006, .030, .030, .036, .072, .092, .066, .020])
def paddle(p):
    q = p[..., 1:].reshape(-1, 2); from_ = np.full(len(q), 9., np.float32); at = np.zeros(len(q), int)
    for i in range(0, 240, 2): d = np.hypot(q[:, 0] - fine[i, 0], q[:, 1] - fine[i, 1]) - wide[i]; at = np.where(d < from_, i, at); from_ = np.minimum(from_, d)
    e = from_.reshape(p.shape[:-1]); return np.maximum(e, np.abs(p[..., 0]) - .0055) - .0035
fin.add(Shape(paddle, (-.012, .04, -.27), (.012, .93, .02)), spine)
edge = lambda p: -paddle(np.stack([p[..., 0] * 0, p[..., 1], p[..., 2]], -1))
fin.paint(everywhere(lambda p: edge(p) - .026), "#f59ab0", .030)

# --- Six feathery gills ---
gill = m.part("gills", "#f0607a", 6200, 190, kind="plain", gloss=.35, trans=.95, soft=.02)
for i, (a, d, L) in enumerate(G):
    a, d = np.array(a), np.array(d) / np.linalg.norm(d); up = np.array((0, 1, 0)) if i else np.array((-.7, .5, 0)); back = np.array((0, 0, -1.)); side = np.cross(d, back); side /= np.linalg.norm(side)
    curve = lambda t: a - d * .030 + d * (L + .03) * t + side * -.030 * np.sin(np.pi * t) * (1 if i < 2 else -1) + back * .030 * t * t
    j = Along([f"gill{i}L", f"tip{i}L"], [a + d * L * .22, a + d * L * .80])
    def two(sh, k, color): gill.add(sh, j, k=k, color=color); gill.add(sh.mirrored(), Along([f"gill{i}R", f"tip{i}R"], [np.array((-1, 1, 1)) * (a + d * L * .22), np.array((-1, 1, 1)) * (a + d * L * .80)]), k=k, color=color)
    two(near(tube([curve(t) for t in (0, .33, .66, 1)], [.0170, .0135, .0100, .0060])), .004, "#e8586f")
    n = 7
    for q in range(n):
        t = .24 + .70 * q / (n - 1); c = curve(t); l = .056 * np.sin(np.pi * (.28 + .62 * (1 - t))) + .012
        for s in (1, -1):
            v = side * s * .95 + d * .55 + back * .35; v /= np.linalg.norm(v); two(near(tube([c, c + v * l * .55 + d * l * .06, c + v * l + d * l * .28], [.0072, .0096, .0082])), .004, "#ff8f9c")

for s in (1, -1): m.eye("head", (s * .118, .846, .142), .063, iris="#2c2a72", iris2="#8f7df0", ring="#15123c", lid="#35b8a8", size=1.02, pupil=.60, aim=[s * 20, 4])
m.build("public/models/boble.mdl")
