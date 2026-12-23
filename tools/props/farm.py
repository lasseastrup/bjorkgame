"""Fields and animals: windmill, farmhouse, hay, scarecrow, bees, hens, cart."""
from bits import *
BLUE, CREAM, RED, OAK, IRON, STONE, GOLD, WHITE = "#4b88b4", "#dcd6c8", "#a8402e", "#7a5b3e", "#3a3a42", "#8d877d", "#d0a040", "#d3c8b5"

def windmill():
    """A Dutch mill, 8-sided: brick foot, gallery, shingled body, thatched cap. Sails towards +z."""
    m = Build("windmill"); A = [(i + .5) / 8 * TAU for i in range(8)]; body = lambda y: lerp(2.75, 1.72, clamp((y - 2.9) / 5.0)) + .10 * (clamp((3.6 - y) / .7)) ** 2
    def ring(y, r): return np.array([(sin(a) * r, y, cos(a) * r) for a in A])
    def sides(ys, rs, kind, color, uvk=1., **o):
        for i in range(8):
            a, b = A[i], A[(i + 1) % 8]; P = np.array([[(sin(q) * r, y, cos(q) * r) for q in (a, b)] for y, r in zip(ys, rs)]); n = len(ys); v = P.reshape(-1, 3); f = [t for j in range(n - 1) for t in ([j * 2, j * 2 + 1, j * 2 + 2], [j * 2 + 1, j * 2 + 3, j * 2 + 2])]; w = np.linalg.norm(P[:, 1] - P[:, 0], axis=1); mid = i * 2.3
            uv = np.array([[(mid + sx * w[j] / 2, -ys[j] * uvk) for sx in (-1, 1)] for j in range(n)]).reshape(-1, 2); q = Mesh(v, None, f, uv, seed=i / 8.); c = (a + b) / 2 + (pi if i == 7 else 0); q.n = q.n * np.sign(np.sum(q.n * [sin(c), 0, cos(c)], 1, keepdims=True)); m.add(q, kind, color, **o)
    ys = np.linspace(0, 2.7, 4); sides(ys, [3.15 - .06 * y for y in ys], "plaster", WHITE, -1.); sides(np.linspace(2.75, 7.9, 9), [body(y) for y in np.linspace(2.75, 7.9, 9)], "tile", lambda p, n: mixc("#a38c72", "#c4aa88", smooth(-.6, .7, noise(p.astype(np.float32), .7, 3))))
    for i in range(8): a, b = A[i], A[(i + 1) % 8]; P0, P1 = ring(2.8, body(2.8) + .02)[i], ring(7.95, body(7.9) + .02)[i]; M = ring(5.3, body(5.3) + .02)[i]; m.add(beam(P0, M, .16, .12, .02, up=(cos(a), 0, -sin(a)), flat_ends=True), "paint", CREAM); m.add(beam(M, P1, .15, .12, .02, up=(cos(a), 0, -sin(a)), flat_ends=True), "paint", CREAM)
    with m.at(): stones(m, 3.12, 26, (.80, .46, .40), .16)
    # The gallery
    G = 2.72; outer, inner = ring(G, 4.05), ring(G, 2.6)
    for i in range(8):
        a, b = A[i], A[(i + 1) % 8]; c = (a + b) / 2 + (pi if i == 7 else 0); w = 2 * 4.05 * sin(TAU / 16); d = 4.05 * cos(TAU / 16)
        with m.at(ry=degrees(c)):
            for k in range(8): z = 2.42 + (k + .5) * (d - 2.42) / 8; L = 2 * z * tan(TAU / 16); m.add(block(L - .01, .05, (d - 2.42) / 8 - .02, 0).move(0, G, z), "wood", "#96795a", vary=.10)
            m.add(beam((-w / 2, G - .09, d - .06), (w / 2, G - .09, d - .06), .13, .10, .014), "paint", CREAM); m.add(beam((-w / 2, G + .92, d - .10), (w / 2, G + .92, d - .10), .07, .08, .012), "paint", CREAM); m.add(rod((-w / 2, G + .50, d - .10), (w / 2, G + .50, d - .10), .045, .04), "paint", CREAM)
            for s in (-1, 0, 1): m.add(block(.07, .92, .07, 0).move(s * w * .48, G + .46, d - .10), "paint", CREAM)
            m.add(beam((0, G - 1.15, 2.98), (0, G - .16, d - .30), .11, .11, .014), "wood", OAK)
    # Doors and windows
    with m.at(0, 0, 3.15 * cos(TAU / 16) + .02, rx=-3.2):
        m.add(boards(1.25, 2.05, .06, 6).move(0, 1.04, .02), "paint", "#4d7f4a", vary=.07); m.add(beam((-.70, 0, .03), (-.70, 2.15, .03), .15, .12, .016, up=(1, 0, 0)) + beam((.70, 0, .03), (.70, 2.15, .03), .15, .12, .016, up=(1, 0, 0)) + beam((-.82, 2.18, .03), (.82, 2.18, .03), .15, .14, .016), "paint", CREAM)
        for y in (.45, 1.6): m.add(block(1.12, .12, .04, 0).move(0, y, .07), "paint", "#4d7f4a"); m.add(prism([(-.55, -.022), (.2, -.018), (.27, -.04), (.33, 0), (.27, .04), (.2, .018), (-.55, .022)], .012, 0, back=False).move(0, y, .10), "metal", IRON)
        m.add(ball(.035, 8, 5).move(.45, 1.05, .09), "metal", GOLD); m.add(prism(heart(.22, 20), .02, 0, back=False).move(0, 1.30, .055), "inner", "#15100c")
    m.add(block(1.7, .16, .8, .04).move(0, .06, 3.35), "stone", STONE)
    def onwall(i, y, fn):
        a = i / 8 * TAU; r = body(y) * cos(TAU / 16); sl = degrees(atan2(body(y - .5) - body(y + .5), 1.) * cos(TAU / 16))
        with m.at(sin(a) * r, y, cos(a) * r, ry=degrees(a), rx=-sl): fn()
    for i, y in ((0, 4.7), (2, 4.0), (6, 5.6), (4, 5.2), (3, 6.6), (5, 3.6), (1, 6.5)): onwall(i, y, lambda: window(m, .72, .92, 2, 2, casements=1, curtain=.3, depth=-.02, rim=.08, sill=True))
    onwall(0, 2.85, lambda: (m.add(boards(.85, 1.55, .05, 4).move(0, .8, .05), "paint", "#4d7f4a"), m.add(block(1.08, .10, .10, .012).move(0, 1.62, .05) + block(.10, 1.6, .10, .012).move(-.49, .8, .05) + block(.10, 1.6, .10, .012).move(.49, .8, .05), "paint", CREAM)))
    # The cap: a boat of straw turned upside down
    m.joint("cap", "root", (0, 7.95, 0)).joint("sails", "cap", (0, 8.72, 2.42)); base = [(1.95, 7.86), (2.02, 7.95), (2.02, 8.08), (1.9, 8.14)]; m.add(lathe(base, 24), "paint", CREAM)
    with m.at(0, 0, 0, joint="cap"):
        def H(x, z): q = np.sqrt((x / 2.12) ** 2 + ((z - .1) / 2.42) ** 2 + .012); return 10.35 - .35 * q - 2.15 * np.clip(q, 0, 1.3) ** 2.3 + .22 * np.clip(z / 2.4, -1, 1) - .06 * np.cos(z * 1.4)
        out = lambda x, z: (x / 2.10) ** 2 + ((z - .1) / 2.40) ** 2 > 1.0
        thatch(m, H, -2.1, 2.1, -2.35, 2.55, cell=.24, thick=.10, row=.27, fringe=0, skip=out, rimin=0, under=0, straw=(.52, .68))
        n = 46; a = np.linspace(0, TAU, n + 1); rim = np.array([(sin(q) * 2.08, 0, .1 + cos(q) * 2.38) for q in a]); rim[:, 1] = H(rim[:, 0], rim[:, 2]); m.add(tube(rim + [0, -.02, 0], .15, 7, caps=False), "thatch", "#83704c"); o = np.c_[np.sin(a), 0 * a, np.cos(a)]; p = np.repeat(rim + o * .10, 2, 0) + rng.normal(0, .05, (2 * n + 2, 3)); o = np.repeat(o, 2, 0); D = o * .4 + [0, -1, 0]; m.add(straws(p, D / np.linalg.norm(D, axis=1, keepdims=True), o, rng.uniform(.2, .34, len(p)), rng.uniform(.2, .3, len(p)), lift=.03), "thatch", "#93804f", group="near", shade=False)
        m.add(disc(1.95, 24, 8.06), "wood", "#5a4430"); m.add(prism([(-1.05, 0), (1.05, 0), (.85, .75), (.45, 1.28), (0, 1.5), (-.45, 1.28), (-.85, .75)], .12, .02).rot(-7, 0, 0).move(0, 8.02, 2.12), "paint", CREAM); m.add(boards(1.5, .9, .03, 7, each=lambda i, x: (0, -.55 * abs(x) ** 1.4)).rot(-7, 0, 0).move(0, 8.62, 2.19), "paint", "#4d7f4a", vary=.06)
        m.add(tube([(0, 8.72, -.2), (0, 8.72, 2.45)], [.20, .17], 9), "wood", OAK); m.add(lathe([(.15, 0), (.26, 0), (.26, .06), (.15, .06)], 14).rot(90, 0, 0).move(0, 8.72, 2.20), "metal", IRON)
        # Tail beams to turn the cap with
        for s in (-1, 1): m.add(beam((s * .9, 8.25, -1.9), (s * .12, 3.75, -4.15), .13, .13, .02, seg=3), "wood", "#8a6c4c")
        m.add(beam((-1.5, 8.30, -1.55), (1.5, 8.30, -1.55), .14, .14, .02), "wood", "#8a6c4c"); m.add(beam((0, 8.4, -2.0), (0, 3.70, -4.2), .15, .15, .02, seg=3), "wood", "#8a6c4c"); m.add(lathe([(.30, 0), (.34, 0), (.34, .06), (.30, .06), (.30, 0)], 16).rot(68, 0, 0).move(0, 3.9, -4.15), "wood", OAK)
    with m.at(0, 8.72, 2.42, joint="sails"):
        m.add(ball((.26, .26, .20), 12, 8).move(0, 0, .14), "metal", IRON); m.add(ball(.09, 8, 5).move(0, 0, .36), "metal", GOLD, gloss=.7)
        for q in range(4):
            with m.at(rz=q * 90 + 12):
                m.add(beam((0, .05, .10), (0, 4.9, .10), .15, .13, .02, seg=3, taper=.55, up=(1, 0, 0)), "wood", "#9a7a56")
                x0, x1, y0, y1 = .10, 1.02, .95, 4.75; Z = lambda x, y: .16 - x * .20 * (1.25 - y / 5)
                for k in range(9): y = lerp(y0, y1, k / 8); m.add(rod((x0 - .24, y, Z(-.14, y)), (x1, y, Z(x1, y)), .045, .035, up=(0, 1, 0)), "paint", CREAM)
                for x in (.40, .72, x1): m.add(rod((x, y0, Z(x, y0) + .01), (x, y1, Z(x, y1) + .01), .04, .03, up=(1, 0, 0)), "paint", CREAM)
                m.add(rod((x0 - .24, y0, Z(-.14, y0)), (x0 - .24, y1, Z(-.14, y1)), .05, .035, up=(1, 0, 0)), "paint", CREAM)
                g = grid(lambda u, v: np.stack([lerp(x0, x1 - .03, u), lerp(y0 + .06, y1 - .06, v), Z(lerp(x0, x1, u), lerp(y0, y1, v)) - .035 - .05 * np.sin(u * pi) * np.abs(np.sin(v * pi * 4))], -1), 3, 12); m.add(g, "cloth", "#d8c49c", trans=.45, accent=1)
    for s in (-1, 1):
        with m.at(s * 1.25, 0, 3.45): hollyhock(m, 1.7)
    with m.at(-2.0, 0, 3.4, ry=24):
        for x, y, z, r in ((0, 0, 0, 10), (.62, 0, .12, -20), (.28, .40, .05, 40)): m.add(sack().rot(0, r, 0).move(x, y, z), "cloth", "#cdb890", vary=.06)
    m.circle(0, 0, 3.25, 0, 9); m.spot("door", 0, 0, 3.5, 0).spot("top", 0, 10.4, 0); m.warp(lambda p: np.stack([p[:, 0] + .05 * np.sin(p[:, 1] * .5) * smooth(0, 2, p[:, 1]), p[:, 1], p[:, 2]], 1)); m.build(near=.3, far=2.5)
