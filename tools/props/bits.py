"""Things that turn up everywhere: windows, flower boxes, barrels, lanterns, wheels, ivy, small animals.

Each function adds to a Build at the current place (use `with m.at(x, y, z, ry=..)`), front towards +z.
"""
from build import *

GREENS = ("#3f6f2e", "#5b8a35", "#7ba23f")
def flowers(P, N, size, colours, petals=5, cup=.35, deep=.45, k=None):
    """Many flat little flowers at once: a wavy disc with a light middle."""
    P, N = np.atleast_2d(np.asarray(P, float)), np.atleast_2d(np.asarray(N, float)); n = len(P); size = np.broadcast_to(np.asarray(size, float), (n,)); N = N / np.linalg.norm(N, axis=1, keepdims=True)
    up = np.where(np.abs(N[:, 1:2]) > .9, [[1., 0, 0]], [[0, 1., 0]]); X = np.cross(up, N); X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(N, X); q = petals * 2; a = np.linspace(0, TAU, q, endpoint=False)[None] + rng.uniform(0, TAU, (n, 1)); r = np.where(np.arange(q) % 2 == 0, 1., .80)[None] * size[:, None]
    rim = P[:, None] + (X[:, None] * (np.cos(a) * r)[..., None] + Y[:, None] * (np.sin(a) * r)[..., None]) + N[:, None] * (cup * size)[:, None, None]; v = np.concatenate([P[:, None], rim], 1); nn = np.concatenate([N[:, None], N[:, None] * .8 + (rim - P[:, None]) / size[:, None, None] * .5], 1)
    cols = np.array([colour(c) for c in colours])[rng.integers(len(colours), size=n)]; c = np.concatenate([cols[:, None] * deep + np.array([.45, .32, .05]) * (1 - deep), np.repeat(cols[:, None], q, 1) * rng.uniform(.88, 1.1, (n, 1, 1))], 1)
    f = np.array([[0, 1 + i, 1 + (i + 1) % q] for i in range(q)]); F = (f[None] + np.arange(n)[:, None, None] * (q + 1)).reshape(-1, 3)
    return Mesh(v.reshape(-1, 3), nn.reshape(-1, 3) / np.linalg.norm(nn.reshape(-1, 3), axis=1, keepdims=True), F, c=np.clip(c, 0, 1).reshape(-1, 3), seed=np.repeat(rng.random(n), q + 1), uv=np.repeat(rng.random((n, 2)), q + 1, 0))
def around(n, r=1., flatten=1.):
    """n directions spread evenly over a sphere."""
    i = np.arange(n); y = 1 - 2 * (i + .5) / n; a = i * 2.399963; q = np.sqrt(1 - y * y); return np.c_[np.cos(a) * q, y * flatten, np.sin(a) * q] * r

def window(m, w, h, cols=2, rows=3, frame="#dcd6c8", curtain=.45, casements=2, sill=True, depth=.10, bar=.028, rim=.075, group="near"):
    """A window in a wall whose surface is z = 0; origin in the middle of its lower edge."""
    sd = R(); g = grid(lambda u, v: np.stack([(u - .5) * w, v * h, 0 * u - depth], -1), 1, 1); g.uvs(lambda v, uv: np.c_[v[:, 0] / (w / 2), v[:, 1] / h]); g.seed[:] = sd; m.add(g, "window", accent=curtain, gloss=.8)
    U = lambda a, b: (0, 1, 0) if abs(a[0] - b[0]) > abs(a[1] - b[1]) else (1, 0, 0)
    F = lambda a, b, k, z, d=.05: m.add(hide(beam((*a, z), (*b, z), k, d, .010, up=U(a, b), flat_ends=True), (0, 0, -1)), "paint", frame, vary=.05)
    S = lambda a, b, k, z, d: m.add(hide(rod((*a, z), (*b, z), k, d, up=U(a, b)), (0, 0, -1)), "paint", frame, vary=.05)
    for s in (-1, 1): F((s * w / 2, -.01), (s * w / 2, h + .01), rim, -.005, .11)
    F((-w / 2 - .035, h), (w / 2 + .035, h), rim, 0., .13); F((-w / 2, 0), (w / 2, 0), rim, -.005, .11); cw = w / casements
    for c in range(casements):
        x0 = -w / 2 + c * cw; x1 = x0 + cw
        for x in (x0 + .045, x1 - .045): S((x, .03), (x, h - .03), .05, -.045, .05)
        for y in (.055, h - .055): S((x0 + .03, y), (x1 - .03, y), .05, -.047, .05)
        for i in range(1, cols): x = lerp(x0 + .05, x1 - .05, i / cols); S((x, .05), (x, h - .05), bar, -.056, .03)
        for j in range(1, rows): y = lerp(.05, h - .05, j / rows); S((x0 + .05, y), (x1 - .05, y), bar, -.054, .03)
    if sill: m.add(block(w + .22, .05, .20, .014).rot(6, 0, 0).move(0, -.055, .05), "paint", frame, vary=.04)
def reveal(m, w, h, d=.12, color="#c9beaa"):
    """The inside faces of a hole in a wall."""
    for s in (-1, 1): m.add(grid(lambda u, v: np.stack([0 * u + s * w / 2, v * h, -u * d], -1), 1, 1), "plaster", color)
    m.add(grid(lambda u, v: np.stack([(u - .5) * w, 0 * u + h, -v * d], -1), 1, 1), "plaster", color)
def shutter(m, w, h, color, cut="heart"):
    """A boarded shutter with a small cut-out; origin in the middle of its lower edge."""
    n = 3; o = {"heart": heart(.15, 18), "star": star(5, .085, .04), "paw": ngon(12, .06)}[cut]
    for i in range(n): m.add(block(w / n - .010, h, .032, 0).move((i - 1) * w / n, h / 2, 0), "paint", color, vary=.12)
    for y in (.16, h - .16): m.add(block(w - .04, .075, .028, 0).move(0, y, .026), "paint", mixc(color, "#ffffff", .10), vary=.06)
    m.add(prism(o, .012, 0, back=False).move(0, h * .60, .022), "paint", mixc(color, "#0c1420", .72))
    for y in (.16, h - .16): m.add(block(.13, .026, .014, 0).move(-w / 2 + .05, y, .046), "metal", "#4a4850")
