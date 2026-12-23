"""December."""
from bits import *
CREAM, OAK, STONE, GOLD, RED = "#ece5d8", "#7a5b3e", "#8d877d", "#d8a83c", "#c8302c"
SPRUCE = ("#2f5f34", "#5a8c46")
def flame(m, x, y, z, h=.07, lamp=0, **o):
    """A candle flame: burns when its lamp is on (lamp 0: always)."""
    for q in range(2): g = grid(lambda u, v: np.stack([(u - .5) * h * .52, v * h, 0 * u], -1), 1, 3); g.uv = np.c_[g.uv[:, 0] / g.uv[:, 0].max() * 2 - 1, g.uv[:, 1] / g.uv[:, 1].max()]; m.add(g.rot(0, q * 90 + 20, 0).move(x, y, z), "fire", "#ffffff", accent=lamp / 15, **{**o, "shade": False})
def candle(m, x, y, z, h=.12, r=.013, color=CREAM, lamp=1, dish=True, **o):
    if dish: m.add(lathe([(.012, -.008), (r * 2.4, 0), (r * 2.5, .006), (r * 1.1, .004)], 9).move(x, y, z), "metal", GOLD, gloss=.6, **o)
    m.add(lathe([(r, 0), (r, h), (r * .5, h - .003), (0, h - .003)], 8, crease=40).move(x, y, z), "plain", color, trans=.3, **o); m.add(tube([(x, y + h - .004, z), (x, y + h + .010, z)], .0018, 3), "plain", "#2a2224", **{**o, "shade": False}); flame(m, x, y + h + .004, z, .062 if r < .02 else .085, lamp, **o)
def woven(m, s=.14, joint=None, n=22, **o):
    """Julehjerte: the plaited paper heart, hanging from the origin, seen from both sides."""
    H = heart(s, n) + [0, -s * .92]; m.add(prism(H, .006, 0), "paper", RED, joint=joint, **o); a = s * .115; c = np.array([0, -s * .86])
    for i in range(4):
        for j in range(4):
            if (i + j) % 2: continue
            p = np.array([(i - 1.5), (j - 1.5)]) * a; q = [(-a / 2, -a / 2), (a / 2, -a / 2), (a / 2, a / 2), (-a / 2, a / 2)]; P = (np.array(q) + p); k = sqrt(.5); P = np.c_[(P[:, 0] - P[:, 1]) * k, (P[:, 0] + P[:, 1]) * k] + c
            for z in (-1, 1): m.add(Mesh(np.c_[P, np.full(4, z * .0045)], np.tile([0, 0, z], (4, 1)), [[0, 1, 2], [0, 2, 3]], P), "paper", CREAM, joint=joint, **o)
    m.add(tube([(-s * .02, -s * .44, 0), (-s * .10, -s * .1, 0), (0, .0, 0), (s * .10, -s * .1, 0), (s * .02, -s * .44, 0)], s * .02, 3, smooth=8, squash=.4), "paper", RED, joint=joint, **o)