def sack(h=.58, r=.27):
    P = lathe([(0, 0), (r * .85, .0), (r * 1.05, h * .22), (r, h * .55), (r * .55, h * .80), (r * .22, h * .87), (r * .42, h), (r * .30, h * 1.01), (0, h * .92)], 12, crease=70, wob=.05); a = P.v.copy(); P.v[:, 0] += .03 * np.sin(a[:, 1] * 9); P.v[:, 2] *= .82; return P

def farm():
    """A long low red farmhouse, 13 x 6 m, with a stork on the roof."""
    m = Build("farm", 5); X, Z = 6.5, 2.9; HX, HZ = 7.05, 3.55
    def H(x, z):
        main = 5.50 - .12 * np.cos(x * .35) + .04 * np.sin(x * 1.3) - .84 * (np.sqrt(z * z + .10) - .24); hip = 4.35 + 1.6 * (HX - .05 - np.abs(x)); d = np.maximum(.34 - np.abs(main - hip), 0) / .34; h = np.minimum(main, hip) - d * d * .34 * .25
        ex, ez = np.clip((np.abs(x) - (HX - .4)) / .4, 0, 1), np.clip((np.abs(z) - (HZ - .4)) / .4, 0, 1); p = np.stack([x, h * 0, z], -1).astype(np.float32); return h - .18 * ex ** 2.4 - .15 * ez ** 2.4 + .05 * noise(p, .7, 2) + .025 * noise(p, 2., 5)
    top = lambda x, z, d=.34: H(*np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))) - d
    thatch(m, H, -HX, HX, -HZ, HZ, cell=.30, thick=.40, row=.31, step=.24, width=(.24, .36), cols=("#6f6048", "#9f8a62")); ridgelogs(m, [(x, float(H(np.array(x), np.array(0.))) + .03, 0) for x in np.linspace(-6.0, 6.0, 7)], 15, H)
    W = [(-5.55, 1.0, -4.55, 1.95), (-3.55, 1.0, -2.55, 1.95), (1.35, 1.0, 2.35, 1.95), (3.2, 1.0, 4.2, 1.95)]; T = "#4a3a30"
    with m.at(0, 0, Z):
        wall(m, -X, X, lambda x: top(x, Z), W, color=RED, cell=.6); xs = (-6.4, -5.75, -4.35, -3.75, -2.35, -1.55, .55, 1.15, 2.55, 3.0, 4.4, 5.1, 6.4)
        timbers(m, [(-X, .42, -1.6, .42), (-.4, .42, 4.4, .42), (-X, 2.15, X, 2.15, .18)] + [(x, .4, x, 2.2, .17) for x in xs] + [(a, .92, b, .92, .13) for a, b in ((-5.7, -4.4), (-3.7, -2.4), (1.2, 2.5), (3.05, 4.35))] + [(-4.3, 1.3, -3.8, 1.3, .13), (.6, 1.3, 1.1, 1.3, .13), (-2.3, .5, -1.65, 2.0, .13)], color=T)
        for w in W:
            with m.at((w[0] + w[2]) / 2, w[1], 0): window(m, 1.0, .95, 2, 2)
        for x, c in ((-5.05, ("#efe6e0", "#e06a86")), (1.85, ("#e8c23a", "#e08a3a")), (3.7, ("#c8362e", "#e06a86"))):
            with m.at(x, .76, .03): flowerbox(m, 1.0, c, box="#4d7f4a")
        # Front door in two halves; the upper one stands open in summer
        with m.at(-.98, 0, .03):
            m.add(block(1.0, 2.0, .03, 0).move(0, 1.02, -.03), "inner", "#1c1410"); m.add(boards(.92, 1.02, .05, 5).move(0, .55, .02), "paint", "#4d7f4a", vary=.06); m.add(boards(.92, .92, .05, 5).rot(0, -58, 0).move(-.24, 1.55, .40), "paint", "#4d7f4a", vary=.06); m.add(block(.86, .10, .035, 0).move(0, .30, .06) + block(.86, .10, .035, 0).move(0, .86, .06), "paint", "#4d7f4a"); m.add(ball(.03, 7, 5).move(.36, .62, .07), "metal", GOLD)
        # Barn doors
        with m.at(5.75, 0, .03): m.add(boards(1.15, 1.85, .06, 6).move(0, .98, 0), "paint", "#4d7f4a", vary=.07); m.add(beam((-.5, .2, .05), (.5, 1.75, .05), .12, .04, 0, up=(1, 0, 0)) + block(1.1, .12, .04, 0).move(0, .2, .05) + block(1.1, .12, .04, 0).move(0, 1.75, .05), "paint", CREAM)
        plinth(m, -X, X, holes=[(-1.55, -.42), (5.1, 6.4)], big=(.45, .75))
    m.add(block(1.35, .15, .6, .04).move(-.98, .05, Z + .34), "stone", STONE)
    for s in (-1, 1):
        with m.at(s * X, 0, 0, ry=s * 90):
            wall(m, -Z, Z, lambda x: top(s * X, x), [(-.5, 1.0, .5, 1.95)], color=RED, cell=.6); timbers(m, [(-Z, .42, Z, .42), (-Z, 2.15, Z, 2.15, .18), (-1.5, 3.4, 1.5, 3.4, .15)] + [(x, .4, x, 2.2, .17) for x in (-2.8, -1.7, -.62, .62, 1.7, 2.8)] + [(x, 2.2, x, 3.35, .15) for x in (-1.35, 0, 1.35)] + [(-1.6, .5, -.72, 1.9, .13), (1.6, .5, .72, 1.9, .13)], color=T)
            with m.at(0, 1.0, 0): window(m, 1.0, .95, 2, 2)
            plinth(m, -Z, Z, big=(.45, .75))
    with m.at(0, 0, -Z, ry=180):
        wall(m, -X, X, lambda x: top(-x, -Z), [(-3.5, 1.0, -2.5, 1.95), (2.5, 1.0, 3.5, 1.95)], color=RED, cell=.7); timbers(m, [(-X, .42, X, .42), (-X, 2.15, X, 2.15, .18)] + [(x, .4, x, 2.2, .17) for x in (-6.4, -4.9, -3.62, -2.38, -.9, .9, 2.38, 3.62, 4.9, 6.4)] + [(-4.8, .5, -3.7, 2.0, .13), (4.8, .5, 3.7, 2.0, .13)], color=T); plinth(m, -X, X, big=(.5, .8))
        for x in (-3, 3):
            with m.at(x, 1.0, 0): window(m, 1.0, .95, 2, 2)
        with m.at(0, 0, .05): woodpile(m, 1.6, 1.1, .4)
    m.solid(0, Z + .28, .8, .2, 0, 1.1) if False else None
    # Chimney and the stork
    with m.at(1.9, 0, 0): m.add(boxuv(block(.72, 2.0, .60, .03, seg=2, wob=.01).move(0, 5.15, 0)), "plaster", WHITE); m.add(boxuv(block(.86, .12, .74, .025).move(0, 6.12, 0)), "brick", "#a9553c"); m.add(boxuv(block(.66, .16, .54, .02).move(0, 6.24, 0)), "brick", "#8e4a36"); m.spot("chimney", 0, 6.4, 0)
    y0 = float(H(np.array(-4.2), np.array(0.)))
    with m.at(-4.2, y0 + .15, 0):
        m.joint("stork", "root", (.10, .30, .05)); a = np.linspace(0, TAU, 15); 
        for k, (r, y) in enumerate(((.46, .0), (.60, .12), (.66, .26))): m.add(tube([(sin(q) * r, y + .02 * sin(q * 3 + k), cos(q) * r) for q in a], .085, 5, caps=False), "straw", "#8a6f48")
        m.add(disc(.6, 14, .20), "straw", "#7d6442"); sp = []
        for i in range(30): q = R(0, TAU); r = R(.5, .72); e = q + R(.9, 1.9); sp.append(tube([(sin(q) * r, R(.0, .30), cos(q) * r), (sin(e) * r * 1.08, R(.02, .34), cos(e) * r * 1.08)], .014, 3, caps=False))
        m.add(sp, "wood", "#6e5638", vary=.1, group="near"); m.add(ball((.055, .07, .055), 8, 6).move(-.18, .28, .16) + ball((.055, .07, .055), 8, 6).move(-.08, .27, .25), "plain", "#e9e2d0")
        with m.at(.10, .30, .05, ry=40, joint="stork"):
            p = m.clay("#e9e4da", 420, 60); p.add(S.ball((0, .52, -.02), (.12, .125, .20)), k=.02).add(S.tube([(0, .58, .12), (0, .72, .20), (0, .90, .16), (0, .99, .20)], [.065, .045, .036, .040]), k=.04).add(S.ball((0, 1.01, .22), .050), k=.02); q = m.clay("#2e2c34", 160, 44); q.add(S.ball((0, .54, -.19), (.105, .075, .16)), k=.02).add(S.limb((0, .52, -.26), (0, .47, -.42), .06, .025), k=.02)
            m.add(lathe([(.020, 0), (0, .26)], 6).rot(97, 0, 0).move(0, 1.005, .26), "plain", "#c8452e"); m.add(ball(.009, 5, 4).move(-.042, 1.022, .245) + ball(.009, 5, 4).move(.042, 1.022, .245), "plain", "#22202a"); m.add(tube([(.035, .45, -.02), (.035, .24, .02), (.035, .0, -.01)], .012, 4) + tube([(-.035, .45, -.02), (-.035, .30, .09), (-.030, .22, -.06)], .012, 4), "plain", "#c8452e")
        m.spot("stork", .1, .9, .1)
    for x, h in ((-6.1, 1.8), (-2.95, 1.6), (-2.75, 1.9), (2.8, 1.7), (4.72, 1.85)):
        with m.at(x, 0, Z + .22): hollyhock(m, h)
    with m.at(.35, 0, Z + .32): bench(m, 1.15, "#4d7f4a", back=False)
    with m.at(-2.0, 0, Z + .28): milkcan(m, .6)
    with m.at(2.78, 0, Z + .40): barrel(m, .30, .82)
    with m.at(-3.0, 0, Z + .45, ry=8): pot(m, .15, .22)
    m.solid(0, 0, X + .08, Z + .08, 0, 6); m.circle(2.78, Z + .4, .3, 0, .82); m.solid(.35, Z + .55, .58, .2, 0, .47); m.circle(-2.0, Z + .28, .17, 0, .6)
    m.warp(lambda p: np.stack([p[:, 0] + .03 * np.sin(p[:, 1] * .9), p[:, 1] + .06 * np.sin(p[:, 0] * .55 + .7) * smooth(.4, 2.4, p[:, 1]), p[:, 2] + .05 * np.sin(p[:, 1] * .8 + p[:, 0] * .4) * smooth(0, 1.2, p[:, 1])], 1))
    m.spot("door", -.98, .1, Z + .3).spot("barn", 5.75, 0, Z + .4).spot("yard", 0, 0, Z + 3.2, pi); m.build(near=.25, far=2.4)