def flowerbox(m, w, colours=("#c8362e", "#d9493a", "#e06a86"), box="#4b88b4", plants=None):
    """Origin: middle of the back edge of its bottom."""
    m.add(block(w, .17, .20, .014).move(0, .085, .10), "paint", box); m.add(block(w + .05, .035, .245, .012).move(0, .175, .10), "paint", mixc(box, "#ffffff", .12)); n = plants or max(3, int(w / .17))
    P, D, N = [], [], []; FP, FN = [], []
    for i in range(n):
        x = (i + .5) / n * w - w / 2; 
        for _ in range(9):
            a, u = R(0, TAU), R(.25, 1); d = np.array([cos(a) * u, 1.05 - .75 * u, sin(a) * u * .8 + .25]); P.append([x + R(-.04, .04), .17, .10 + R(-.04, .04)] + d * R(.02, .10)); D.append(d); N.append([d[0] * .3, 1, d[2] * .3 + .4])
        for _ in range(4): a = R(0, TAU); p = np.array([x + cos(a) * R(0, .10), .17 + R(.13, .25), .12 + sin(a) * R(0, .10)]); FP.append(p); FN.append([cos(a) * .6, .7, sin(a) * .5 + .7])
    m.add(leaves(P, D, N, rng.uniform(.10, .17, len(P)), "round"), "leaf", lambda p, n: mixc(GREENS[0], GREENS[2], smooth(.15, .34, p[:, 1])), trans=.35, flex=.02, shade=False)
    m.add(flowers(FP, FN, rng.uniform(.035, .055, len(FP)), colours), "leaf", trans=.4, flex=.03, shade=False)
    TP = np.array([[R(-.46, .46) * w, .16, .21] for _ in range(int(w * 9))]); m.add(leaves(TP, np.c_[rng.uniform(-.3, .3, len(TP)), np.full(len(TP), -1.), np.full(len(TP), .35)], np.tile([0, .3, 1.], (len(TP), 1)), rng.uniform(.10, .20, len(TP)), "ivy"), "leaf", GREENS[1], trans=.35, flex=.02, shade=False)
def barrel(m, r=.30, h=.86, water=True, color="#8a5f38", hoops="#4c4a50", lid=False):
    n = 14; prof = lambda t: r * (.80 + .20 * sin(pi * t)); 
    for i in range(n):
        a = i / n * TAU; w = TAU / n; ys = np.linspace(0, 1, 5); v, nn, uv = [], [], []
        for t in ys:
            q = prof(t); s = (prof(min(1, t + .01)) - prof(max(0, t - .01))) / .02 / h
            for b, dr in ((-.5, -.012), (-.40, 0), (.40, 0), (.5, -.012)): c = a + b * w * .985; v.append([sin(c) * (q + dr), t * h, cos(c) * (q + dr)]); nn.append(unit([sin(c) + (b < -.45) * -.6 * cos(a) + (b > .45) * .6 * cos(a), -s, cos(c) + (b < -.45) * .6 * sin(a) + (b > .45) * -.6 * sin(a)])); uv.append([t * h, b * w * r])
        f = [t for j in range(4) for i2 in range(3) for q in [j * 4 + i2] for t in ([q, q + 1, q + 4], [q + 1, q + 5, q + 4])]; m.add(Mesh(v, nn, f, uv), "wood", color, vary=.12)
    for t in (.10, .30, .70, .90): q = prof(t) + .008; m.add(lathe([(q - .012, t * h - .022), (q + .004, t * h - .020), (q + .006, t * h + .020), (q - .010, t * h + .022)], 16), "metal", hoops)
    q = prof(1); top = h - (.0 if lid else .07); m.add(lathe([(q - .035, top - .03), (q - .035, h), (q - .006, h + .002)], 16), "wood", mixc(color, "#2a1c10", .3))
    if water: m.add(disc(q - .03, 18, h - .075), "water", "#35565a")
    else: m.add(disc(q - .03, 18, h - .035), "planks", mixc(color, "#ffffff", .05))
def lantern(m, s=1., lamp=0, frame="#35363e", ring=True):
    """Hangs from the origin, 0.42 m long."""
    with m.at(k=s):
        if ring: m.add(tube([(0, 0, 0), (.025, -.02, 0), (.025, -.05, 0), (0, -.065, 0), (-.025, -.05, 0), (-.025, -.02, 0), (0, 0, 0)], .006, 4), "metal", frame)
        m.add(lathe([(.010, -.06), (.045, -.085), (.055, -.10), (.125, -.155), (.120, -.172), (.02, -.170)][::-1], 6, crease=20), "metal", frame, gloss=.4)
        m.add(lathe([(.078, -.375), (.092, -.17)], 6, crease=20), "lamp", "#ffe9b8", accent=lamp / 15, gloss=.3); m.add(lathe([(.02, -.42), (.09, -.41), (.105, -.385), (.095, -.37), (.02, -.37)], 6, crease=20), "metal", frame, gloss=.4)
        for i in range(6): a = i / 6 * TAU; m.add(beam((sin(a) * .098, -.375, cos(a) * .098), (sin(a) * .108, -.165, cos(a) * .108), .014, .014, .003), "metal", frame)
        for y, r in ((-.27, .100),): m.add(lathe([(r, y - .007), (r + .008, y - .006), (r + .008, y + .006), (r, y + .007)], 6, crease=20), "metal", frame)
def bench(m, w=1.5, color="#4b88b4", back=True):
    for i, z in enumerate((.10, .24, .38)): m.add(block(w, .045, .125, .014, seg=2, wob=.003).move(0, .45, z), "paint", color, vary=.08)
    for s in (-1, 1):
        x = s * (w / 2 - .14); m.add(beam((x, 0, .40), (x, .43, .36), .07, .06, .012, up=(0, 0, 1)), "paint", color, vary=.06); m.add(beam((x, 0, .04), (x, .43 if not back else .92, .08 if not back else -.02), .07, .06, .012, up=(0, 0, 1)), "paint", color, vary=.06); m.add(beam((x, .40, .02), (x, .40, .42), .06, .05, .010), "paint", color)
        if back: m.add(beam((x, .62, .02), (x, .64, .40), .045, .06, .012), "paint", color); m.add(beam((x, .45, .37), (x, .63, .38), .05, .045, .010, up=(0, 0, 1)), "paint", color)
    if back:
        for y, z in ((.62, .03), (.80, .012)): m.add(block(w - .06, .11, .03, .010, seg=2, wob=.003).rot(-7, 0, 0).move(0, y, z), "paint", color, vary=.08)
def milkcan(m, h=.62, color="#a9adb0"):
    k = h / .62; m.add(lathe([(0, 0), (.15, 0), (.165, .02), (.165, .40), (.15, .44), (.085, .50), (.080, .545), (.105, .555), (.107, .575), (.095, .58), (.092, .62), (.04, .635), (0, .637)], 14, crease=50).scale(k), "metal", color, gloss=.45)
    for y in (.05, .36): m.add(lathe([(.164, y - .012), (.172, y), (.164, y + .012)], 14, crease=50).scale(k), "metal", color, gloss=.45)
    for s in (-1, 1): m.add(tube([(s * .105 * k, .54 * k, 0), (s * .17 * k, .55 * k, 0), (s * .18 * k, .47 * k, 0), (s * .15 * k, .41 * k, 0)], .010 * k, 5, smooth=7), "metal", color, gloss=.4)
def bucket(m, r=.15, h=.27, color="#9ba3a8", kind="metal", water=None, handle=0.):
    m.add(lathe([(0, .01), (r * .72, 0), (r * .76, .012), (r * .98, h - .02), (r * 1.04, h), (r * .97, h), (r * .74, .03), (0, .03)], 18, crease=40), kind, color, gloss=.4)
    m.add(lathe([(r * .86, h * .42), (r * .89, h * .45), (r * .87, h * .48)], 18), kind, mixc(color, "#000000", .15), gloss=.4)
    if water: m.add(disc(r * .90, 14, h * .82), "water" if water is True else "straw", "#3c6266" if water is True else water)
    a = radians(handle); P = [(cos(t) * r * 1.03, h - .02 + sin(t) * r * 1.0 * cos(a), sin(t) * r * sin(a)) for t in np.linspace(0, pi, 9)]; m.add(tube(P, .007, 4), "metal", "#55565c"); m.add(tube([P[3], P[4], P[5]], .014, 6), "wood", "#8a5f38")
