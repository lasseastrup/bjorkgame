"""Fnug: three metres of long white fluff, and somewhere in there a very small and very shy face."""
from sculpt import *
import sculpt
_simplify = sculpt.fast_simplification.simplify
def simplify(v, f, **o): u = float(np.ptp(v, 0).max()); v, f = _simplify(v / u, f, **o); return v * u, f
sculpt.fast_simplification.simplify = simplify   # its thresholds are absolute, so big shapes are shrunk first
m = Model("fnug")
m.joint("body", None, (0, .55, 0)).joint("torso", "body", (0, .95, 0)).joint("head", "torso", (0, 1.62, .05))
m.joint("face", "head", (0, 1.72, .90)).joint("brow", "head", (0, 2.02, 1.02)).joint("tuft", "head", (0, 2.70, -.02)).joint("tuft2", "tuft", (.0, 2.96, -.06))
for n, x, z in (("F", 0, .9), ("B", 0, -.9), ("L", .9, 0), ("R", -.9, 0)): m.joint("mid" + n, "torso", (x, 1.25, z)).joint("low" + n, "torso", (x * .95, .72, z * .95))
m.joint("scarf", "head", (0, 1.44, .70)).joint("endA", "scarf", (-.20, 1.33, 1.42)).joint("endB", "scarf", (-.10, 1.33, 1.44))
S, E, H = np.array((.92, 1.42, .74)), np.array((.80, 1.00, 1.30)), np.array((.30, 1.00, 1.56))
m.pair("armL", "torso", S).pair("foreL", "armL", E).pair("handL", "foreL", H)
F = [(.075, .215), (.000, .235), (-.075, .215)]   # finger roots, seen from the wrist, and lengths
for i, (x, L) in enumerate(F): m.pair(f"f{i}L", "handL", H + (x, .185, .0))
m.pair("thumbL", "handL", H + (.085, .075, .01)).pair("legL", "body", (.46, .36, .24))
m.joint("bird", "head", (.42, 2.55, .22)).joint("birdHead", "bird", (.425, 2.665, .26))