def haybale():
    m = Build("haybale"); w = R(0, 9); prof = [(0, -.60), (.40, -.60), (.60, -.585), (.655, -.52), (.67, -.25), (.665, .25), (.655, .52), (.60, .585), (.40, .60), (0, .60)]; b = lathe(prof, 24, crease=60, wob=.012).rot(0, 0, 90); b.uvs(lambda v, uv: uv * [1, 1]); m.add(b.move(0, .645, 0), "straw", "#cfa548")
    for s in (-1, 1):   # the rolled-up ends
        P = [(s * .604, .645 + sin(a) * (.05 + .083 * a / TAU), cos(a) * (.05 + .083 * a / TAU)) for a in np.linspace(0, TAU * 6.4, 80)]; m.add(tube(P, .016, 3, caps=False), "straw", "#e0bc66", shade=False)
    for x in (-.34, 0, .34): rope(m, [(x, .645 + cos(a) * .672, sin(a) * .672) for a in np.linspace(0, TAU, 25)], .009, 4, color="#5b8fb0")
    n = 60; a = rng.uniform(0, TAU, n); x = rng.uniform(-.58, .58, n); N = np.c_[0 * a, np.cos(a), np.sin(a)]; m.add(straws(np.c_[x, .645 + np.cos(a) * .66, np.sin(a) * .66], np.c_[rng.normal(0, .5, n), -np.sin(a), np.cos(a)], N, rng.uniform(.10, .24, n), rng.uniform(.05, .10, n), lift=.07, tips=3), "straw", "#d8b050", group="near", shade=False)
    for q in (-.5, .5): turf(m, R(-.5, .5), q, .15, 8, .16, ("#a98a3c", "#e0c060"))
    m.solid(0, 0, .60, .56, 0, 1.26); m.spot("top", 0, 1.3, 0); m.build()