def wheel(m, r=.5, spokes=10, w=.05, color="#8a5a34", iron="#4c4a50", hub=.09):
    """In the xy plane around the origin."""
    m.add(lathe([(r - .055, -w / 2), (r - .004, -w / 2), (r - .004, w / 2), (r - .055, w / 2), (r - .055, -w / 2)], 26, r=.008).rot(90, 0, 0), "wood", color); m.add(lathe([(r - .003, -w / 2 - .003), (r + .010, -w / 2), (r + .010, w / 2), (r - .003, w / 2 + .003)], 26).rot(90, 0, 0), "metal", iron)
    m.add(lathe([(0, -w * .9), (hub * .7, -w * .9), (hub, -w * .3), (hub, w * .3), (hub * .7, w * .9), (0, w * .95)], 12, r=.01).rot(90, 0, 0), "wood", mixc(color, "#2a1c10", .2)); m.add(ball(hub * .42, 8, 5).move(0, 0, w * .95), "metal", iron)
    for i in range(spokes): a = i / spokes * TAU; m.add(beam((sin(a) * hub * .8, cos(a) * hub * .8, 0), (sin(a) * (r - .04), cos(a) * (r - .04), 0), .034, .030, .008, taper=.8, up=(0, 0, 1)), "wood", color, vary=.08)
def bicycle(m, color="#c8433a"):
    """A sit-up-and-beg grandmother's bicycle along x, standing on y = 0, 1.65 m long."""
    A, B, r = (-.52, .33, 0), (.55, .33, 0), .33
    for i, (x, y, _) in enumerate((A, B)):
        with m.at(x, y, 0):
            m.add(tube([(cos(a) * r, sin(a) * r, 0) for a in np.linspace(0, TAU, 21)], .018, 5, caps=False), "plain", "#2c2b30", gloss=.2); m.add(tube([(cos(a) * (r - .022), sin(a) * (r - .022), 0) for a in np.linspace(0, TAU, 21)], .010, 3, caps=False), "metal", "#c9ccd0", gloss=.6)
            m.add(lathe([(0, -.045), (.022, -.04), (.022, .04), (0, .045)], 8).rot(90, 0, 0), "metal", "#b9bcc0", gloss=.6)
            for k in range(10): a = k / 10 * TAU; m.add(tube([(cos(a + .5) * .02, sin(a + .5) * .02, .02 * (-1) ** k), (cos(a) * (r - .02), sin(a) * (r - .02), 0)], .003, 3, caps=False), "metal", "#d3d6d8", shade=False)
            m.add(grid(lambda u, v: np.stack([np.cos(u * 2.7 + (.35 if i else .35)) * (r + .035), np.sin(u * 2.7 + .35) * (r + .035), (v - .5) * .055], -1) * [1, 1, 1], 12, 1), "paint", color, gloss=.5)
    S, C, H = (-.16, .30, 0), (-.27, .80, 0), (.40, .84, 0); T = lambda a, b, k=.016: m.add(tube([a, b], k, 7), "paint", color, gloss=.5)
    T(S, C); T(S, (.42, .70, 0), .018); m.add(tube([(-.20, .52, 0), (.0, .50, 0), (.42, .76, 0)], .016, 7, smooth=8), "paint", color, gloss=.5); T((.385, .92, 0), (.43, .62, 0), .02)
    for s in (-1, 1): m.add(tube([(.43, .62, s * .03), (.47, .50, s * .035), B[:2] + (s * .04,)], .011, 5, smooth=6), "paint", color, gloss=.5); m.add(tube([S, A[:2] + (s * .04,)], .010, 5), "paint", color, gloss=.5); m.add(tube([(-.245, .70, 0), A[:2] + (s * .04,)], .009, 5), "paint", color, gloss=.5)
    m.add(tube([(.385, .92, 0), (.36, 1.02, 0)], .012, 6), "metal", "#c9ccd0", gloss=.6)
    for s in (-1, 1): m.add(tube([(.36, 1.02, 0), (.38, 1.05, s * .12), (.30, 1.06, s * .25), (.16, 1.02, s * .27)], .011, 6, smooth=10), "metal", "#c9ccd0", gloss=.6); m.add(tube([(.23, 1.045, s * .265), (.13, 1.01, s * .272)], .018, 7), "plain", "#6b4226")
    m.add(lathe([(0, 0), (.09, .0), (.125, .025), (.10, .06), (0, .07)], 14, squash=.72).scale([1.25, 1, 1]).move(-.29, .87, 0), "plain", "#6b4226", gloss=.25); m.add(tube([C, (-.28, .88, 0)], .012, 6), "metal", "#c9ccd0")
    m.add(lathe([(0, -.012), (.075, -.012), (.08, 0), (.075, .012), (0, .012)], 14).rot(90, 0, 0).move(-.16, .30, .03), "metal", "#a9adb0", gloss=.5)
    for s, a in ((1, .7), (-1, .7 + pi)): p = (-.16 + cos(a) * .15, .30 + sin(a) * .15, s * .07); m.add(tube([(-.16, .30, s * .055), p], .009, 5), "metal", "#b9bcc0"); m.add(block(.09, .022, .07, .006).move(p[0], p[1], p[2] + s * .035), "plain", "#2c2b30")
    m.add(block(.30, .012, .13, .004).move(-.52, .72, 0), "metal", "#8a8d92"); m.add(tube([(-.60, .72, .05), (-.52, .36, .05)], .006, 4), "metal", "#8a8d92"); m.add(tube([(-.60, .72, -.05), (-.52, .36, -.05)], .006, 4), "metal", "#8a8d92")
    with m.at(.56, .80, 0): basket(m, .15, .20, w2=.18)
    with m.at(.46, .93, .06): m.add(ball(.035, 9, 6), "lamp", "#fff0c8", accent=0); m.add(lathe([(0, -.05), (.03, -.04), (.04, .005)], 10).rot(90, 0, 0), "metal", "#c9ccd0", gloss=.6)
def basket(m, r=.2, h=.2, w2=None, color="#b0803f", rim=True, handle=False, squash=.8, fill=None):
    r2 = w2 or r * 1.18; m.add(lathe([(0, .004), (r, 0), (lerp(r, r2, .5) * 1.04, h * .5), (r2, h), (r2 - .02, h), (r - .02, .02), (0, .02)], 20, squash=squash, crease=50), "wicker", color)
    if rim: m.add(tube([(sin(a) * r2, h, cos(a) * r2 * squash) for a in np.linspace(0, TAU, 19)], .014, 5, caps=False, uround=True), "rope", mixc(color, "#ffffff", .1))
    if handle: m.add(tube([(cos(a) * r2 * .96, h + sin(a) * r2 * 1.15, 0) for a in np.linspace(0, pi, 12)], .014, 6, uround=True), "rope", mixc(color, "#ffffff", .08))
    if fill: m.add(disc(r2 * .94, 14, h * .82, squash), fill[0], fill[1])