def christmas_tree():
    """3.5 m with the star. Lamp 1: candles, 2: star."""
    m = Build("christmas_tree", 24); m.add(tube([(0, -.05, 0), (0, 1.2, 0), (0, 3.05, 0)], [.075, .055, .02], 8), "bark", "#6a5040")
    for a in (0, 90): m.add(beam((-.52, .05, 0), (.52, .05, 0), .09, .10, .014).rot(0, a + 20, 0), "wood", "#9a7048")
    for a in range(4): q = radians(a * 90 + 20); m.add(beam((cos(q) * .40, .08, -sin(q) * .40), (cos(q) * .05, .42, -sin(q) * .05), .05, .05, .01), "wood", "#9a7048")
    T = 12; rad = lambda y: 1.18 * (1 - (y - .42) / 2.85) ** .86; m.add(lathe([(.10, .62), (.66, .54), (.55, 1.0), (.36, 1.7), (.18, 2.4), (.04, 3.1), (0, 3.15)], 14, wob=.05), "leaf", "#1c3a26", shade=True)
    tips = []; lights = []; boughs = []
    for t in range(T):
        y = lerp(.56, 3.04, (t / (T - 1)) ** .94); r = rad(y - .1) + .04
        for q in range(2):   # a long bough and a shorter, darker one below it
            n = max(6, int(r * 22)); a = (np.arange(n) + q * .5) / n * TAU + t * .7 + rng.normal(0, .06, n); L = r * rng.uniform(.60, .74, n) * (1 - .16 * q) + .13; d = np.c_[np.sin(a), np.full(n, -.40 + .34 * t / T - .10 * q), np.cos(a)]; k = r * (1 - .14 * q); P = np.c_[np.sin(a) * (k - L * .86), np.full(n, y + .16 - .05 * q), np.cos(a) * (k - L * .86)] + rng.normal(0, .015, (n, 3)); l = leaves(P, d, np.c_[np.sin(a) * .35, np.ones(n), np.cos(a) * .35], L * 1.04, "spruce", fold=.22, droop=.12, rib=False); f = np.clip(np.hypot(l.v[:, 0], l.v[:, 2]) / (r + .05), 0, 1); l.c = mixc(SPRUCE[0], SPRUCE[1], f ** 2.2 * (.95 - .45 * q)); boughs.append(l)
        if t < T - 1: k = np.arange(max(3, int(r * 7.5))); b = k / len(k) * TAU + t * 1.3; tips.append((y, r, b))
    # What hangs on it
    i = 0; kinds = ("heart", "candle", "ball", "heart", "candle", "cone", "ball", "candle")
    for y, r, b in tips:
        for a in b[: 9 if r > .5 else 4]:
            k = kinds[i % 8]; i += 1; q = np.array([sin(a) * (r - .03), y - .10, cos(a) * (r - .03)])
            if k == "heart":
                with m.at(*(q + [0, .02, 0]), ry=degrees(a), rx=4): woven(m, .17, n=16, shade=False)
            elif k == "candle": candle(m, *(q + [0, .03, 0]), .11, .012, lamp=1, shade=False); lights.append(q + [0, .16, 0])
            elif k == "ball": c = pick((RED, GOLD, RED, "#dfe4ea")); m.add(ball(.052, 11, 7).move(*(q - [0, .03, 0])), "metal", c, gloss=.9, shade=False); m.add(lathe([(.014, 0), (.014, .018), (0, .02)], 6).move(*(q + [0, .018, 0])), "metal", GOLD, shade=False)
            else:
                with m.at(*q, ry=degrees(a)): m.add(lathe([(0, -.17), (.055, 0), (.050, 0), (0, -.15)], 10, crease=30), "paper", RED, shade=False); m.add(lathe([(.038, -.055), (.047, -.028)], 10), "paper", CREAM, shade=False); m.add(tube([(-.05, 0, 0), (0, .07, 0), (.05, 0, 0)], .005, 3, smooth=7), "paper", CREAM, shade=False)
    for l in boughs:   # every candle shines on the boughs round it
        glow = np.zeros(len(l.v))
        for c in lights: d2 = np.sum((l.v - c) ** 2, 1); glow += np.exp(-d2 / .03) + .10 * np.exp(-d2 / .14)
        m.add(l, "leaf", trans=.15, flex=.02, gloss=np.clip(glow, 0, 1))
    for g in range(4):   # strings of flags from the top to the lowest branches
        a0 = g * TAU / 4 + .4; ts = np.linspace(0, 1, 26); P = np.array([(sin(a0 + .5 * sin(t * 2.2)) * (rad(lerp(2.95, .62, t)) + .05), lerp(3.02, .62, t), cos(a0 + .5 * sin(t * 2.2)) * (rad(lerp(2.95, .62, t)) + .05)) for t in ts]); m.add(tube(P, .004, 3, caps=False), "plain", CREAM, shade=False)
        for k in range(2, 26, 2): p = P[k]; h = .075; d = unit(P[k] - P[k - 1]); s = unit(np.cross(d, [p[0], .2, p[2]])); m.add(grid(lambda u, v: p + (u[..., None] * d * h * 1.25) + s * (v[..., None] * h), 1, 1, size=(1, 1)), "dannebrog", "#ffffff", trans=.4, shade=False)
    st = star(5, .20, .085); m.add(prism(st, .05, .020).move(0, 3.38, 0), "lamp", "#f0c04a", accent=2 / 15, gloss=.5, shade=False); m.add(lathe([(.05, 0), (.035, .14)], 8).move(0, 3.08, 0), "metal", GOLD)
    m.circle(0, 0, .72, 0, 3, noTop=True); m.spot("star", 0, 3.4, 0).spot("front", 0, 0, 1.9, pi).spot("gifts", .5, 0, 1.15); m.build(near=.25, far=1.6)