def scarecrow():
    """Turnip head, straw hands, patched jacket; the crow is his friend."""
    m = Build("scarecrow"); m.joint("body", "root", (0, .75, 0)).joint("armL", "body", (.20, 1.32, 0)).joint("armR", "body", (-.20, 1.32, 0)).joint("head", "body", (0, 1.50, 0)).joint("crow", "root", (0, 0, 0)); post(m, 1.2, .045, OAK); turf(m, .08, .06, .12, 8, .22); turf(m, -.1, 0, .12, 8, .2); J = "#5a7fa8"
    p = m.clay(J, 900, 70, "cloth", joint="body"); p.add(S.cone(.72, 1.42, .30, .17, squash=.72, round=.03), k=.04).add(S.limb((.12, 1.36, 0), (-.12, 1.36, 0), .115, .115), k=.06)
    for s, j in ((1, "armL"), (-1, "armR")): p.add(S.limb((s * .20, 1.34, 0), (s * .60, 1.30, .02), .085, .105), j, k=.05)
    p.ops = [(a, sh.bump(lambda q: noise(q, 3.2, 4), .022), j, k, c, f) for a, sh, j, k, c, f in p.ops]
    for x, y, c, r in ((.13, .98, "#d9a53a", 14), (-.14, 1.12, "#c8553a", -10), (.05, .84, "#7a9a5a", 6)): z = .72 * lerp(.30, .17, (y - .72) / .70) * sqrt(max(0, 1 - (x / lerp(.30, .17, (y - .72) / .70)) ** 2)); m.add(prism(rrect(.12, .12, .01, 1), .012, 0, back=False).rot(-10, degrees(atan2(x, .2)) * .6, r).move(x, y, z + .012), "cloth", c, joint="body")
    for y in (1.0, 1.14, 1.28): m.add(lathe([(0, 0), (.020, 0), (.020, .010), (0, .012)], 8).rot(80, 0, 0).move(0, y, .72 * lerp(.30, .17, (y - .72) / .70) + .008), "wood", "#c9a06a", joint="body")
    def tuft(at, d, n, L, j, w=.07): d = unit(d); a = rng.uniform(0, TAU, n); u = frame(d); D = d + (u[:, 1] * np.cos(a)[:, None] + u[:, 2] * np.sin(a)[:, None]) * .45; N = u[:, 1] * np.cos(a)[:, None] + u[:, 2] * np.sin(a)[:, None]; m.add(straws(np.array(at) + N * .02, D / np.linalg.norm(D, axis=1, keepdims=True), N, rng.uniform(.8, 1.2, n) * L, np.full(n, w), lift=.01, tips=4), "straw", "#d8b050", joint=j, shade=False)
    for s, j in ((1, "armL"), (-1, "armR")): tuft((s * .60, 1.30, .02), (s, -.12, .1), 14, .20, j)
    tuft((0, .76, 0), (0, -1, 0), 22, .24, "body", .10); tuft((0, 1.46, 0), (0, .25, 0), 14, .10, "body")
    m.add(tube([(sin(a) * .15, 1.455 + .02 * sin(a * 2), cos(a) * .12) for a in np.linspace(0, TAU, 14)], .035, 6, caps=False), "cloth", "#c8453a", joint="body"); m.add(prism([(-.04, 0), (.04, 0), (.07, -.24), (0, -.20), (-.05, -.25)], .02, .004).rot(-8, 0, 10).move(.05, 1.44, .15), "cloth", "#c8453a", joint="body")
    t = m.clay("#e2d3bc", 700, 60, "plain", tint=lambda v, n, c: mixc("#e6d9c2", "#a8587c", smooth(1.66, 1.86, v[:, 1] + .03 * noise(v.astype(np.float32), 4, 3)))); t.home = "head"; t.add(S.ball((0, 1.70, 0), (.20, .185, .19)), k=.03).add(S.limb((0, 1.56, 0), (0, 1.45, .0), .05, .012), k=.06)
    for s in (-1, 1): m.add(ball((.024, .032, .014), 8, 6).move(s * .075, 1.72, .176), "plain", "#2a2630", joint="head", gloss=.5); m.add(ball((.030, .018, .010), 7, 4).move(s * .115, 1.655, .152), "plain", "#d98a80", joint="head")
    m.add(lathe([(.026, 0), (.014, .08), (0, .15)], 7).rot(84, 0, 0).move(0, 1.69, .185), "plain", "#e07a2a", joint="head"); m.add(tube([(-.075, 1.638, .172), (-.03, 1.612, .186), (.03, 1.612, .186), (.080, 1.645, .170)], .008, 5, smooth=8), "plain", "#4a3530", joint="head")
    for i in range(3): x = (-.045, 0, .045)[i]; m.add(rod((x, 1.634, .184), (x, 1.600, .186), .006, .006), "plain", "#4a3530", joint="head")
    hat = lathe([(.36, 1.825), (.34, 1.835), (.17, 1.865), (.165, 1.89), (.145, 2.02), (.10, 2.07), (0, 2.075)], 18, crease=50, wob=.03); m.add(hat.rot(-5, 0, 7, about=(0, 1.85, 0)), "wicker", "#c9a052", joint="head"); m.add(lathe([(.172, 1.868), (.176, 1.90), (.164, 1.905)], 16).rot(-5, 0, 7, about=(0, 1.85, 0)), "cloth", "#c8453a", joint="head"); m.add(flowers([(.15, 1.905, .12), (.115, 1.90, .155)], [(.6, .2, .7)] * 2, .05, ("#f2d25a", "#efe6f4"), petals=7), "leaf", joint="head", shade=False)
    # The crow sits on an arm; its joint is at its feet
    with m.at(.44, 1.41, 0, ry=25):
        m.joint("crowbody", "armL", (0, 0, 0)); c = m.clay("#35343e", 300, 48); c.home = "crowbody"; c.add(S.ball((0, .085, 0), (.055, .060, .085)), k=.02).add(S.ball((0, .155, .055), .042), k=.02).add(S.limb((0, .08, -.06), (0, .06, -.17), .032, .014), k=.02); m.add(lathe([(.015, 0), (0, .055)], 6).rot(95, 0, 0).move(0, .15, .092), "plain", "#d9a53a", joint="crowbody"); m.add(ball(.009, 6, 4).move(-.032, .168, .078) + ball(.009, 6, 4).move(.032, .168, .078), "plain", "#efe6d2", joint="crowbody")
    m.circle(0, 0, .16, 0, 2); m.spot("face", 0, 1.7, .3, 0, "head").spot("crow", .44, 1.5, 0, 0, "armL"); m.build()