def pot(m, r=.13, h=.2, color="#b3603c", leaf=True, flower=("#e06a86", "#c8362e"), tall=.22, n=16, shape="round"):
    m.add(lathe([(0, 0), (r * .70, 0), (r * .92, h * .74), (r * 1.08, h * .75), (r * 1.10, h), (r * .95, h), (r * .9, h * .85), (0, h * .85)], 14, crease=40), "plaster", color)
    if not leaf: return
    d = around(n + 5)[: n] * [1, .9, 1]; d[:, 1] = np.abs(d[:, 1]) + .25; m.add(leaves(np.c_[d[:, 0] * r * .3, np.full(n, h), d[:, 2] * r * .3], d, np.c_[d[:, 0] * -.2, np.ones(n), d[:, 2] * -.2], rng.uniform(.7, 1.2, n) * tall, shape), "leaf", lambda p, q: mixc(GREENS[0], GREENS[2], smooth(h, h + tall, p[:, 1])), trans=.35, flex=.015, shade=False)
    if flower: k = max(4, n // 2); d = around(k * 2)[:k]; m.add(flowers(np.c_[d[:, 0] * tall * .6, h + tall * (.45 + .45 * np.abs(d[:, 1])), d[:, 2] * tall * .6], d + [0, .6, 0], rng.uniform(.18, .28, k) * tall, flower), "leaf", trans=.4, flex=.02, shade=False)
def hollyhock(m, h=1.9, colours=("#d8577c", "#e88aa6", "#b8274a"), n=11):
    """The flower of every Danish house wall."""
    lean = R(-.08, .08); P = [(lean * (t ** 2) + .02 * sin(t * 5), t * h, .02 * sin(t * 4)) for t in np.linspace(0, 1, 7)]; bend = lambda v: .07 * np.clip(v[:, 1] / h, 0, 1) ** 2; m.add(tube(P, [.016, .006], 5), "leaf", "#5c7d35", flex=bend, shade=False); q = curve(P, 40)
    p, N, sz = [], [], []
    for i in range(n): t = lerp(.36, .97, i / (n - 1)); a = i * 2.4 + R(-.5, .5); c = q[int(t * 39)]; d = np.array([cos(a) * .85, .25, abs(sin(a)) * .9 + .35]); p.append(c + d * lerp(.05, .015, t)); N.append(d); sz.append(lerp(.088, .026, ((t - .36) / .61) ** 1.3))
    m.add(flowers(p, N, sz, (pick(colours),), petals=5, cup=.5, deep=.35), "leaf", trans=.45, flex=bend, shade=False); L, D, NN, S_ = [], [], [], []
    for i in range(13): t = R(.02, .60) ** 1.2; a = i * 2.4; c = q[int(t * 39)]; d = np.array([cos(a), .30 - .5 * t, sin(a)]); L.append(c); D.append(d); NN.append([d[0] * .2, 1, d[2] * .2 + .2]); S_.append(lerp(.27, .11, t))
    m.add(leaves(L, D, NN, S_, "round", droop=.35), "leaf", lambda v, n: mixc("#436f2f", "#77993f", smooth(0, h * .6, v[:, 1])), trans=.35, flex=bend, shade=False)
def ivy(m, P, N, size=(.09, .16), color=("#2f5a2c", "#5c8a38"), down=(0, -1, 0)):
    """Leaves on a surface: points and outward normals."""
    P, N = np.asarray(P, float), np.asarray(N, float); k = len(P); D = np.tile(np.array(down, float), (k, 1)) + rng.normal(0, .55, (k, 3)) + N * .25
    L = leaves(P + N * rng.uniform(.01, .07, (k, 1)), D, N + rng.normal(0, .25, (k, 3)), rng.uniform(*size, k), "ivy"); L.c = mixc(color[0], color[1], L.seed); m.add(L, "leaf", trans=.3, flex=.012, shade=False, group="near")
def paw(s=1.):
    """Outlines of a paw print, about s wide."""
    pad = np.array([(0, -.30), (.17, -.33), (.27, -.24), (.24, -.08), (.12, .06), (0, .10), (-.12, .06), (-.24, -.08), (-.27, -.24), (-.17, -.33)]); toes = [(ngon(8, .085, 0, 1.35) + c) for c in ((-.33, .03), (-.125, .24), (.125, .24), (.33, .03))]; return [curve(pad, 14, True) * s] + [t * s for t in toes]
def rope(m, pts, r=.012, sides=6, n=0, color="#b99a66", **o): m.add(tube(pts, r, sides, smooth=n, uround=True), "rope", color, **o)

# --- Walls -----------------------------------------------------------------------------------
def cuts(a, b, marks, cell):
    """Grid lines from a to b that hit every mark, no further apart than cell."""
    k = sorted({a, b, *[x for x in marks if a < x < b]}); out = [a]
    for p, q in zip(k, k[1:]): n = max(1, ceil((q - p) / cell - 1e-6)); out += [lerp(p, q, (i + 1) / n) for i in range(n)]
    return np.array(out)
def wall(m, x0, x1, top, holes=(), cell=.36, bulge=.022, color="#d3c8b5", kind="plaster", rows=5, y0=0., **o):
    """A plastered wall in the plane z = 0, seen from +z. top: height or fn(x); holes: (x0, y0, x1, y1)."""
    T = top if callable(top) else (lambda x: 0 * x + top); xs = cuts(x0, x1, [h[i] for h in holes for i in (0, 2)], cell); low = min(float(np.min(T(xs))), max([h[3] for h in holes], default=1e9)) if holes else float(np.min(T(xs))); low = max(low, max([h[3] for h in holes if h[3] <= np.min(T(xs)) + 1e-6], default=y0 + .1)); ys = cuts(y0, low, [h[i] for h in holes for i in (1, 3)], cell)
    varied = np.ptp(T(xs)) > .05 or low < np.min(T(xs)) - .05; n0 = len(ys); K = rows if varied else 0; Y = np.stack([np.r_[ys, [lerp(low, t, (k + 1) / K) for k in range(K)]] for t in T(xs)]); XX = np.repeat(xs[:, None], Y.shape[1], 1); P = np.stack([XX, Y, XX * 0], -1); nx, ny = Y.shape
    s = R(0, 50); edge = np.ones_like(XX); 
    for h in holes: edge *= smooth(0, .3, np.maximum(np.maximum(h[0] - XX, XX - h[2]), np.maximum(h[1] - Y, Y - h[3])))
    P[..., 2] = noise(P.astype(np.float32), 1.1, s) * bulge * edge; f = []
    for i in range(nx - 1):
        for j in range(ny - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (Y[i, j] + Y[i, j + 1] + Y[i + 1, j] + Y[i + 1, j + 1]) / 4
            if any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes): continue
            a = i * ny + j; f += [[a, a + ny, a + 1], [a + 1, a + ny, a + ny + 1]]
    v = P.reshape(-1, 3); m.add(Mesh(v, None, f, v[:, :2] + s), kind, color, **o)
    for h in holes:
        if h[1] >= y0:
            with m.at((h[0] + h[2]) / 2, h[1], 0): reveal(m, h[2] - h[0], h[3] - h[1], .14, mixc(color, "#8a7a60", .12))
def timbers(m, segs, w=.19, d=.10, color="#4b88b4", kind="paint", z=.018, wob=.012, vary=.07):
    """Half-timbering on the plane z = 0: (x0, y0, x1, y1[, width])."""
    for i, s in enumerate(segs):
        a, b = np.array(s[:2], float), np.array(s[2:4], float); L = np.linalg.norm(b - a); q = s[4] if len(s) > 4 else w * R(.92, 1.1); m.add(hide(beam((*a, z - d / 2 + R(.0, .012)), (*b, z - d / 2 + R(.0, .012)), q, d + .03, .022, seg=max(1, round(L / 1.2)), wob=wob * .6, up=(0, 1, 0) if abs(b[0] - a[0]) > abs(b[1] - a[1]) else (1, 0, 0), flat_ends=True), (0, 0, -1)), kind, color, vary=vary)
def plinth(m, x0, x1, h=.34, holes=(), color="#8d877d", d=.20, kind="mossy", big=(.36, .62)):
    """A row of field stones along the foot of a wall in the plane z = 0."""
    x = x0
    while x < x1 - .08:
        w = min(R(*big), x1 - x); 
        if x1 - x - w < .2: w = x1 - x
        c = x + w / 2
        if not any(a < c + w * .3 and c - w * .3 < b for a, b in holes): q = R(.88, 1.12); m.add(hide(rock(w * 1.04, h * q, d * R(.9, 1.2), 2, .10, .62).rot(R(-4, 4), R(-6, 6), R(-3, 3)).move(c, h * q / 2 - .02, R(-.01, .02)), (0, 0, -1), (0, -1, 0)), kind, mixc(color, pick(("#a59c8c", "#6f7680", "#94866f", "#7c7a78")), R(.1, .7)), vary=.10)
        x += w
def flags(m, pts, color="#a09786", h=.07, kind="stone"):
    """Flagstones lying in the ground: (x, z, width, depth)."""
    for x, z, w, d in pts: n = 7; a = np.sort(np.linspace(0, TAU, n, endpoint=False) + rng.uniform(-.25, .25, n)); q = np.c_[np.sin(a) * w / 2, np.cos(a) * d / 2] * rng.uniform(.86, 1.08, (n, 1)); m.add(prism(q, h, .018).rot(-90, 0, 0).move(x, h / 2 - .02, z), kind, mixc(color, pick(("#8a8b8e", "#b3a68e", "#87806f")), R(0, .8)), vary=.06)

# --- Thatch ----------------------------------------------------------------------------------
STRAW = ("#75654a", "#a48c5e")
def strawcolour(p, n=None, cols=STRAW): k = .5 + .5 * noise(p.astype(np.float32), .55, 4) + .25 * noise(p.astype(np.float32), 1.7, 9); return mixc(cols[0], cols[1], smooth(.05, .95, k))
def thatch(m, H, x0, x1, z0, z1, cell=.17, thick=.40, row=.29, step=.195, straw=(.62, .80), width=(.20, .30), lift=(.035, .080), fringe=1, cols=STRAW, near="near", under=.9, skip=None, rimin=1., edge=None):
    """A shaggy roof over the rectangle x0..x1, z0..z1. H(x, z): height of its surface. Courses follow the contour lines."""
    X = lambda p, n: strawcolour(p, n, cols); nx, nz = max(4, round((x1 - x0) / cell)), max(4, round((z1 - z0) / cell)); xs, zs = np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1); GX, GZ = np.meshgrid(xs, zs, indexing="ij"); GY = H(GX, GZ); P = np.stack([GX, GY, GZ], -1); e = .02
    grad = lambda x, z: ((H(x + e, z) - H(x - e, z)) / (2 * e), (H(x, z + e) - H(x, z - e)) / (2 * e))
    def nor(x, z): a, b = grad(x, z); n = np.stack([-a, np.ones_like(a), -b], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
    N0 = nor(GX, GZ); K = lambda i, j: i * (nz + 1) + j; cx, cz = (xs[:-1] + xs[1:]) / 2, (zs[:-1] + zs[1:]) / 2; A, B = grad(*np.meshgrid(cx, cz, indexing="ij")); reg = np.where(np.abs(B) >= np.abs(A) * .98, np.where(B < 0, 0, 1), np.where(A < 0, 2, 3)); hole = np.zeros_like(reg, bool) if skip is None else skip(*np.meshgrid(cx, cz, indexing="ij"))
    for q in range(4):
        f = [t for i in range(nx) for j in range(nz) if reg[i, j] == q and not hole[i, j] for t in ([K(i, j), K(i, j + 1), K(i + 1, j)], [K(i, j + 1), K(i + 1, j + 1), K(i + 1, j)])]
        if not f: continue
        u, inv = np.unique(np.array(f), return_inverse=True); v = P.reshape(-1, 3)[u]; a = v[:, 0] if q < 2 else v[:, 2]; m.add(Mesh(v, N0.reshape(-1, 3)[u], inv.reshape(-1, 3), np.c_[a + q * 13, -v[:, 1] * 1.28], seed=.1 * q), "thatch", X, trans=.05)
    edge = skip is None if edge is None else edge
    # The cut edge, rolling in underneath
    rim = [(i, 0) for i in range(nx + 1)] + [(nx, j) for j in range(1, nz + 1)] + [(i, nz) for i in range(nx - 1, -1, -1)] + [(0, j) for j in range(nz - 1, 0, -1)]; k = len(rim); out = []
    for i, j in rim: o = np.array([(i == nx) * 1. - (i == 0), 0, (j == nz) * 1. - (j == 0)]); out.append(o / np.linalg.norm(o))
    out = np.array(out); base = np.array([P[i, j] for i, j in rim]); prof = [(0, 0), (-.012, .25), (.05, .58), (.17, .86), (.36, 1.)]; rows = [base - out * a * rimin - [0, 1, 0] * np.array([b * thick]) for a, b in prof]; run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(base, axis=0, append=base[:1]), axis=1))]
    v = np.concatenate([np.r_[r, r[:1]] for r in rows]); f = [t for a in range(4) for i in range(k) for q in [a * (k + 1) + i] for t in ([q, q + 1, q + k + 1], [q + 1, q + k + 2, q + k + 1])]; E = Mesh(v, None, f, np.concatenate([np.c_[run, np.full(k + 1, a * thick * .3)] for a in range(5)])); E.n *= 1 if np.sum(E.n[:k] * out) > 0 else -1; edge and m.add(E, "thatch", mixc(cols[0], cols[1], .25))
    if under: mx, mz = (x0 + x1) / 2, (z0 + z1) / 2; m.add(Mesh(np.stack([mx + (GX - mx) * (1 - .36 * rimin * 2 / (x1 - x0)), GY - thick, mz + (GZ - mz) * (1 - .36 * rimin * 2 / (z1 - z0))], -1).reshape(-1, 3), -N0.reshape(-1, 3), [t for i in range(nx) for j in range(nz) if min(i, nx - 1 - i) * cell < under or min(j, nz - 1 - j) * cell < under for t in ([K(i, j), K(i, j + 1), K(i + 1, j)], [K(i, j + 1), K(i + 1, j + 1), K(i + 1, j)])], np.c_[GX.ravel(), GZ.ravel()]), "thatch", mixc(cols[0], "#3a2c1c", .35))
    # Bundles in courses: walk down every column and stop at the contour lines
    pts = []; top = float(GY.max())
    for ax in (0, 1):
        lo, hi, a0, a1 = (z0, z1, x0, x1) if ax == 0 else (x0, x1, z0, z1); fine = np.linspace(lo, hi, 240)
        for c in np.arange(a0 + .05, a1 - .04, step):
            h = H(np.full(240, c), fine) if ax == 0 else H(fine, np.full(240, c)); y = (top - h) / row + R(-.12, .12); w = np.floor(y); 
            for i in np.flatnonzero(np.diff(w)): s = fine[i] + R(-.03, .03); pts.append((c + R(-.05, .05), s, 0) if ax == 0 else (s, c + R(-.05, .05), 1))
    C = np.array(pts); x, z = C[:, 0], C[:, 1]; a, b = grad(x, z); keep = (np.where(np.abs(b) >= np.abs(a) * .98, 0, 1) == C[:, 2]) & (x > x0 + .04) & (x < x1 - .04) & (z > z0 + .06) & (z < z1 - .06)
    if skip is not None: keep &= ~skip(x, z)
    x, z, a, b = x[keep], z[keep], a[keep], b[keep]; n = nor(x, z); d = np.stack([-a, -(a * a + b * b), -b], -1); d /= np.linalg.norm(d, axis=1, keepdims=True); q = len(x)
    m.add(straws(np.stack([x, H(x, z) + .004, z], -1), d, n, rng.uniform(*straw, q), rng.uniform(*width, q), lift=rng.uniform(*lift, q)), "thatch", X, trans=.12, group=near, shade=False, ao=.8)
    p, o = [], []; k0 = thick / .4
    for t, (i, j) in enumerate(rim if edge else ()):
        for _ in range(fringe): p.append(P[i, j] + [R(-.5, .5) * cell * abs(out[t][2]), -R(.02, .26) * k0, R(-.5, .5) * cell * abs(out[t][0])] - out[t] * .03); o.append(out[t])
    if p: p, o = np.array(p), np.array(o); D = o * .45 + [0, -1, 0]; m.add(straws(p, D / np.linalg.norm(D, axis=1, keepdims=True), o, rng.uniform(.16, .28, len(p)) * k0, rng.uniform(.18, .27, len(p)), lift=.03), "thatch", mixc(cols[0], cols[1], .45), group=near, shade=False)
    return H, nor