def heart_garland():
    """Half a metre of string with two plaited hearts, hung up by garland() in src/world/props.js."""
    m = Build("heart_garland"); m.add(tube([(0, 0, 0), (.5, 0, 0)], .004, 3, caps=False), "plain", RED, shade=False)
    for x in (.125, .375):
        with m.at(x, 0, 0): woven(m, .13, shade=False)
    m.build(ground=None, near=.02, far=.04)

def snowman():
    """1.55 m with the hat. Joints head, armL, armR, hat."""
    m = Build("snowman"); S0 = "#f0f3f8"; m.joint("head", "root", (0, .98, 0)).joint("hat", "head", (0, 1.36, 0)).joint("armL", "root", (.27, .82, 0)).joint("armR", "root", (-.27, .82, 0)); m.joint("body", "root", (0, 0, 0))
    p = m.clay(S0, 1500, 80, "snow", joint="body"); p.add(S.ball((0, .32, 0), (.43, .37, .42)), k=.03).add(S.ball((0, .80, 0), (.31, .27, .30)), k=.05); p.ops = [(a, sh.bump(lambda q: noise(q, 2.1, 4), .018), j, k, c, f) for a, sh, j, k, c, f in p.ops]; p = m.clay(S0, 760, 60, "snow", joint="head"); p.add(S.ball((0, 1.18, 0), (.225, .215, .22)), k=.03); p.ops = [(a, sh.bump(lambda q: noise(q, 2.6, 7), .012), j, k, c, f) for a, sh, j, k, c, f in p.ops]
    m.add(ball((.62, .10, .55), 18, 4, bottom=pi / 2).move(0, -.01, 0), "snow", S0)
    for s in (-1, 1): m.add(ball((.026, .030, .018), 8, 6).move(s * .080, 1.235, .198), "plain", "#26242c", gloss=.6, joint="head"); m.add(ball((.035, .022, .012), 8, 4).move(s * .135, 1.155, .172), "plain", "#e8a0a0", joint="head")
    m.add(lathe([(.036, -.03), (.034, .03), (.026, .11), (.014, .19), (0, .25)], 10, wob=.06).rot(78, 9, 0).move(0, 1.185, .205), "plain", "#e8701a", joint="head")
    for i in range(6): a = lerp(-.62, .62, i / 5); m.add(ball((.013, .013, .010), 6, 4).move(sin(a) * .135, 1.115 - cos(a) * .035 + .022, .188 + .012 * cos(a)), "plain", "#26242c", joint="head")
    for y, z in ((.92, .275), (.78, .300), (.52, .400)): m.add(ball((.024, .024, .014), 8, 5).move(0, y, z), "plain", "#26242c", gloss=.5, joint="body")
    for s, j in ((1, "armL"), (-1, "armR")):
        A = np.array([s * .25, .82, .0]); B = np.array([s * .60, 1.02 if s > 0 else .70, .06]); m.add(tube([A, (A + B) / 2 + [0, .03, 0], B], [.018, .014, .010], 6), "bark", "#6a5040", joint=j); m.add(tube([(A + B) / 2 + [s * .04, .035, 0], (A + B) / 2 + [s * .10, .13, .02]], [.009, .004], 5), "bark", "#6a5040", joint=j); q = m.clay(RED, 240, 40, "knit", joint=j); d = unit(B - A); q.add(S.limb(B - d * .02, B + d * .07, .045, .055), k=.02).add(S.limb(B + d * .02, B + d * .03 + [0, .075, .02], .022, .020), k=.02); m.add(tube([B - d * .035, B - d * .0], [.050, .050], 10), "knit", CREAM, joint=j)
    m.add(tube([(sin(a) * .215, .985 + .018 * sin(a * 2 + 1), cos(a) * .205) for a in np.linspace(0, TAU, 25) + .42], .050, 8, caps=False, squash=.8), "knit", RED, joint="body"); 
    for i, (x, L) in enumerate(((.09, .34), (.17, .27))): m.add(block(.09, L, .035, .012, seg=3, wob=.004).rot(-6, 0, 6 + i * 9).move(x, .98 - L / 2, .235 - i * .03), "knit", RED, joint="body"); m.add(block(.092, .05, .038, .010).rot(-6, 0, 6 + i * 9).move(x + .0, 1.0 - L, .250 - i * .03), "knit", CREAM, joint="body")
    with m.at(0, 1.36, 0, rx=-6, rz=9, joint="hat"): m.add(lathe([(.10, -.02), (.255, -.008), (.265, .0), (.258, .010), (.165, .022), (.152, .20), (.158, .262), (.150, .275), (0, .275)], 22, crease=45), "cloth", "#3a3844"); m.add(lathe([(.166, .024), (.160, .072), (.150, .074)], 22), "cloth", RED); m.add(leaves([(.10, .06, .13)] * 3, [(.9, .3, .3), (.5, .9, .2), (.8, .8, .5)], [(.4, .2, 1)] * 3, .10, "ivy"), "leaf", "#3f7a3a", shade=False); [m.add(ball(.014, 6, 4).move(.115 + dx, .062 + dy, .142), "plain", "#d8262c", gloss=.7) for dx, dy in ((0, 0), (.020, .012), (.006, .024))]
    m.circle(0, 0, .42, 0, 1.4, noTop=True); m.spot("face", 0, 1.2, .4, 0, "head"); m.build(near=.2, far=1.1)