def beehive():
    """A straw skep on a little table under a roof, with a landing board. Spot door: bees."""
    m = Build("beehive"); 
    for x in (-.30, .30):
        for z in (-.22, .22): m.add(beam((x * 1.12, -.05, z * 1.12), (x, .52, z), .06, .06, .012, up=(1, 0, 0)), "paint", BLUE)
    m.add(block(.86, .05, .66, .012).move(0, .54, 0), "paint", BLUE); prof = lambda t: .295 * (1 - .10 * t) * sqrt(max(0, 1 - max(0, (t - .35) / .66) ** 2.4)); n = 9
    for i in range(n): t = i / n; m.add(tube([(sin(a) * prof(t), .60 + t * .56, cos(a) * prof(t)) for a in np.linspace(0, TAU, 19)], .036, 6, caps=False, uround=True), "rope", mixc("#c39a4a", "#dcb868", R()))
    m.add(ball((.09, .05, .09), 9, 5).move(0, 1.115, 0), "straw", "#cfa548"); m.add(disc(.058, 12).rot(90, 0, 0).move(0, .640, .327), "inner", "#1a100a"); m.add(prism([(-.12, 0), (.12, 0), (.09, .14), (-.09, .14)], .02, .004).rot(-80, 0, 0).move(0, .575, .30), "wood", "#b08a58")
    for s in (-1, 1): m.add(beam((s * .40, .56, -.27), (s * .40, 1.32, -.27), .05, .05, .01, up=(0, 0, 1)), "paint", BLUE); m.add(beam((s * .40, .56, .27), (s * .40, 1.20, .27), .05, .05, .01, up=(0, 0, 1)), "paint", BLUE); m.add(boards(1.02, .50, .025, 3, upright=False).rot(-90, 0, 0).rot(s * 28, 0, 0).move(0, 1.36, s * .20), "wood", "#9a6f48", vary=.1)
    m.add(block(1.04, .05, .07, .012).move(0, 1.475, 0), "wood", OAK)
    # One bee that has been painted on, three that have not
    for i, (x, y, z) in enumerate(((.20, .80, .42), (-.24, .98, .36), (.06, .60, .44))): m.add(ball((.020, .017, .028), 7, 5).move(x, y, z), "plain", lambda v, nn, z=z: np.where((np.floor((v[:, 2] - z) * 90) % 2 == 0)[:, None], colour("#e8b030"), colour("#2a2630")), shade=False); m.add(leaves([(x, y + .012, z)] * 2, [(1, .7, -.2), (-1, .7, -.2)], [(0, 1, 0)] * 2, .035, "petal"), "plain", "#e4eef2", trans=.6, shade=False)
    for x, z in ((.38, .3), (-.40, .26), (.36, -.3), (-.3, -.3)): turf(m, x, z, .12, 7, .22)
    P = np.array([(R(-.5, .5), R(.14, .28), pick((-1, 1)) * R(.30, .46)) for _ in range(12)]); m.add(flowers(P, np.tile([0, 1, .4], (12, 1)), rng.uniform(.03, .05, 12), ("#efe6f4", "#8a6ac0", "#f2d25a")), "leaf", trans=.4, flex=.02, group="near", shade=False); m.solid(0, 0, .46, .36, 0, 1.45); m.spot("door", 0, .64, .40); m.build()