def ridgelogs(m, pts, n, H, L=.60, w=.075, color="#6d5a45", up=.13, over=.30, roll=.13):
    """Kragetraeer: crossed oak pegs riding on the straw of the ridge (along x), and the straw roll under them."""
    P = curve(pts, 26); m.add(tube(P, roll, 8, squash=.62), "thatch", mixc(STRAW[0], "#4a3e2c", .25)); Q = curve(pts, n * 2 + 1)[1::2]
    for c in Q:
        x = c[0] + R(-.05, .05); y = float(H(np.array(x), np.array(0.)))
        for sg in (-1, 1): z = L * R(.92, 1.1); e = np.array([x + .035 * sg, float(H(np.array(x), np.array(sg * z))) + .055, sg * z]); t = np.array([x + .035 * sg, y + up, 0]); d = unit(t - e); m.add(beam(e, t + d * over * R(.85, 1.15), w * R(.9, 1.15), w * R(.9, 1.1), .014, up=(1, 0, 0)), "wood", color, vary=.12)

# --- Small company -----------------------------------------------------------------------------
def pet_cat(m, color="#c98a4a", kind="plain", tris=420, light="#efe2cc", asleep=False):
    """A cat sitting upright, .34 m, or curled up."""
    B, G, L, P = S.ball, S.limb, S.tube, None
    if asleep:
        p = m.clay(color, tris, 56, kind); p.add(B((0, .075, 0), (.17, .085, .12)), k=.03).add(B((.13, .085, .075), .062), k=.02).add(L([(-.14, .05, .04), (-.05, .035, .125), (.07, .035, .13)], [.030, .028, .020]), k=.01)
        for s in (-1, 1): p.add(G((.13 + s * .035, .125, .075), (.13 + s * .045, .165, .07), .024, .004), k=.008)
        p.paint(B((.16, .075, .115), .035), colour(light), .02); return
    p = m.clay(color, tris, 60, kind); p.add(B((0, .10, -.02), (.085, .11, .10)), k=.02).add(G((0, .12, .0), (0, .22, .045), .068, .052), k=.03).add(B((0, .275, .055), (.068, .058, .058)), k=.02).add(B((0, .258, .105), (.030, .022, .02)), k=.012)
    for s in (-1, 1): p.add(G((s * .036, .14, .06), (s * .036, .012, .085), .026, .021), k=.012).add(G((s * .040, .31, .05), (s * .052, .365, .045), .027, .004), k=.008)
    p.add(L([(-.05, .03, -.08), (.04, .025, -.13), (.13, .03, -.05), (.12, .035, .05)], [.022, .021, .019, .012]), k=.01); p.paint(B((0, .17, .085), (.045, .09, .04)), colour(light), .02).paint(B((0, .25, .115), .028), colour(light), .015)
    m.add(ball(.009, 6, 4).move(-.026, .285, .108) + ball(.009, 6, 4).move(.026, .285, .108) + ball(.008, 6, 4).move(0, .266, .126), "plain" if kind == "plain" else kind, "#2a2630", gloss=.6)