def present():
    """.40 m, tinted paper, cream ribbon. Joint lid (open 0..1); lamp 0: what shines out of it."""
    m = Build("present"); W, H = .40, .30; m.joint("lid", "root", (0, H, -W / 2)); m.joint("bow", "lid", (0, H + .075, 0)); T = .012
    for a in range(4): m.add(block(W, H, T, .004).move(0, H / 2, W / 2 - T / 2).rot(0, a * 90, 0), "accent", "#f4efe8", gloss=.15); m.add(block(.055, H, .004, 0).move(0, H / 2, W / 2 + .001).rot(0, a * 90, 0), "cloth", CREAM, gloss=.4)
    for a in range(4): [m.add(prism(star(5, .022, .010, k), .003, 0, back=False).move(x, y, W / 2 + .001).rot(0, a * 90, 0), "paint", GOLD, shade=False) for k, (x, y) in enumerate(((-.12, .07), (.11, .20), (-.10, .23), (.13, .06)))]
    m.add(block(W - .02, .01, W - .02, 0).move(0, .10, 0), "lamp", "#f2d98a", accent=0)
    with m.at(joint="lid"): m.add(block(W + .03, .065, W + .03, .008).move(0, H + .032, 0), "accent", "#fffaf2", gloss=.15); [m.add(block(W + .034, .067, .055, .003).rot(0, a, 0).move(0, H + .033, 0), "cloth", CREAM, gloss=.4) for a in (0, 90)]
    with m.at(0, H + .068, 0, joint="bow"):
        for s in (-1, 1): g = tube([(0, .012, 0), (s * .07, .075, .01), (s * .135, .060, 0), (s * .10, .012, -.01), (0, .010, 0)], .024, 4, smooth=14, caps=False, up=(0, 0, 1), squash=.16); g.v[:, 2] *= 1.0; m.add(g, "cloth", CREAM, gloss=.4); m.add(tube([(0, .012, 0), (s * .07, .010, .07), (s * .12, .004, .13)], [.022, .024, .026], 4, squash=.16, smooth=6), "cloth", CREAM, gloss=.4)
        m.add(ball((.026, .022, .024), 9, 6).move(0, .018, 0), "cloth", CREAM, gloss=.4)
    m.solid(0, 0, W / 2, W / 2, 0, H + .06); m.spot("inside", 0, .2, 0); m.build(near=.06, far=.4)