def trough():
    """Hollowed-out log full of water, with a pump. pump 0..1: the handle."""
    m = Build("trough"); a = np.linspace(pi, TAU, 9); o = np.c_[np.cos(a) * .30, .40 + np.sin(a) * .34]; i_ = np.c_[np.cos(a) * .22, .40 + np.sin(a) * .24][::-1]; m.add(prism(np.r_[o, i_], 1.7, .012).rot(0, 90, 0), "bark", "#8a6a48"); 
    for s in (-1, 1): m.add(prism(o, .07, .010).rot(0, 90, 0).move(s * .82, 0, 0), "wood", "#b98d58"); m.add(rock(.30, .22, .62, 2, .1, .6).move(s * .55, .04, 0), "stone", STONE)
    m.add(grid(lambda u, v: np.stack([(u - .5) * 1.6, 0 * u + .35, (v - .5) * .425], -1), 6, 2), "water", "#3c6a72")
    with m.at(-.62, 0, -.48):
        m.joint("handle", "root", (0, 1.05, -.05)); m.add(lathe([(.10, 0), (.085, .05), (.060, .10), (.055, .80), (.075, .84), (.075, 1.02), (.05, 1.08), (.02, 1.14), (0, 1.16)], 12, crease=45), "paint", "#3f6f5a", gloss=.4); m.add(tube([(0, .80, .04), (0, .82, .20), (0, .78, .32), (0, .70, .345)], [.035, .032, .030, .034], 8, smooth=8), "paint", "#3f6f5a", gloss=.4); m.add(tube([(0, 1.05, -.05), (0, 1.12, -.18), (0, .95, -.42), (0, .70, -.52)], .018, 6, smooth=8), "metal", IRON, joint="handle"); m.spot("tap", 0, .68, .345)
    for x, z in ((.7, .35), (-.8, .3), (.2, -.36), (-.3, -.5)): turf(m, x, z, .12, 7, .2)
    m.solid(0, 0, .85, .30, 0, .42); m.circle(-.62, -.48, .10, 0, 1.1); m.spot("water", 0, .36, 0).spot("stand", 0, 0, .75, pi); m.build()