def pet_dog(m, color="#8f6038", kind="plain", tris=460, light="#efe2cc"):
    """A puppy that has waited for you since breakfast, .36 m."""
    B, G, L = S.ball, S.limb, S.tube; p = m.clay(color, tris, 60, kind); p.add(B((0, .11, -.03), (.095, .115, .11)), k=.02).add(G((0, .14, .0), (0, .23, .04), .078, .060), k=.03).add(B((0, .29, .055), (.082, .070, .072)), k=.02).add(B((0, .268, .125), (.040, .030, .040)), k=.015)
    for s in (-1, 1): p.add(G((s * .046, .15, .055), (s * .048, .015, .085), .030, .026), k=.012); p.add(L([(s * .068, .335, .04), (s * .112, .30, .045), (s * .115, .235, .06)], [.018, .030, .024]), k=.006, color=mixc(color, "#2a1c10", .4))
    p.add(G((0, .06, -.12), (.03, .15, -.19), .020, .010), k=.01); p.paint(B((0, .18, .085), (.05, .09, .05)), colour(light), .02).paint(B((0, .265, .15), .038), colour(light), .02)
    m.add(ball(.011, 6, 4).move(-.032, .302, .118) + ball(.011, 6, 4).move(.032, .302, .118) + ball(.015, 7, 5).move(0, .283, .163), kind, "#2a2630", gloss=.6)