def advent_wreath():
    """Wreath for a table, r .30, four candles (lamps 1-4) and red ribbons."""
    m = Build("advent_wreath"); R0 = .235; m.add(tube([(sin(a) * R0, .045, cos(a) * R0) for a in np.linspace(0, TAU, 25)], .042, 7, caps=False), "leaf", "#24482c"); n = 230; a = (np.arange(n) / n * TAU * 5 + rng.normal(0, .06, n)) % TAU; b = np.repeat(np.linspace(-.35, pi + .35, 5), n // 5) + rng.normal(0, .15, n); c = np.c_[np.sin(a), 0 * a, np.cos(a)]; N = c * np.cos(b)[:, None] + np.array([0, 1, 0]) * np.sin(b)[:, None]; P = c * R0 + [0, .045, 0] + N * .036; D = np.c_[np.cos(a), 0 * a, -np.sin(a)] + N * .55 + rng.normal(0, .18, (n, 3)); l = leaves(P, D, N, rng.uniform(.085, .125, n), "spruce", fold=.2, rib=False); l.c = mixc(SPRUCE[0], SPRUCE[1], l.seed * .9)
    W = [np.array([sin(i * pi / 2 + .4) * R0, .26, cos(i * pi / 2 + .4) * R0]) for i in range(4)]; m.add(l, "leaf", trans=.15)
    for i in range(4):
        q = i * pi / 2 + .4; x, z = sin(q) * R0, cos(q) * R0; candle(m, x, .085, z, .15, .021, "#e8e0d0" if False else RED, lamp=i + 1)
        q += pi / 4; x, z = sin(q) * R0, cos(q) * R0
        with m.at(x, .075, z, ry=degrees(q), rx=20): [m.add(tube([(0, .02, .01), (s * .035, .045, .015), (s * .062, .028, .01), (s * .03, .010, .01), (0, .02, .01)], .011, 4, smooth=9, caps=False, up=(0, 0, 1), squash=.2), "cloth", CREAM, gloss=.4) or m.add(tube([(0, .02, .012), (s * .02, -.01, .04), (s * .035, -.05, .055)], .011, 4, squash=.2, smooth=5), "cloth", CREAM, gloss=.4) for s in (-1, 1)]
        for s in (-1, 1): q2 = q + s * .32; m.add(lathe([(0, -.02), (.018, -.012), (.022, .005), (.014, .026), (0, .034)], 8).rot(R(20, 60), R(0, 360), 0).move(sin(q2) * (R0 + .02), .092, cos(q2) * (R0 + .02)), "bark", "#8a5a34"); [m.add(ball(.009, 6, 4).move(sin(q2 + d) * (R0 - .01), .098, cos(q2 + d) * (R0 - .01)), "plain", "#d8262c", gloss=.7, shade=False) for d in (.10, .16, .22)]
    m.spot("top", 0, .25, 0); m.build(near=.04, far=.25)

ALL = dict(christmas_tree=christmas_tree, heart_garland=heart_garland, snowman=snowman, present=present, advent_wreath=advent_wreath)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