def henhouse():
    """A small red house on legs with a ladder. lid 0..1: look for eggs."""
    m = Build("henhouse"); W, D, Y = 1.35, 1.05, .55
    for x in (-.55, .55):
        for z in (-.40, .40): m.add(beam((x * 1.10, -.05, z * 1.10), (x, Y + .05, z), .08, .08, .014, up=(1, 0, 0)), "wood", OAK)
    m.add(block(W + .12, .06, D + .10, .012).move(0, Y, 0), "wood", OAK); hole = np.r_[[(.13, .06)], np.c_[np.cos(np.linspace(0, pi, 9)) * .13, .30 + np.sin(np.linspace(0, pi, 9)) * .13], [(-.13, .06)]]; f = [(-W / 2, 0), (W / 2, 0), (W / 2, .72), (0, 1.32), (-W / 2, .72)]
    m.add(prism(f, .04, .008, [hole - [.28, 0]]).move(0, Y + .03, D / 2), "paint", RED); m.add(prism(f, .04, .008).move(0, Y + .03, -D / 2), "paint", RED); m.add(block(W - .1, .8, .02, 0).move(0, Y + .43, D / 2 - .14), "inner", "#1a100a")
    for s in (-1, 1): m.add(boards(D, .72, .035, 7).rot(0, 90, 0).move(s * W / 2, Y + .39, 0), "paint", RED, vary=.06); m.add(rod((s * (W / 2 + .005), Y + .03, D / 2 + .02), (s * (W / 2 + .005), Y + .75, D / 2 + .02), .07, .05, up=(1, 0, 0), ends=True), "paint", CREAM); m.add(rod((s * (W / 2 + .01), Y + .74, D / 2 + .025), (0, Y + 1.36, D / 2 + .025), .07, .05, ends=True), "paint", CREAM)
    with m.at(.27, Y + .36, D / 2 + .02): window(m, .36, .34, 2, 2, casements=1, depth=-.01, rim=.05, bar=.02, sill=False)
    m.add(prism(heart(.16, 18), .015, 0, back=False).move(0, Y + 1.03, D / 2 + .024), "inner", "#1a100a"); m.joint("lid", "root", (0, Y + 1.44, 0))
    for s in (-1, 1):
        x0, y0, x1, y1 = 0, Y + 1.42, s * (W / 2 + .20), Y + .62
        for k in range(5): a, b = lerp(0, 1, k / 5), lerp(0, 1, (k + 1.25) / 5); m.add(beam((lerp(x0, x1, a), lerp(y0, y1, a) + .035, 0), (lerp(x0, x1, b), lerp(y0, y1, b), 0), .028, D + .34, 0, up=(0, 1, 0)), "wood", mixc("#8a6a4c", "#a88a68", R()), joint="lid" if s > 0 else "root", vary=.05)
    m.add(block(.10, .06, D + .36, .014).move(0, Y + 1.46, 0), "wood", OAK); L = [(-.28, Y + .02, D / 2 + .05), (-.42, .02, D / 2 + 1.02)]; m.add(beam(*L, .035, .28, .008), "wood", "#a8845c")
    for k in range(6): p = np.array(L[0]) + (np.array(L[1]) - L[0]) * (k + .7) / 6.6; m.add(block(.28, .025, .035, 0).rot(30, 0, 0).move(*(p + [0, .03, 0])), "wood", OAK)
    with m.at(.62, 0, .82, ry=-30): hen(m, "#e4d8c4")
    with m.at(-.95, 0, .55, ry=60): hen(m, "#b8683a", "hen2")
    for x, z in ((.6, .45), (-.65, .42), (.62, -.45), (-.6, -.45)): turf(m, x, z, .12, 7, .2)
    m.add(ball((.035, .045, .035), 8, 6).rot(0, 0, 70).move(.2, .03, 1.0) + ball((.035, .045, .035), 8, 6).rot(60, 0, 0).move(.12, .03, 1.07), "plain", "#ead9c0"); m.solid(0, 0, W / 2 + .08, D / 2 + .08, 0, 1.9); m.spot("door", -.28, Y + .3, D / 2 + .1).spot("eggs", .6, Y + .5, 0, pi / 2).spot("yard", .1, 0, 1.6, pi); m.build()