def birdcage(m, r=.15, h=.30, bird="#e8b92e", kind="plain", wire="#c9a24a"):
    m.add(lathe([(0, 0), (r * 1.06, 0), (r * 1.06, .03), (0, .03)], 14), kind, wire)
    for i in range(10): a = i / 10 * TAU; m.add(tube([(sin(a) * r, .03, cos(a) * r), (sin(a) * r, h * .62, cos(a) * r), (sin(a) * r * .72, h * .88, cos(a) * r * .72), (0, h, 0)], .0045, 3, smooth=6, caps=False), kind, wire, shade=False)
    m.add(lathe([(r - .004, h * .60), (r + .006, h * .61), (r - .004, h * .62)], 14), kind, wire); m.add(tube([(cos(a) * .025, h + .025 + sin(a) * .025, 0) for a in np.linspace(0, TAU, 8)], .005, 4, caps=False), kind, wire); m.add(tube([(-r, h * .32, 0), (r, h * .32, 0)], .006, 4), kind, "#8a5f38")
    p = m.clay(bird, 150, 36, kind); p.add(S.ball((0, h * .32 + .045, 0), (.030, .036, .038)), k=.01).add(S.ball((0, h * .32 + .088, .012), .024), k=.012).add(S.limb((0, h * .32 + .04, -.03), (0, h * .32 + .0, -.085), .014, .006), k=.01); m.add(lathe([(.009, 0), (0, .022)], 6).rot(90, 0, 0).move(0, h * .32 + .086, .032), kind, "#e07a2a")
def fishbowl(m, r=.12, kind="plain"):
    m.add(lathe([(.05, 0), (r * .86, r * .35), (r, r * .9), (r * .9, r * 1.4), (r * .66, r * 1.66)], 14, r=.02), "glass", "#cfeaf2", group="glass", trans=.10); m.add(lathe([(0, .008), (.05, .008), (r * .82, r * .35), (r * .96, r * .9), (r * .93, r * 1.2), (0, r * 1.2)], 14), "glass", "#5fb6d6", group="glass", trans=.30)
    p = m.clay("#f0742a", 130, 34, kind); p.add(S.ball((0, r * .75, 0), (.040, .026, .018)), k=.01).add(S.limb((-.035, r * .75, 0), (-.068, r * .82, 0), .008, .014), k=.01).add(S.limb((-.035, r * .75, 0), (-.066, r * .64, 0), .008, .012), k=.01); m.add(ball(.006, 5, 4).move(.026, r * .79, .016), kind, "#2a2630")
def pet_rabbit(m, color="#d9d0c4", kind="plain", tris=360):
    B, G = S.ball, S.limb; p = m.clay(color, tris, 56, kind); p.add(B((0, .085, -.02), (.075, .085, .10)), k=.02).add(B((0, .175, .055), (.055, .052, .055)), k=.03).add(B((0, .06, -.115), .032), k=.01)
    for s in (-1, 1): p.add(G((s * .022, .21, .045), (s * .034, .32, .015), .016, .013), k=.01).add(B((s * .045, .02, .055), (.022, .018, .04)), k=.01)
    m.add(ball(.009, 6, 4).move(-.036, .187, .092) + ball(.009, 6, 4).move(.036, .187, .092) + ball(.008, 6, 4).move(0, .168, .112), kind, "#3a2630", gloss=.5)
def strands(x0, h, n=6, spread=.9, step=.12, wide=.11, y0=0., keep=None):
    """Where the leaves of a climber sit on the plane z = 0: shoots wander up from x0. Returns points and stems."""
    P, stems = [], []
    for i in range(n):
        x, y, a = x0 + R(-.12, .12), y0, R(-1, 1) * spread; H = h * R(.62, 1.); path = [(x, y, .012)]
        while y < H:
            a = a * .93 + R(-.22, .22); x += sin(a) * step; y += cos(a) * step
            if keep and not keep(x, y): a = -a; x += sin(a) * step * 1.6; continue
            path.append((x, y, .012)); k = 1 - .55 * (y - y0) / h
            for _ in range(2 if R() < .5 else 1): P.append((x + R(-1, 1) * wide * k, y + R(-.04, .04), 0))
        stems.append(path)
    return np.array(P), stems
def climber(m, x0, h, n=6, spread=.9, size=(.10, .17), colours=("#2f5a2c", "#5f8d3a"), blooms=None, bloom=.045, share=.16, **o):
    """Ivy, or roses when blooms (a list of colours) is given."""
    P, stems = strands(x0, h, n, spread, **o); ivy(m, P, np.tile([0, 0, 1.], (len(P), 1)), size, colours)
    for s in stems:
        if len(s) > 3: m.add(tube(s[::4], [.013, .004], 3, caps=False), "bark", "#5a4632", shade=False)
    if blooms: k = rng.random(len(P)) < share; q = P[k & (P[:, 1] > .35)]; m.add(flowers(q + [0, 0, .07], np.c_[rng.uniform(-.5, .5, len(q)), rng.uniform(-.1, .6, len(q)), np.ones(len(q))], rng.uniform(.7, 1.3, len(q)) * bloom, blooms, cup=.7), "leaf", trans=.4, flex=.01, shade=False, group="near")
def woodpile(m, w=1.6, h=.9, d=.45, r=.075):
    """Split logs stacked in the xy plane, ends towards +z."""
    y = r; k = 0
    while y < h:
        x = -w / 2 + r + (r if k % 2 else 0)
        while x < w / 2 - r * .5:
            q = r * R(.8, 1.12); half = R() < .45; a = np.linspace(0, pi if half else TAU, 6 if half else 8, endpoint=half); P = np.c_[np.cos(a) * q * 1.05, np.sin(a) * q - (q * .45 if half else 0)]; L = d * R(.88, 1.05); s = prism(P, L, 0, back=False).rot(0, 0, R(0, 360)).move(x, y, d / 2 + R(-.03, .03)); f = np.abs(s.n[:, 2]) > .7
            s.c = np.where(f[:, None], mixc("#b98d58", "#d0a870", R()), mixc("#5f4a36", "#7a624a", R())); m.add(s, "wood"); x += r * 2.02
        y += r * 1.74; k += 1
def kennel(m, name=True, color="#4b88b4"):
    """A small dog's house, .8 wide, .95 deep, door towards +z."""
    m.add(boards(.76, .62, .03, 5).move(0, .33, -.44), "paint", color, vary=.05)
    for s in (-1, 1): m.add(boards(.9, .60, .03, 6).rot(0, 90, 0).move(s * .38, .32, 0), "paint", color, vary=.05)
    a = np.linspace(0, pi, 9); hole = np.r_[[(.17, .04)], np.c_[np.cos(a) * .17, .32 + np.sin(a) * .17], [(-.17, .04)]]; m.add(prism([(-.38, .03), (.38, .03), (.38, .63), (0, .98), (-.38, .63)], .035, .006, [hole]).move(0, 0, .45), "paint", color); m.add(prism([(-.38, .6), (.38, .6), (0, .95)], .03, .006).move(0, 0, -.44), "paint", color)
    m.add(block(.72, .6, .02).move(0, .33, .30), "inner", "#1c1612")
    for s in (-1, 1): m.add(boards(1.12, .56, .03, 4, upright=False).rot(-90, 0, 0).rot(0, 0, s * -42.5).move(s * .215, .84, .02), "wood", "#8a6242", vary=.08)
    m.add(block(1.14, .05, .08).rot(0, 90, 0).move(0, 1.045, .02), "wood", "#6d4c32")
    for q in paw(.17): m.add(prism(q, .012, .003).move(0, .70, .474), "paint", "#efe6d2")

