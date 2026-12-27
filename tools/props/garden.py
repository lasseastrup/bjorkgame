"""What grows by the house: strawberries in a box of boards, on straw as they should be."""
from bits import *
OAK, NEW = "#7a5b3e", "#b98d58"

def strawberry(m, p, up, s=1.):
    """One ripe berry. up: where its little green hat points."""
    x = lathe([(0, -.047), (.015, -.041), (.027, -.018), (.031, .004), (.019, .023), (0, .025)], 7).scale(s)
    c = leaves(np.tile([0, .024 * s, 0], (5, 1)), [(sin(a), -.25, cos(a)) for a in np.arange(5) / 5 * TAU], np.tile([0, 1., 0], (5, 1)), np.full(5, .034 * s), "petal", droop=.2, rib=False)
    for g, k, o in ((x, lambda v, n: mixc("#c3141f", "#f0403a", smooth(-.045 * s, .03 * s, v[:, 1])), dict(gloss=.75, group="near")), (c, "#5f9a3a", dict(trans=.3, group="near"))):
        g.paint(k) if callable(k) else None
        g.rot(0, 0, -90).turn(frame(np.array(up, float))).move(*p); m.add(g, "plain", "#ffffff" if callable(k) else k, shade=False, **o)

def plant(m, x, y, z, out):
    """A crown of three-fold leaves on stalks; the berries lie round it."""
    n = 9; P, D, N = [], [], []
    for i in range(n):
        a = i / n * TAU + R(-.25, .25); l = R(.10, .19); h = R(.10, .19) * (1.25 if i % 3 == 0 else 1)
        d = np.array([sin(a), 0, cos(a)]); q = np.array([x, y, z]) + d * l + [0, h, 0]
        m.add(tube([(x + d[0] * .02, y - .02, z + d[2] * .02), (x + d[0] * l * .6, y + h * .75, z + d[2] * l * .6), tuple(q)], .0055, 4), "leaf", "#7d9a4a", flex=.01, shade=False, group="near")
        for t in (-1, 0, 1): b = a + t * 1.15; e = np.array([sin(b), .10 if t else .22, cos(b)]); P.append(q); D.append(e); N.append([d[0] * .35, 1., d[2] * .35])
    k = len(P); L = leaves(P, D, N, rng.uniform(.105, .145, k), "round", fold=.24, droop=.22); L.c = mixc("#356f2b", "#82b34a", np.clip(L.seed * .8 + smooth(y + .05, y + .3, L.v[:, 1]) * .45, 0, 1)); m.add(L, "leaf", trans=.35, flex=.018, shade=False)
    for i in range(6):
        a = (i + R(-.3, .3)) / 6 * TAU; r = R(.20, .29); q = (x + sin(a) * r, y + R(.06, .15), z + cos(a) * r)
        if abs(q[0]) < 1.10 and abs(q[2]) < .54: strawberry(m, q, (sin(a) * -.55, .8, cos(a) * -.55), R(1.25, 1.7))
    if out: q = (x + R(-.06, .06), y - .01, out * .635); strawberry(m, q, (R(-.2, .2), 1, -out * .35), 1.6); m.spot(f"ripe{len(m.meta['spots'])}", *q)   # one looks over the edge
    a = rng.uniform(0, TAU, 2); m.add(flowers(np.c_[x + np.sin(a) * .15, np.full(2, y + .20), z + np.cos(a) * .15], np.c_[np.sin(a) * .5, np.ones(2), np.cos(a) * .5], .030, ("#fffaf0",), petals=5, cup=.2), "leaf", trans=.4, flex=.02, group="near", shade=False)

def strawberry_bed():
    m = Build("strawberry_bed"); W, D = 1.15, .60
    for y in (.075, .220):
        for s in (-1, 1):
            m.add(beam((-W - .04, y, s * D), (W + .04, y, s * D), .135, .045, .011, seg=5, wob=.006), "wood", mixc(OAK, NEW, R(.35, .9)))
            m.add(beam((s * W, y, -D), (s * W, y, D), .135, .045, .011, seg=3, wob=.006), "wood", mixc(OAK, NEW, R(.35, .9)))
    for sx in (-1, 1):
        for sz in (-1, 1): m.add(block(.085, .42, .085, .014).move(sx * (W - .045), .165, sz * (D - .045)), "wood", mixc(OAK, NEW, .3))
    m.add(grid(lambda u, v: np.stack([(u - .5) * 2 * (W - .02), .235 + .035 * np.sin(u * pi) * np.sin(v * pi) + .010 * np.sin(u * 31 + v * 17), (v - .5) * 2 * (D - .02)], -1), 14, 8).face(0, 1, 0), "earth", "#5c4230")
    n = 150; a = rng.uniform(0, TAU, n); P = np.c_[rng.uniform(-W + .1, W - .1, n), rng.uniform(.265, .295, n), rng.uniform(-D + .07, D - .07, n)]   # straw under the berries, so that they stay clean
    m.add(straws(P, np.c_[np.cos(a), rng.uniform(-.06, .10, n), np.sin(a)], np.tile([0, 1., 0], (n, 1)), rng.uniform(.14, .26, n), np.full(n, .022)), "straw", "#e2c069", group="near", shade=False)
    for i in range(5):
        for j in range(2): plant(m, (i - 2) * .45 + (.06 if j else -.06) + R(-.03, .03), .27, (j - .5) * .56 + R(-.02, .02), 1 if j else -1)
    # Whose bed? The sign says it without letters
    with m.at(W - .16, 0, D + .07, ry=8):
        m.add(beam((0, -.05, 0), (0, .58, 0), .05, .022, .006), "wood", OAK); m.add(prism(rrect(.30, .26, .03), .024, .006).move(0, .60, .022), "paint", "#efe6d2")
        for s in (-1, 1):
            f = lambda P, z, c: m.add(prism(P, .010, .002, back=False).rot(0, 0 if s > 0 else 180, 0).move(0, .59, .022 + s * z), "paint", c, shade=False, group="near")
            f([(0, -.085), (.045, -.045), (.066, .010), (.050, .045), (0, .055), (-.050, .045), (-.066, .010), (-.045, -.045)], .017, "#d8262b"); f([(0, .035), (.050, .030), (.028, .060), (.034, .092), (0, .070), (-.034, .092), (-.028, .060), (-.050, .030)], .021, "#5f9a3a")
            for u, v in ((-.028, .012), (.028, .012), (0, -.012), (-.020, -.036), (.020, -.036)): f([(u - .004, v), (u, v - .007), (u + .004, v), (u, v + .007)], .023, "#ffe08a")
    for x, z in ((-1.25, .3), (-1.0, .72), (.2, .74), (1.28, -.2), (.7, -.74), (-.5, -.73)): turf(m, x, z)
    m.solid(0, 0, W + .04, D + .04, 0, .52); m.spot("pick", 0, .3, D + .55, pi); m.build()

ALL = dict(strawberry_bed=strawberry_bed)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