def hen(m, color="#e4d8c4", joint="hen"):
    m.joint(joint, "root", (0, .17, 0)); p = m.clay(color, 380, 52, tint=lambda v, n, c: c * (.88 + .12 * smooth(-.2, .5, noise(v.astype(np.float32), 9, 3)))[:, None]); p.home = joint; p.add(S.ball((0, .19, 0), (.095, .092, .13)), k=.02).add(S.limb((0, .22, .07), (0, .33, .105), .058, .040), k=.03).add(S.ball((0, .345, .115), .043), k=.02).add(S.limb((0, .23, -.09), (0, .34, -.19), .055, .028), k=.03)
    for s in (-1, 1): p.add(S.ball((s * .088, .20, -.02), (.020, .055, .085)), k=.012); m.add(tube([(s * .035, .12, .0), (s * .038, .01, .01), (s * .04, .008, .055)], .008, 4), "plain", "#e0a03a"); m.add(ball(.0075, 5, 4).move(s * .034, .358, .143), "plain", "#22202a", joint=joint)
    c = m.clay("#c8362e", 90, 28); c.home = joint; c.add(S.ball((0, .393, .125), (.010, .022, .016)), k=.008).add(S.ball((0, .390, .098), (.010, .020, .014)), k=.008).add(S.ball((0, .312, .155), (.009, .022, .010)), k=.006); m.add(lathe([(.013, 0), (0, .040)], 5).rot(96, 0, 0).move(0, .343, .152), "plain", "#e0a03a", joint=joint)

def cart():
    """A two-wheeled hay cart, shafts resting on the ground towards +z."""
    m = Build("cart"); m.joint("wheels", "root", (0, .52, -.25))
    for s in (-1, 1):
        with m.at(s * .66, .52, -.25, ry=90, joint="wheels"): wheel(m, .52, 10, .06, "#a8452f")
    m.add(tube([(-.70, .52, -.25), (.70, .52, -.25)], .035, 7), "metal", IRON, joint="wheels"); tilt = 9
    with m.at(0, .66, -.25, rx=tilt):
        m.add(boards(1.0, 1.75, .04, 6).rot(-90, 0, 0), "wood", "#a07a50", vary=.10)
        for s in (-1, 1):
            m.add(beam((s * .42, -.05, -1.0), (s * .36, -.05, 2.25), .08, .07, .014, seg=2), "wood", OAK); m.add(beam((s * .53, .36, -.92), (s * .53, .36, .92), .10, .03, .008), "paint", "#4b88b4"); m.add(beam((s * .53, .20, -.92), (s * .53, .20, .92), .10, .03, .008), "paint", "#4b88b4")
            for z in (-.85, 0, .85): m.add(beam((s * .50, -.02, z), (s * .56, .46, z), .06, .05, .010, up=(0, 0, 1)), "wood", OAK)
        m.add(beam((-.5, .30, -.90), (.5, .30, -.90), .26, .03, .008), "paint", "#4b88b4")
        def H(x, z): q = (x / .50) ** 2 + (z / .88) ** 2; return .62 * np.sqrt(np.clip(1 - q * .82, 0, 1)) + .05 * np.sin(x * 9 + z * 5)
        g = grid(lambda u, v: np.stack([(u - .5) * .98, H((u - .5) * .98, (v - .5) * 1.72), (v - .5) * 1.72], -1), 9, 14, size=(1, 1.7)).face(0, 1, 0); m.add(g, "straw", "#cfa548"); n = 60; x, z = rng.uniform(-.45, .45, n), rng.uniform(-.8, .8, n); d = np.c_[x * 2 + rng.normal(0, .5, n), np.full(n, -.4), z + rng.normal(0, .5, n)]; m.add(straws(np.c_[x, H(x, z) + .01, z], d / np.linalg.norm(d, axis=1, keepdims=True), np.tile([0, 1., 0], (n, 1)), rng.uniform(.16, .34, n), rng.uniform(.08, .14, n), lift=.07), "straw", "#dcb555", group="near", shade=False)
        m.add(tube([(.1, .3, .2), (.42, .95, -.55)], .016, 6), "wood", "#b98d58"); [m.add(tube([(.1, .3, .2), (.1 + k * .05, .22, .28), (.08 + k * .055, .05, .42)], .008, 4), "metal", IRON) for k in (-1, 0, 1)]
    m.add(beam((0, .60, -1.12), (0, .02, -1.0), .06, .05, .01, up=(1, 0, 0)), "wood", OAK); m.solid(0, -.25, .72, .95, 0, 1.0); m.spot("top", 0, 1.35, -.25); m.build()

ALL = dict(windmill=windmill, farm=farm, haybale=haybale, scarecrow=scarecrow, beehive=beehive, trough=trough, henhouse=henhouse, cart=cart)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