# --- Painted pictures instead of words ---------------------------------------------------------------
ICONS = ("beech", "sun", "shell", "mushroom", "mountain", "moon", "paw")
def icon(m, which, s=.2, t=.012, z=0., **o):
    """A small painted picture, s metres across, facing +z on the plane z."""
    A = lambda P, c, dz=0., k="paint": m.add(prism(np.asarray(P, float) * s, t + dz, 0, back=False).move(0, 0, z), k, c, **o)
    if which == "beech":
        q = np.linspace(0, 1, 11); w = .34 * np.sin(q * pi) ** .8 * (1 + .10 * (np.arange(11) % 2)); y = -.38 + .88 * q; A(np.r_[np.c_[w, y], np.c_[-w[::-1], y[::-1]][1:-1]], "#5f8f34"); A([(-.02, -.55), (.02, -.55), (.012, .44), (-.012, .44)], "#c9d890", .006)
        for y0 in (-.18, .0, .18):
            for g in (-1, 1): A([(0, y0 - .012), (g * .24, y0 + .13), (g * .24, y0 + .155), (0, y0 + .02)][::g], "#a8c068", .004)
    elif which == "sun": A(star(12, .50, .33), "#e8a02c"); A(ngon(18, .28), "#f6c945", .006)
    elif which == "shell":
        a = np.linspace(radians(-68), radians(68), 15); r = .60 + .035 * np.cos(np.linspace(0, 14 * pi, 15)); A(np.r_[[(-.10, -.40), (-.17, -.30)], np.c_[np.sin(a) * r, np.cos(a) * r * 1.02 - .28], [(.17, -.30), (.10, -.40)]], "#e08a76")
        for b in (-48, -24, 0, 24, 48): b = radians(b); d = np.array([sin(b), cos(b)]); n = np.array([d[1], -d[0]]) * .014; p, q = d * .10 + [0, -.28], d * .55 + [0, -.28]; A([p + n, q + n * 1.8, q - n * 1.8, p - n], "#f7d3c2", .006)
    elif which == "mushroom":
        A([(-.11, -.45), (.11, -.45), (.075, .05), (-.075, .05)], "#efe6d2"); a = np.linspace(0, pi, 14); A(np.r_[[(.47, -.04)], np.c_[np.cos(a) * .47, .02 + np.sin(a) * .45], [(-.47, -.04)]], "#c23b2c", .004)
        for x, y, r in ((-.2, .18, .075), (.08, .30, .085), (.25, .10, .06)): A(ngon(9, r) + [x, y], "#f6efe0", .010)
    elif which == "mountain": A([(-.52, -.38), (.52, -.38), (.26, .10), (.17, .0), (-.08, .46), (-.27, .12), (-.34, .16)], "#7f8794"); A([(-.08, .46), (.06, .19), (-.01, .23), (-.07, .14), (-.13, .22), (-.215, .21)], "#f4f4f2", .006); A([(.26, .10), (.33, -.03), (.25, .0), (.20, .035)], "#f4f4f2", .006)
    elif which == "moon": a = np.linspace(radians(40), radians(320), 18); b = np.linspace(radians(303), radians(57), 14); A(np.r_[np.c_[np.cos(a) * .46, np.sin(a) * .46], np.c_[np.cos(b) * .37 + .16, np.sin(b) * .37]] + [.06, 0], "#f2cf5a")
    elif which == "paw":
        for q in paw(1.25): A(q + [0, .03], "#a5583a")
    elif which == "star": A(star(5, .5, .22), "#f0b838")
    elif which == "fish": q = np.linspace(0, 1, 9); w = .22 * np.sin(q * pi) ** .7; A(np.r_[np.c_[-.30 + .72 * q, w], np.c_[-.30 + .72 * q[::-1], -w[::-1]][1:-1]], "#4a90b8"); A([(-.26, 0), (-.50, .20), (-.44, 0), (-.50, -.20)], "#4a90b8"); A(ngon(7, .03) + [.28, .05], "#22303c", .006)
    elif which == "ski":
        for g in (-1, 1): A(np.array([(-.52, -.30), (-.45, -.33), (.42, .22), (.52, .33), (.45, .32), (.37, .27)]) * [g, 1], "#c0402f" if g > 0 else "#3f7fae", .003 * g)
def bigicon(m, which, s, z=0., t=.012, **o):
    """The same on both sides of a board of half thickness z."""
    with m.at(): icon(m, which, s, t, z, **o)
    with m.at(ry=180): icon(m, which, s, t, z, **o)
def hug(field, pts, off=0., n=0, reach=1.):
    """Lay a line (a root, a rope) on the surface of a clay part: field = part.field. Points further off than reach stay put."""
    P = np.array(curve(pts, n) if n else pts, np.float32); e = .02; E = np.eye(3, dtype=np.float32) * e
    for _ in range(9):
        f = np.asarray(field(P)); g = np.stack([field(P + E[i]) - field(P - E[i]) for i in range(3)], 1); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6); step = np.where(np.abs(f) < reach, np.clip(f - off, -.25, .25), 0); P = P - g * step[:, None] * .8
    return P
def post(m, h, r=.06, color="#7a5b3e", lean=0., kind="wood", sides=7, foot=True, cap=True, x=0, z=0, seg=5, joint=None):
    """A round, slightly crooked post in the ground."""
    P = [(x + lean * (t ** 1.4) * h + R(-.012, .012) * (0 < t < 1), t * (h + .12) - .12, z + R(-.012, .012) * (0 < t < 1)) for t in np.linspace(0, 1, seg)]; m.add(tube(P, [r * 1.08, r, r * .94], sides), kind, color, joint=joint)
    if cap: m.add(ball((r * .96, r * .38, r * .96), sides, 3, bottom=pi / 2).move(*P[-1]), kind, mixc(color, "#ffffff", .10), joint=joint)
def turf(m, x, z, r=.14, n=7, h=.16, color=("#4f7a2c", "#93b04a")):
    """A tuft of grass where something stands in the ground."""
    a = rng.uniform(0, TAU, n); P = np.c_[x + np.cos(a) * r * rng.uniform(.5, 1, n), np.zeros(n), z + np.sin(a) * r * rng.uniform(.5, 1, n)]; D = np.c_[np.cos(a) * .35, np.ones(n), np.sin(a) * .35]; L = leaves(P, D, np.c_[np.cos(a), np.full(n, .3), np.sin(a)], rng.uniform(.7, 1.3, n) * h, "blade", droop=.25); L.c = mixc(color[0], color[1], smooth(0, h, L.v[:, 1])); L.n = L.n * .25 + [0, 1, 0]; L.n /= np.linalg.norm(L.n, axis=1, keepdims=True); m.add(L, "leaf", trans=.35, flex=.02, shade=False, ao=.5, group="near")
def stones(m, r, n, size=(.16, .24, .16), y=.04, color="#8d877d", kind="mossy", arc=360, a0=0):
    """A ring of stones around the origin."""
    for i in range(n): a = radians(a0 + arc * i / n); k = R(.85, 1.15); m.add(hide(rock(size[0] * k, size[1] * R(.85, 1.15), size[2] * k, 2, .10, .6), (0, -1, 0)).rot(0, degrees(a) + R(-12, 12), 0).move(sin(a) * r, y, cos(a) * r), kind, mixc(color, pick(("#a59c8c", "#6f7680", "#94866f")), R(.1, .7)), vary=.10)