def near(sh, r=.03):
    """Only evaluate a small shape close to it, so many tufts stay cheap."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
class Fluff(Slide):
    """Head on top, below it two rings of four soft cushions that wobble on their own."""
    def __init__(s): pass
    def weights(s, v):
        y = v[:, 1]; h = sm(1.45, 2.05, y); lo = (1 - h) * (1 - sm(.55, 1.05, y)); mi = 1 - h - lo; r = np.maximum(np.hypot(v[:, 0], v[:, 2]), 1e-3); c, d = v[:, 2] / r, v[:, 0] / r; out = {"head": h, "torso": mi * .35 + lo * .25}
        for n, k in (("F", c), ("B", -c), ("L", d), ("R", -d)): q = np.clip(k, 0, 1) ** 2; out["mid" + n] = mi * .65 * q; out["low" + n] = lo * .75 * q
        return out
FL = Fluff()

# --- The fluff: a snow hill of overlapping drifts ---
fluff = m.part("fluff", "#cbd5e3", 6600, 132, trans=.5, fur=.26, soft=.05)
hill = [(ball((0, 1.02, -.04), (1.16, .92, 1.08)), 0), (ball((0, 1.72, .00), (.98, .90, .93)), .5), (ball((0, 2.40, -.04), (.56, .40, .54)), .45)]
base = Part(m, "x", "#ffffff", 1, 1, "plain", 0, 0, 0, "x", .1, 1)
for q, k in hill: fluff.add(q, FL, k=k); base.add(q, "head", k=k)
def reach(a, y):
    lo, hi = np.zeros_like(a), np.full_like(a, 2.2)
    for _ in range(22): r = (lo + hi) / 2; o = base.field(np.stack([np.sin(a) * r, np.full_like(a, y), np.cos(a) * r], -1).astype(np.float32)) > 0; hi = np.where(o, r, hi); lo = np.where(o, lo, r)
    return lo
C = np.array((0, 1.74, 1.0)); rng = np.random.default_rng(5)
for row, (y, n, L, R, flick) in enumerate(((2.52, 7, .46, .19, .10), (2.12, 10, .56, .235, .13), (1.68, 12, .58, .25, .15), (1.24, 13, .58, .26, .17), (.80, 14, .54, .25, .19))):
    for i in range(n):
        a = (i + .5 * (row % 2) + rng.uniform(-.16, .16)) / n * 2 * np.pi; yy = y + rng.uniform(-.07, .07); l = L * rng.uniform(.85, 1.15); f = lambda t: float(reach(np.array([a]), max(.16, yy - l * t))[0])
        P = [np.array((np.sin(a) * r, yy - l * t, np.cos(a) * r)) for t, r in ((0, f(0) - .10), (.5, f(.5) + .02), (1, f(1) + flick))]
        if any(abs(q[0]) < .44 and q[2] > .4 and 1.36 < q[1] < 2.10 for q in P): continue
        fluff.add(near(tube(P, [R * .92, R * .86, R * .20]), .17), FL, k=.15, color=("#dbe2ec", "#bccbe0", "#d0dae7")[(i + row) % 3], fur=(.17, .22, .26, .27, .24)[row])
for i in range(11):   # a soft wreath around the face, like the hood of a parka
    a = np.radians(-58 + i * 296 / 10); d = np.array((np.cos(a), np.sin(a) * .86, 0)); c = C + d * .33; fluff.add(near(limb(c + (0, 0, -.10), c + d * .20 + (0, 0, .0), .150, .100), .13), FL, k=.12, color="#eef1f5", fur=.12)
for x, y, s in ((-.13, 2.06, -.9), (.05, 2.09, .3), (.20, 2.04, 1.)):   # and a fringe
    fluff.add(near(tube([(x * .6, y + .16, .86), (x, y + .05, 1.06), (x + s * .05, y - .10, 1.17)], [.13, .10, .030]), .10), "brow", k=.06, color="#eef1f5", fur=.08)
fluff.cut(ball((0, -.5, 0), (3, .60, 3)), .06)
lumps = lambda p: noise(p, 2.6, 4) * .6 + noise(p, 5.5, 7) * .4
fluff.field = lambda p: Part.field(fluff, p) - lumps(p) * .035
fluff.paint(everywhere(lambda p: .62 - p[..., 1] - .12 * noise(p, 2.5, 2)), "#93aed2", .75)
fluff.paint(everywhere(lambda p: .16 - noise(p, 2.1, 9) * .3), "#adc1df", .22)
fluff.paint(ball(C + (0, -.02, .05), (.36, .31, .50)), "#dbe5f0", .10, fur=.05)

# --- The face: smooth, light blue, no bigger than it has to be ---
face = m.part("face", "#86b4dc", 900, 60, kind="face", trans=.35, soft=.05)
face.add(ball((0, 1.72, .93), (.345, .275, .235)), "face").add(ball((0, 1.86, .97), (.250, .150, .180)), "face", k=.10).both(ball((.175, 1.615, .99), (.140, .115, .150)), "face", k=.10)
for s in (1, -1): face.paint(ball((s * .225, 1.625, 1.13), .105), "#e89ab0", .11)
face.paint(ball((0, 1.90, 1.12), (.26, .11, .14)), "#a4cbe8", .14)
nose = m.part("nose", "#4b7fb4", 200, 24, gloss=.45, trans=.3)
nose.add(ball((0, 1.668, 1.178), (.046, .034, .036)), "face")

# --- Small hands with careful fingers, in shaggy sleeves ---
sleeve = m.part("sleeve", "#d2dce9", 1300, 100, trans=.5, fur=.13, soft=.08)
aL = (H - E) / np.linalg.norm(H - E); CUFF = H - aL * .125   # the wrist looks out, so that the sleeve never hides what the hand is doing
sleeve.both(limb(S, E, .230, .190), "armL", k=.05).both(limb(E, CUFF, .190, .108), "foreL", k=.05)
for t, r in ((.42, .16), (.62, .13)):
    for q in range(5):
        a = q / 5 * 2 * np.pi; d = (H - E) / np.linalg.norm(H - E); u = np.cross(d, (0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); o = u * np.cos(a) + w * np.sin(a); c = E + (H - E) * (t - .3); sleeve.both(near(limb(c + o * r * .7, c + d * .22 + o * (r + .03), .085, .030), .09), "foreL", k=.07, color="#e9edf3")
sleeve.paint(ball(CUFF, .13), "#d5e0ee", .12, fur=.045)
hand = m.part("hand", "#4d86cb", 2150, 108, trans=.30, gloss=.08, soft=.018)
hand.both(limb(H - aL * .20, H, .056, .064), "foreL")
hand.both(limb(H + (0, -.02, 0), H + (0, .06, 0), .068, .082), "handL").both(ball(H + (-.002, .105, .0), (.118, .105, .062)), "handL", k=.05)
for i, (x, L) in enumerate(F): r = H + (x, .185, 0); hand.both(limb(r + (0, -.05, 0), r + (x * .25, L * .55, -.010), .050, .047), f"f{i}L", k=.022).both(limb(r + (x * .25, L * .55, -.010), r + (x * .32, L - .045, -.030), .047, .044), f"f{i}L", k=.010)
hand.both(limb(H + (.070, .070, .01), H + (.150, .165, .005), .050, .043), "thumbL", k=.025)
hand.paint(everywhere(lambda p: (H[1] + .22) - p[..., 1]), "#3f74ba", .22)
for i, (x, L) in enumerate(F):
    for s in (1, -1): hand.paint(ball((H + (x * 1.32, .185 + L - .03, 0)) * (s, 1, 1), .052), "#74abe2", .05)

# --- Big feet ---
feet = m.part("feet", "#4f86c6", 1250, 100, trans=.3, gloss=.10, soft=.03)
feet.both(ball((.50, .195, .56), (.290, .235, .420)), "legL").both(limb((.46, .42, .22), (.49, .20, .46), .24, .22), "legL", k=.10)
for x, z, r in ((.33, .93, .115), (.515, .985, .125), (.695, .90, .105)): feet.both(ball((x, .118, z), (r, r * .98, r * 1.05)), "legL", k=.035, color="#639bd6")
for x, z in ((.33, 1.035), (.515, 1.10), (.695, .995)): feet.both(near(ball((x, .150, z), (.052, .040, .030))), "legL", k=.008, color="#d6e6f2")
feet.cut(plane((0, 1, 0), .004), .02); feet.paint(everywhere(lambda p: p[..., 1] - .055), "#3d6aa5", .07)

# --- A tuft that froze into icicles one winter ---
ice = m.part("ice", "#8ccbe8", 1000, 92, kind="jelly", gloss=.8, trans=.9, soft=.06)
for x, z, h, bx, bz, r in ((0, 0, .66, .03, -.16, .118), (.17, .05, .46, .20, .03, .094), (-.17, .02, .52, -.20, -.06, .098), (.07, -.17, .46, .14, -.26, .088), (-.08, .15, .36, -.10, .16, .080), (.26, -.08, .30, .28, -.10, .070), (-.25, -.10, .31, -.30, -.15, .070)):
    ice.add(near(tube([(x, 2.62, z - .03), (x + bx * .22, 2.72 + h * .40, z - .03 + bz * .20), (x + bx * .62, 2.72 + h * .75, z - .03 + bz * .60), (x + bx, 2.72 + h, z - .03 + bz)], [r, r * .86, r * .50, .012]), .06), Slide(("tuft", 2.78), ("tuft2", 3.02)), k=.05)
ice.paint(everywhere(lambda p: 2.98 - p[..., 1]), "#5fa6d2", .3)
fluff.paint(ball((0, 2.80, -.03), (.36, .22, .36)), "#dfe9f2", .12, fur=.07)

# --- A scarf, much too small ---
scarf = m.part("scarf", "#c8372f", 1200, 118, kind="knit", trans=.15, soft=.04)
ang = np.radians(np.linspace(-78, 78, 9)); arc = [np.array((np.sin(a) * .66, 1.44 - .105 * np.cos(a) ** 2 + .02, .62 + np.cos(a) * .74)) for a in ang]
scarf.add(tube(arc, [.080, .098, .105, .110, .110, .110, .105, .098, .080]).within(everywhere(lambda p: np.abs(p[..., 1] - 1.36) - .13), .04), "scarf").add(ball((-.150, 1.335, 1.425), (.092, .088, .075)), "scarf", k=.02, color="#b52c28")
def end(j, a, b, w):
    a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); u = np.array((1, 0, 0)) - d * d[0]; u /= np.linalg.norm(u); n = np.cross(u, d); L = np.linalg.norm(b - a); q0 = (a + b) / 2; R = np.stack([u, d, n], 1).astype(np.float32)
    scarf.add(near(box(q0, (w, L / 2, .032), .030).turned(R, q0)), j, k=.02)
    for i in range(4): x = (i - 1.5) / 1.5 * w * .78; q = b + u * x; scarf.add(near(limb(q - d * .02, q + d * .075, .020, .016)), j, k=.008, color="#efe2c4")
end("endA", (-.205, 1.31, 1.44), (-.300, .98, 1.54), .090); end("endB", (-.105, 1.31, 1.47), (-.085, 1.07, 1.57), .078)
for q in (*arc[1:-1],): fluff.paint(ball(q - (0, .02, 0), (.20, .16, .22)), "#d3dded", .12, fur=.035)
fluff.paint(ball((-.2, 1.13, 1.40), (.20, .26, .26)), "#d3dded", .12, fur=.06)

# --- He stands so still that a robin has moved in ---
bx, bz = .40, .30; ys = np.linspace(3, 2, 200); by = float(ys[np.argmax(base.field(np.stack([np.full(200, bx), ys, np.full(200, bz)], -1).astype(np.float32)) < 0)]) + .165
fluff.paint(ball((bx, by - .12, bz), (.20, .18, .22)), "#cfc6b4", .10, fur=.045)
m.joints = [(n, q, [bx, by - .05, bz] if n == "bird" else [bx + .005, by + .080, bz + .03] if n == "birdHead" else c) for n, q, c in m.joints]
bird = m.part("bird", "#6f5a41", 700, 72, trans=.3, soft=.02); peep = m.part("peep", "#17130f", 110, 60, gloss=.7)
B = lambda x, y, z: (bx + x, by + y, bz + z)   # round as an apple, head sunk between the shoulders
bird.add(ball(B(0, 0, 0), (.098, .094, .118)), "bird").add(ball(B(.004, .108, .044), (.076, .070, .074)), "birdHead", k=.045).add(limb(B(-.010, .012, -.10), B(-.026, .066, -.235), .036, .015), "bird", k=.03, color="#55442f")
for s in (1, -1): bird.add(near(ball(B(s * .090, .004, -.020), (.026, .058, .100))), "bird", k=.008, color="#58472f")
bird.paint(ball(B(.004, .064, .115), (.074, .092, .070)), "#dd5a1c", .022); bird.paint(ball(B(0, -.075, .05), (.09, .05, .11)), "#e9dfc8", .04)
peep.add(near(limb(B(.005, .108, .108), B(.006, .102, .148), .0145, .004)), "birdHead", k=.002, color="#4a3a28")
for s in (1, -1): peep.add(near(ball(B(.004 + s * .048, .126, .094), .0135)), "birdHead", k=0)

for s in (1, -1): m.eye("face", (s * .152, 1.760, 1.092), .084, iris="#15233c", iris2="#4a78b8", ring="#0b1220", lid="#79a8d2", size=1.22, pupil=.66, aim=[s * 8, 0])
m.build("public/models/fnug.mdl")
