"""Storsugeren: a sooty grey factory on a rock in the sea that is secretly the biggest vacuum cleaner in the world.

Built as it sits on its rock (top of the rock y = 4, sea level y = 0), face towards +z. What only shows when it
stands up hangs ready where the joints begin: four telescopic legs straight down, the hose straight ahead.
Groups: base, near (small things), eyes and bag (always in colour), torn (after the bang), happy (afterwards).
Everything is moved by src/world/storsuger.js.
"""
from bits import *
LIGHT, BRICK, SLATE, DARK, IRON, CON, SOOT = "#74788c", "#585c70", "#4f5468", "#393b4a", "#323443", "#8d91a3", "#20202b"
Y0 = 4.0; HIP = (7.6, 4.6, 5.0); T = 8.0; LAP = .8; STEP = 2.6; MOUTH = (0, 7.3, 9.6); END = MOUTH[2] + 8 * STEP
N3 = lambda p, s, k: noise(np.asarray(p, np.float32), s, k)
def grime(c, dark=SOOT, k=.55, up=0.):
    """Soot in streaks, washed down by eighty years of rain."""
    def fn(p, n):
        q = np.asarray(p, float); a = N3(q * [1, .16, 1], 1.1, 3) * .5 + N3(q, .28, 8) * .6; t = smooth(.0, 1.0, .30 + a * .8 + up * smooth(9, 25, q[:, 1])) * k
        return mixc(mixc(c, "#b4b6c4", .14 * smooth(-.2, .8, N3(q, .5, 5))), dark, t)
    return fn
def panel(m, a, u, v, nu, nv, kind, color, **o):
    """A flat wall: corner a, edges u and v (vectors); looks along u x v."""
    a, u, v = (np.array(x, float) for x in (a, u, v)); n = unit(np.cross(u, v)); g = grid(lambda s, t: a + s[..., None] * u + t[..., None] * v, nu, nv, size=(np.linalg.norm(u), np.linalg.norm(v)), look=tuple(n)); m.add(g, kind, color, **o)
def win(m, w, h, cols=2, rows=3, arch=True, near="near", glow=0.):
    """A small factory window on a wall z = 0; origin in the middle of its lower edge."""
    sd = R(); g = grid(lambda u, v: np.stack([(u - .5) * w, v * h, 0 * u + .03], -1), 1, 1); g.uvs(lambda p, uv: np.c_[p[:, 0] / (w / 2), p[:, 1] / h]); g.seed[:] = sd; m.add(g, "window", accent=0, gloss=.8)
    m.add(stick(w + .34, .20, .20, True).move(0, h + .10, .10), "stone", CON); m.add(stick(w + .30, .12, .26, True).move(0, -.06, .12), "stone", CON)
    for s in (-1, 1): m.add(rod((s * w / 2, 0, .06), (s * w / 2, h, .06), .10, .12, up=(1, 0, 0)), "paint", IRON)
    for i in range(1, cols): x = (i / cols - .5) * w; m.add(rod((x, 0, .055), (x, h, .055), .055, .05, up=(1, 0, 0)), "paint", IRON, group=near, shade=False)
    for j in range(1, rows): y = j / rows * h; m.add(rod((-w / 2, y, .055), (w / 2, y, .055), .055, .05), "paint", IRON, group=near, shade=False)
def bolts(m, n, r, size, color="#8d8f9a", a0=0., group="near", **o):
    for i in range(n): a = a0 + i / n * TAU; m.add(ball((size, size * .7, size), 6, 3, bottom=pi / 2).rot(90, 0, 0).move(sin(a) * r, cos(a) * r, 0), "metal", color, group=group, shade=False, **o)
def ring(R0, r, n=28, k=8, z=0.): return tube([(sin(a) * R0, cos(a) * R0, z) for a in np.linspace(0, TAU, n + 1)], r, k, caps=False)
def rail(m, pts, h=1.0, gap=1.1, r=.035, color=IRON, mid=1):
    """Iron railing along points."""
    P = [np.array(p, float) for p in pts]
    for k in range(1, mid + 2): m.add(tube([p + [0, h * k / (mid + 1), 0] for p in P], r * (1.3 if k == mid + 1 else .8), 5), "metal", color, group="near", shade=False)
    for a, b in zip(P, P[1:]):
        n = max(1, round(np.linalg.norm(b - a) / gap)); [m.add(rod(lerp(a, b, i / n), lerp(a, b, i / n) + [0, h, 0], r * 1.5, r * 1.5, up=(1, 0, 0)), "metal", color, group="near", shade=False) for i in range(n + 1)]
def ladder(m, a, b, w=.5, out=(0, 0, 1), color=IRON):
    a, b, o = np.array(a, float), np.array(b, float), unit(out); s = unit(np.cross(b - a, o)) * w / 2; n = int(np.linalg.norm(b - a) / .42)
    for k in (-1, 1): m.add(rod(a + s * k + o * .2, b + s * k + o * .2, .06, .05), "metal", color, group="near", shade=False)
    for i in range(n): p = lerp(a, b, (i + .5) / n) + o * .2; m.add(rod(p - s, p + s, .04, .04), "metal", color, group="near", shade=False)

def hall(m):
    """The factory: brick hall with a saw-tooth roof."""
    W, B, F, H = 11., -8., 7., 12.4; br = grime(BRICK)
    for s in (-1, 1): panel(m, (s * 7.95 - 3.05, Y0, F), (6.1, 0, 0), (0, H - Y0, 0), 5, 7, "brick", br); panel(m, (s * W, Y0, F if s > 0 else B), (0, 0, -(F - B) * s), (0, H - Y0, 0), 12, 7, "brick", br)
    panel(m, (W, Y0, B), (-2 * W, 0, 0), (0, H - Y0, 0), 16, 7, "brick", br); panel(m, (-W, Y0, B), (2 * W, 0, 0), (0, 0, F - B), 10, 7, "metal", DARK); m.add(block(2 * W + .7, .55, F - B + .7, .10).move(0, Y0 + .1, (F + B) / 2), "stone", grime(SLATE))
    for x, z, n in [(s * x, F, (0, 1)) for s in (-1, 1) for x in (5.2, 7.95, 10.75)] + [(s * W, z, (s, 0)) for s in (-1, 1) for z in (6.75, 3.1, -4.1, -7.75)] + [(x, B, (0, -1)) for x in (-10.75, -5.4, 0, 5.4, 10.75)]:
        w = (.50, H - Y0, .34) if n[1] else (.34, H - Y0, .50); m.add(block(*w, .05).move(x + n[0] * .1, (H + Y0) / 2, z + n[1] * .1), "brick", grime(LIGHT))
    for y, h, o in ((5.0, .28, .16), (H - .05, .50, .34)): [m.add(block(6.3, h, .3 + o, .05).move(s * 7.95, y, F + o / 2 - .1), "stone", grime(CON, k=.4)) for s in (-1, 1)]; [m.add(block(.3 + o, h, F - B + .5, .05).move(s * (W + o / 2 - .1), y, (F + B) / 2), "stone", grime(CON, k=.4)) for s in (-1, 1)]; m.add(block(2 * W + .5, h, .3 + o, .05).move(0, y, B - o / 2 + .1), "stone", grime(CON, k=.4))
    # Windows in rows, all of them awake at night
    for s in (-1, 1):
        for x in (6.55, 9.35):
            for y in (5.75, 8.35):
                for d in (-.62, .62): 
                    with m.at(s * x + d, y, F): win(m, .86, 1.75)
        for z in (4.95, -5.95):
            for y in (5.75, 8.7):
                for d in (-.68, .68):
                    with m.at(s * W, y, z + d, ry=90 * s): win(m, .90, 1.8)
        for z in (1.6, .3, -1.0, -2.3):
            with m.at(s * W, 5.55, z, ry=90 * s): win(m, .78, 1.35, rows=2)
    for x in (-8.6, -7.4, -3.3, -2.1, 2.1, 3.3, 7.4, 8.6):
        with m.at(x, 8.7, B, ry=180): win(m, .9, 1.9)
    # Saw teeth: glass to the left, slates to the right
    n = 5; w = 2 * W / n; h = 2.9
    for i in range(n):
        x = -W + i * w
        for z, k in ((F, 1), (B, -1)): m.add(Mesh([(x, H, z), (x + w, H, z), (x, H + h, z), (x + w / 2, H + h / 2, z), (x, H + h / 2, z), (x + w / 2, H, z)], np.tile([0, 0, k], (6, 1)), [[0, 5, 4], [5, 1, 3], [5, 3, 4], [4, 3, 2]], [(x, H), (x + w, H), (x, H + h), (x + w / 2, H + h / 2), (x, H + h / 2), (x + w / 2, H)]), "brick", br)
        panel(m, (x, H + h, B), (0, 0, F - B), (w, -h, 0), 8, 4, "tile", grime("#6b6d79", k=.4)); m.add(beam((x, H + h + .05, B - .15), (x, H + h + .05, F + .15), .26, .34, .06), "metal", SLATE); [m.add(beam((x, H + h - .02, z), (x + w, H + .04, z), .20, .22, .04), "stone", CON) for z in (F + .02, B - .02)]
        for k in range(5): 
            with m.at(x, H + .45, B + 1.5 + k * 3.0, ry=-90): g = grid(lambda u, v: np.stack([(u - .5) * 2.6, v * 2.0, 0 * u + .03], -1), 1, 1); g.uvs(lambda p, uv: np.c_[p[:, 0] / 1.3, p[:, 1] / 2.0]); m.add(g, "window", gloss=.8); [m.add(rod((q, 0, .06), (q, 2.0, .06), .07, .06, up=(1, 0, 0)), "paint", IRON, group="near", shade=False) for q in (-.65, 0, .65)]; m.add(stick(2.75, .16, .16).move(0, 0, .06), "stone", CON); m.add(rod((-1.4, -.2, .06), (-1.4, 2.3, .06), .22, .18, up=(1, 0, 0)), "paint", IRON)
    # A dial that tells how much he has eaten, and the big round button every vacuum cleaner has
    for s in (-1, 1):
        with m.at(s * 7.95, 11.05, F + .10): m.add(lathe([(1.02, 0), (1.02, .16), (.90, .24), (.86, .14)], 24, crease=30).rot(90, 0, 0), "metal", IRON, gloss=.5)
    with m.at(7.95, 11.05, F + .14):
        m.add(prism(ngon(24, .88), .06, 0, back=False), "plain", "#d8d3c8", gloss=.4); m.joint("needle", "body", (0, 0, .1))
        for i in range(11): a = radians(-130 + i * 26); m.add(rod((sin(a) * .62, cos(a) * .62, .04), (sin(a) * .78, cos(a) * .78, .04), .03, .05, up=(0, 0, 1)), "plain", DARK if i < 8 else "#8a2f2c", group="near", shade=False)
        m.add(prism([(-.05, -.18), (.05, -.18), (.014, .66), (-.014, .66)], .03, 0, back=False).move(0, 0, .08), "plain", "#26252d", joint="needle", shade=False); m.add(ball((.09, .05, .09), 8, 3, bottom=pi / 2).rot(90, 0, 0).move(0, 0, .08), "metal", IRON, joint="needle", shade=False)
    with m.at(-7.95, 11.05, F + .14): m.add(lathe([(.84, 0), (.84, .14), (.74, .22), (0, .24)], 24, crease=30).rot(90, 0, 0), "plain", "#77757c", gloss=.5); m.add(tube([(sin(a) * .38, cos(a) * .38, .26) for a in np.linspace(.6, TAU - .6, 17)], .062, 6) + tube([(0, .12, .26), (0, .52, .26)], .062, 6), "lamp", "#d8d3c8", accent=2 / 15, group="eyes", shade=False)
    # Big fans in the sides
    for s, j in ((1, "fanL"), (-1, "fanR")):
        with m.at(s * W, 9.75, -.35, ry=90 * s):
            m.joint(j, "body", (0, 0, .25)); m.add(lathe([(1.95, 0), (1.95, .55), (1.72, .62), (1.68, .05)], 26, crease=30).rot(90, 0, 0), "metal", grime(SLATE), gloss=.3); m.add(prism(ngon(24, 1.7), .04, 0, back=False), "inner", "#15151b")
            for i in range(6): a = i / 6 * TAU; m.add(grid(lambda u, v: np.stack([(u - .5) * (.42 + .5 * v), .22 + v * 1.38, .28 + (u - .5) * -.36], -1), 1, 2).face(0, 0, 1).rot(0, 0, degrees(a)), "metal", "#7c7f8c", joint=j, shade=False)
            m.add(ball((.30, .20, .30), 10, 4, bottom=pi / 2).rot(90, 0, 0).move(0, 0, .28), "metal", IRON, joint=j, shade=False); [m.add(rod((-1.7 * cos(a), -1.7 * sin(a), .60), (1.7 * cos(a), 1.7 * sin(a), .60), .05, .05, up=(0, 0, 1)), "metal", IRON, group="near", shade=False) for a in (0, .785, 1.571, 2.356)]; m.add(ring(.85, .03, 16, 4, .62), "metal", IRON, group="near", shade=False)
    # Pipes, a cyclone, downpipes: everything a factory needs to look busy
    for s in (-1, 1): m.add(tube([(s * 8.6, 13.2, 3.6), (s * 8.6, 14.9, 4.2), (s * 7.6, 15.0, 6.6), (s * 6.6, 12.6, 8.2), (s * 6.0, 9.7, 8.6), (s * 4.7, 8.8, 8.3)], .46, 10, smooth=18), "metal", grime("#8b8d99", k=.4), gloss=.3); [m.add(tube([(x, 4.4, z), (x, 12.0, z)], .11, 6), "metal", DARK) for x, z in ((s * 11.25, 5.0), (s * 11.25, -5.9))]
    with m.at(-12.9, 0, -4.4):
        m.add(lathe([(.42, 5.2), (.46, 6.0), (1.72, 8.4), (1.75, 14.2), (1.62, 14.6), (.7, 15.2), (.55, 15.9)], 18, crease=30), "metal", grime("#8f919b", k=.45), gloss=.35); [m.add(lathe([(1.78, y), (1.84, y + .05), (1.84, y + .22), (1.78, y + .27)], 18), "metal", IRON) for y in (8.5, 11.2, 13.8)]; m.add(tube([(0, 15.8, 0), (0, 17.0, .1), (1.2, 17.3, .3), (2.8, 16.3, .5), (3.4, 14.4, .6)], .52, 9, smooth=14), "metal", grime("#8b8d99", k=.4)); m.add(beam((1.5, 9.4, -.9), (2.2, 9.4, -.9), .3, .3), "metal", IRON); m.add(beam((1.5, 12.6, .9), (2.2, 12.6, .9), .3, .3), "metal", IRON)
        with m.at(0, 10.0, 1.74): m.add(ring(.34, .07, 14, 5), "metal", IRON); m.add(prism(ngon(14, .32), .02, 0, back=False), "window", gloss=.8)
        ladder(m, (-1.72, 8.2, 0), (-1.72, 14.4, 0), out=(-1, 0, 0))
    # Underneath: what the fish see
    for z in (-6.2, -2.4, 1.4, 5.2): m.add(stick(20.6, .5, .42).move(0, Y0 - .22, z), "metal", IRON)
    for x in (-4.4, 4.4): m.add(stick(.42, .7, 14.6).move(x, Y0 - .3, -.5), "metal", IRON)
    for x in (-1, 1):
        for z in (-1, 1): m.add(lathe([(1.5, 2.8), (2.1, 3.2), (2.25, 3.95), (2.25, 4.3)], 18, crease=25).move(x * HIP[0], 0, z * HIP[2]), "metal", SLATE, gloss=.3); m.add(tube([(x * 3.2, 3.9, z * 2.2), (x * 3.8, 3.1, z * 3.0), (x * 5.2, 3.3, z * 4.0), (x * 6.3, 4.0, z * 4.4)], .12, 5, smooth=9), "plain", SOOT)
    m.add(lathe([(1.2, 3.2), (2.4, 3.6), (2.5, 4.0)], 18, crease=25), "metal", DARK); m.add(disc(1.15, 16, 3.25).rot(180, 0, 0, about=(0, 3.25, 0)), "lamp", "#8a8c96", accent=4 / 15)

def face(m):
    """The tower in front: two round windows, a round gate, and a bridge on top for a man with a megaphone."""
    W, Z, H = 4.9, 9.2, 14.2; br = grime(LIGHT, k=.45); C = np.array([0, 7.3]); r0 = 2.15; h = 3.0
    def patch(u, v): a = u * TAU; c = np.stack([np.sin(a), np.cos(a)], -1); q = c / np.abs(c).max(-1, keepdims=True); p = C + c * r0 * (1 - v)[..., None] + q * h * v[..., None]; return np.stack([p[..., 0], p[..., 1], 0 * u + Z], -1)
    g = grid(patch, 32, 3).face(0, 0, 1); g.uvs(lambda p, uv: p[:, :2]); m.add(g, "brick", br)
    panel(m, (-3, 10.3, Z), (6, 0, 0), (0, H - 10.3, 0), 5, 4, "brick", br); panel(m, (-3, Y0, Z), (6, 0, 0), (0, .3, 0), 5, 1, "brick", br); [panel(m, (s * 3.95 - .95, Y0, Z), (1.9, 0, 0), (0, H - Y0, 0), 2, 9, "brick", br) for s in (-1, 1)]
    for s in (-1, 1):
        panel(m, (s * W, Y0, Z if s > 0 else 3.), (0, 0, -6.2 * s), (0, H - Y0, 0), 5, 9, "brick", br)
        for i in range(10): d = .95 if i % 2 else .62; m.add(block(d, .86, .5, .05).move(s * (W - d / 2 + .16), Y0 + .62 + i * .955, Z - .09), "stone", grime(CON, k=.35), vary=.05); m.add(block(.34, .86, 1.5 - d, .05).move(s * (W + .0), Y0 + .62 + i * .955, Z - .3 - (1.5 - d) / 2), "stone", grime(CON, k=.35), vary=.05)
    panel(m, (W, 12.4, 3.), (-2 * W, 0, 0), (0, H - 12.4, 0), 5, 2, "brick", br); panel(m, (-W, Y0 + .02, 6.9), (2 * W, 0, 0), (0, 0, Z - 6.9), 4, 2, "metal", DARK); m.add(block(2 * W + .7, .55, 2.6, .10).move(0, Y0 + .1, 8.2), "stone", grime(SLATE))
    # The gate, which is a mouth, which is a suction inlet
    with m.at(0, C[1], Z):
        m.add(ring(2.50, .40, 32, 10, .08), "metal", grime(SLATE, k=.35), gloss=.4); m.add(lathe([(2.16, -2.7), (2.16, -.05), (2.30, .20)][::-1], 26).rot(90, 0, 0), "metal", DARK); m.add(prism(ngon(24, 2.2), .05, 0, back=False).move(0, 0, -2.7), "inner", "#0d0c11"); bolts(m, 14, 2.50, .15, a0=.22)
        with m.at(0, 0, .44): bolts(m, 14, 2.50, .15, a0=.22)
        for s, j in ((1, "gateL"), (-1, "gateR")):
            m.joint(j, "body", (0, 0, -.35)); a = np.linspace(0, pi, 15); o = np.c_[np.sin(a) * 2.18 * s, np.cos(a) * 2.18]
            with m.at(0, 0, -.35, joint=j): m.add(prism(o, .22, .04), "metal", grime("#75767f", k=.4), gloss=.2); [m.add(beam((s * .12, y, .16), (s * (sqrt(2.05 ** 2 - y * y)), y, .16), .22, .14, .03), "metal", IRON) for y in (-1.3, 0, 1.3)]; m.add(beam((s * .13, -2.0, .16), (s * .13, 2.0, .16), .20, .14, .03, up=(1, 0, 0)), "metal", IRON)
        with m.at(1.0, .65, -.10, joint="gateL"): m.add(ring(.46, .055, 18, 6, .12), "metal", "#8d8f9a", gloss=.5); [m.add(rod((-.46 * cos(a), -.46 * sin(a), .12), (.46 * cos(a), .46 * sin(a), .12), .06, .06, up=(0, 0, 1)), "metal", "#8d8f9a") for a in (.3, 1.35, 2.4)]; m.add(ball(.11, 8, 5).move(0, 0, .13), "metal", IRON)
        with m.at(-1.0, .65, -.10, joint="gateR"):   # no flowers, please
            m.add(prism(ngon(20, .52), .05, .01, back=False), "plain", "#d5d0c6"); [m.add(prism(ngon(8, .13, a, 1.2) + [sin(a) * .17, cos(a) * .17 + .06], .02, 0, back=False).move(0, 0, .035), "plain", "#4b4a53", shade=False) for a in np.linspace(0, TAU, 6)[:-1]]; m.add(rod((0, -.05, .04), (0, -.36, .04), .05, .03), "plain", "#4b4a53", shade=False); m.add(ring(.47, .045, 20, 5, .04), "plain", "#6b2f33", shade=False); m.add(rod((-.32, .32, .07), (.32, -.32, .07), .085, .03, up=(1, 1, 0)), "plain", "#6b2f33", shade=False)
    # The eyes: windows by day. The panes are lids that fold up; behind them somebody looks out.
    for s, l, p in ((1, "lidL", "pupL"), (-1, "lidR", "pupR")):
        X, Y = s * 2.52, 11.78; m.joint(l, "body", (X, Y + 1.62, Z + .50)); m.joint(p, "body", (X, Y, Z + .40))
        with m.at(X, Y, Z):
            m.add(ring(1.72, .20, 28, 8, .10), "metal", grime(SLATE, k=.3), gloss=.4); bolts(m, 10, 1.98, .085, a0=.3)
            m.add(ball((1.62, .36, 1.62), 24, 5, bottom=pi / 2).rot(90, 0, 0).move(0, 0, .04), "lamp", "#5a5c66", accent=1 / 15, gloss=.8, group="eyes", ao=.6)
            with m.at(0, 0, .40, joint=p): m.add(ball((.66, .10, .66), 18, 4, bottom=pi / 2).rot(90, 0, 0), "plain", "#141318", gloss=.95, group="eyes", shade=False, ao=0); m.add(ball((.17, .05, .17), 10, 3, bottom=pi / 2).rot(90, 0, 0).move(-.24, .26, .08), "lamp", "#f4f2ee", accent=1 / 15, group="eyes", shade=False, ao=0); m.add(ball((.08, .03, .08), 8, 3, bottom=pi / 2).rot(90, 0, 0).move(.22, -.22, .08), "lamp", "#f4f2ee", accent=1 / 15, group="eyes", shade=False, ao=0)
            g = grid(lambda u, v: np.stack([(u - .5) * 7.2, (v - .5) * 7.2, 0 * u + 1.2], -1), 1, 1); g.uvs(lambda v, uv: v[:, :2] / 3.6); m.add(g, "halo", accent=1 / 15, group="glass", shade=False)
        with m.at(X, Y, Z + .50, joint=l):
            m.add(prism(ngon(26, 1.60), .05, 0, back=False), "lamp", "#39424f", accent=3 / 15, gloss=.9, shade=False); q = prism(ngon(26, 1.55), .02, 0, back=False).move(0, 0, .05); q.uvs(lambda v, uv: v[:, :2] * .30); m.add(q, "glass", "#dfe8f4", group="glass", trans=.05, shade=False); m.add(prism(ngon(26, 1.60), .04, 0, back=True).move(0, 0, -.06), "metal", DARK, shade=False); m.add(ring(1.62, .15, 26, 7), "metal", IRON, gloss=.4, shade=False)
            for a, b in (((-1.55, 0), (1.55, 0)), ((0, -1.55), (0, 1.55)), ((-1.3, .8), (1.3, .8)), ((-1.3, -.8), (1.3, -.8)), ((-.8, -1.3), (-.8, 1.3)), ((.8, -1.3), (.8, 1.3))): k = .15 if 0 in a else .08; m.add(rod((*a, .06), (*b, .06), .10, k, up=(0, 0, 1)), "paint", IRON, shade=False)
            m.add(beam((-1.75, 1.66, .02), (1.75, 1.66, .02), .34, .42, .08), "metal", grime(DARK, k=.2), gloss=.3, shade=False)   # hinge and eyebrow
    # The bridge
    fl = H + .32; m.add(block(2 * W + 1.4, .42, 8.0, .10).move(0, H + .12, 6.95), "stone", grime(CON, k=.4)); m.add(boards(2 * W + .9, 7.4, .05, 9, upright=False).rot(-90, 0, 0).move(0, fl + .03, 6.95), "planks", "#6d7078")
    for s in (-1, 0, 1): m.add(tube([(s * 4.75, H - 1.9, Z + .10), (s * 4.75, H - .9, Z + .35), (s * 4.75, H - .1, Z + 1.5)], .16, 6, smooth=7), "metal", IRON) if s else None
    X, Z1, Z0 = W + .45, 10.75, 3.3; rail(m, [(X, fl, Z0), (X, fl, Z1), (.9, fl, Z1), (-.9, fl, Z1), (-X, fl, Z1), (-X, fl, Z0)], 1.05); m.add(block(1.7, .75, .10, .03).move(0, fl + .55, Z1), "paint", SLATE, group="near")
    with m.at(0, fl + .05, 5.2):
        a, b, t = 2.5, 1.75, 2.7
        for s in (-1, 1): panel(m, (s * a, 0, b if s > 0 else -b), (0, 0, -2 * b * s), (0, t, 0), 3, 3, "planks", grime("#737987", k=.35))
        panel(m, (-a, 0, b), (2 * a, 0, 0), (0, t, 0), 4, 3, "planks", grime("#737987", k=.35)); panel(m, (a, 0, -b), (-2 * a, 0, 0), (0, t, 0), 4, 3, "planks", grime("#737987", k=.35))
        for x in (-1.62, 1.62): 
            with m.at(x, 1.05, b): win(m, 1.25, 1.15, 2, 2)
        for s in (-1, 1): 
            with m.at(s * a, 1.05, 0, ry=90 * s): win(m, 2.0, 1.15, 3, 2)
        with m.at(0, 0, b): m.add(boards(.95, 2.1, .06, 4).move(0, 1.05, .03), "paint", SLATE); m.add(ball(.05, 7, 5).move(.34, 1.0, .10), "metal", CON); m.add(ring(.22, .04, 12, 5, .07).move(0, 1.62, 0), "metal", IRON); m.add(prism(ngon(12, .2), .02, 0, back=False).move(0, 1.62, .07), "window", gloss=.8)
        m.add(grid(lambda u, v: np.stack([(u - .5) * 5.9, t + .62 * np.sin(u * pi) ** .8 + .04, (v - .5) * 4.4], -1), 10, 4, look=(0, 1, 0), thick=.14), "metal", grime("#6f7180", k=.4), gloss=.25)
        with m.at(.98, 1.22, b + .06, rz=-5): pic(m)
        with m.at(-1.3, t + .5, .2): m.add(lathe([(.30, 0), (.30, .12), (.22, .16)], 12, crease=30), "metal", IRON); m.add(lathe([(.21, .14), (.21, .38), (.12, .50), (0, .52)], 12, crease=50), "lamp", "#8c8a92", accent=2 / 15, group="eyes", gloss=.7)
        m.add(tube([(1.2, t + .3, -.4), (1.2, t + 3.9, -.4)], .05, 6), "metal", IRON); m.add(ball(.10, 8, 5).move(1.2, t + 3.95, -.4), "metal", CON); m.add(grid(lambda u, v: np.stack([1.25 + u * 2.3, t + 3.8 - v * 1.35 - .1 * u, -.4 + 0 * u], -1), 8, 3).face(0, 0, 1), "flag", lambda p, n: mixc("#8d8a90", "#6c6a74", smooth(-.2, .2, np.sin(p[:, 1] * 4.6))), flex=lambda p: .25 * np.clip((p[:, 0] - 1.25) / 2.3, 0, 1), shade=False)
        m.add(tube([(-2.0, t + .2, -.9), (-2.0, t + 1.6, -.9), (-1.7, t + 1.75, -.9)], .07, 6, smooth=8), "metal", IRON)
    with m.at(0, fl + .05, 9.78):   # a ship's wheel, levers and a speaking trumpet
        m.add(lathe([(.16, 0), (.11, .08), (.08, .62), (.12, .70)], 10, crease=40), "metal", IRON, group="near"); m.joint("helm", "body", (0, .82, .06))
        with m.at(0, .82, .06, rx=-18, joint="helm"): m.add(ring(.36, .030, 20, 6), "wood", "#75695f", group="near"); [m.add(tube([(0, 0, 0), (sin(a) * .50, cos(a) * .50, 0)], [.018, .024], 5), "wood", "#75695f", group="near") for a in np.linspace(0, TAU, 9)[:-1]]; m.add(ball((.07, .07, .05), 8, 5), "metal", CON, group="near")
        for s in (-1, 1):
            with m.at(s * 1.75, 0, .25, ry=-24 * s):
                m.add(block(1.0, .85, .42, .03).move(0, .42, .2), "paint", DARK, group="near"); m.add(block(1.06, .06, .60, .02).rot(-22, 0, 0).move(0, .92, .12), "paint", SLATE, group="near")
                for i in range(4): x = -.34 + i * .22; m.add(tube([(x, .92, .06), (x, 1.14, .06 - .08 * (i % 3 - 1))], .016, 5), "metal", CON, group="near"); m.add(ball(.040, 7, 5).move(x, 1.16, .06 - .08 * (i % 3 - 1)), "plain", pick(("#26252d", "#8d8a90")), gloss=.6, group="near")
        m.add(lathe([(.05, 0), (.06, .3), (.13, .48), (.30, .60), (.29, .61), (.10, .46)], 14, crease=60).rot(70, 0, 0).move(-.95, 1.0, .35), "metal", "#a8a9b4", gloss=.6, group="near"); m.add(tube([(-.95, 0, .35), (-.95, 1.0, .35)], .035, 6), "metal", IRON, group="near")
    m.spot("cabin", 0, fl + .06, 8.75, 0, "body").spot("eyes", 0, 11.8, 10.2, 0, "body")
def pic(m):
    """Pinned up beside the door: a child's drawing of somebody violet. The only colours he kept."""
    m.add(grid(lambda u, v: np.stack([(u - .5) * .62, (v - .5) * .5, .02 + .02 * np.cos(u * 5) * v], -1), 4, 3).face(0, 0, 1), "paper", "#e9e2d0", group="eyes", shade=False, ao=.3)
    V = "#7a56b8"; P = lambda o, c, z=.045: m.add(prism(o, .006, 0, back=False).move(0, 0, z), "paper", c, group="eyes", shade=False, ao=0)
    P(ngon(14, .13, 0, .85) + [-.04, -.02], V); [P(np.array([(-.04 + s * .10, .05), (-.04 + s * .13, .17), (-.04 + s * .03, .09)]), V) for s in (-1, 1)]; [P(np.array([(-.04 + s * .10, -.05), (-.04 + s * .25, .08), (-.04 + s * .22, -.10)]), "#9a78d0") for s in (-1, 1)]; [P(ngon(8, .025) + [-.04 + s * .05, .01], "#f2e6a8", .052) for s in (-1, 1)]; P(heart(.12, 14) + [.22, .14], "#d8485a"); P(star(5, .05, .02) + [-.24, .16], "#e8b83c")

def ears(m):
    """Two tall chimneys that fold back when it gets angry, and two that only smoke."""
    for s, j in ((1, "earL"), (-1, "earR")):
        with m.at(s * 7.5, 0, -2.2):
            m.joint(j, "body", (0, 13.4, 0)); m.add(lathe([(1.75, 12.3), (1.78, 13.0), (1.5, 13.2), (1.62, 13.35), (1.42, 13.5), (1.5, 13.65), (1.25, 13.8)], 18, crease=30), "plain", DARK, gloss=.2)
            with m.at(joint=j):
                P = [(1.32, 13.5), (1.32, 14.3), (1.24, 14.35)] + [(lerp(1.24, .98, t), lerp(14.35, 23.6, t)) for t in (.14, .28, .42, .56, .70, .85, 1)]; m.add(lathe(P, 18, crease=30), "brick", lambda p, n: mixc(grime(LIGHT, k=.4)(p, n), SOOT, smooth(19, 25, p[:, 1]) * .75))
                m.add(lathe([(.98, 23.5), (1.26, 23.9), (1.34, 24.6), (1.22, 24.9), (.86, 24.92), (.84, 23.8)], 18, crease=30), "stone", lambda p, n: mixc(CON, SOOT, .45 + .4 * smooth(24, 25, p[:, 1]))); m.add(disc(.86, 16, 24.1), "inner", "#08080a")
                for y in (16.2, 19.0, 21.8): r = lerp(1.24, .98, (y - 14.35) / 9.25); m.add(lathe([(r, y - .02), (r + .06, y), (r + .06, y + .20), (r, y + .22)], 18), "metal", IRON)
                for y in (17.2, 20.0): r = lerp(1.25, .99, (y - 14.35) / 9.25) + .012; m.add(lathe([(r, y), (r - .024, y + .9)], 18), "stone", grime("#c9c3b8", k=.35))
                ladder(m, (s * 1.26, 14.2, 0), (s * 1.0, 23.8, 0), out=(s, 0, 0)); m.add(tube([(0, 24.8, -.9), (0, 26.2, -.95)], .035, 5), "metal", IRON, group="near")
            m.spot("chimneyL" if s > 0 else "chimneyR", 0, 24.9, 0, 0, j)
    for x, z, r, h in ((3.6, -6.4, .55, 19.2), (-3.9, -6.2, .42, 17.6)): m.add(lathe([(r * 1.3, 12.4), (r * 1.3, 14.6), (r, 14.8), (r * .9, h), (r * 1.25, h + .1), (r * 1.25, h + .5), (r * .8, h + .5)], 12, crease=30).move(x, 0, z), "brick", grime(BRICK, up=.5)); m.add(disc(r * .85, 10, h + .35).move(x, 0, z), "inner", "#08080a")
    m.spot("smoke", 3.6, 19.8, -6.4, 0, "body")

def bag(m):
    """What he steals: a bag on the roof that swells behind the chimneys. Origin of the joint: its collar."""
    X, Y, Z = 0, 14.1, -3.4; m.joint("bag", "body", (X, Y, Z)); m.add(lathe([(2.0, 12.3), (2.0, 13.3), (1.5, 13.5), (1.5, 14.0)], 20, crease=30).move(X, 0, Z), "metal", grime(SLATE), gloss=.3); m.add(lathe([(1.52, 13.85), (1.72, 13.95), (1.72, 14.25), (1.52, 14.35), (1.2, 14.3)], 20, crease=30).move(X, 0, Z), "metal", "#8d8f9a", gloss=.5)
    prof = curve([(1.25, 0), (1.6, .45), (3.6, 1.7), (5.9, 4.2), (6.9, 7.4), (6.5, 10.8), (4.9, 13.7), (2.6, 15.6), (1.1, 16.6), (.6, 17.2)], 24)
    def fn(u, v): r = np.interp(v, np.linspace(0, 1, 24), prof[:, 0]); y = np.interp(v, np.linspace(0, 1, 24), prof[:, 1]); a = u * TAU; return np.stack([X + np.sin(a) * r, Y + y, Z + np.cos(a) * r], -1)
    g = grid(fn, 48, 23, size=(1, 1)); g.n = g.n * np.sign(np.sum(g.n * (g.v - [X, Y + 7, Z]), 1, keepdims=True)); m.add(g, "swirl", "#ffffff", joint="bag", group="bag", gloss=.8, shade=False, ao=0)
    m.add(block(2.1, .42, .5, .10).move(X, Y + 17.3, Z), "metal", "#8d8f9a", joint="bag", gloss=.6, shade=False, group="bag"); m.add(tube([(X - .4, Y + 17.5, Z), (X - .4, Y + 18.0, Z), (X, Y + 18.25, Z), (X + .4, Y + 18.0, Z), (X + .4, Y + 17.5, Z)], .09, 6, smooth=10), "metal", IRON, joint="bag", shade=False, group="bag")
    # After the bang: rags round the collar, still a bit colourful
    for i in range(11):
        a = i / 11 * TAU + R(-.1, .1); L = R(2.2, 4.2); w = R(.7, 1.2); d = np.array([sin(a), 0, cos(a)]); t = np.array([cos(a), 0, -sin(a)])
        g = grid(lambda u, v: np.array([X, Y, Z]) + d * (1.35 + 2.0 * np.sin(v * 1.9))[..., None] * 1. + t * ((u - .5) * w * (1 - .45 * v))[..., None] + np.array([0, 1., 0]) * ((np.sin(v * 2.6) * 1.0 - v * v * .9) * L * .5)[..., None], 2, 6); m.add(g, "flag", lambda p, n, i=i: mixc(("#d85a66", "#e8b23c", "#4fa8c8", "#6fae4a", "#9a74cc")[i % 5], "#8f8b90", smooth(.2, 1., N3(p, .7, i) + .5)), group="torn", trans=.4, flex=lambda p: .5 * smooth(1.4, 3.6, np.hypot(p[:, 0] - X, p[:, 2] - Z)), shade=False)
    m.spot("bag", X, Y + 8, Z, 0, "bag")

def hose(m):
    """A trunk of eight joints and a nozzle whose wings fold out to eight metres."""
    X, Y, Z = MOUTH; names = [f"h{i}" for i in range(8)]
    for i, n in enumerate(names): m.joint(n, "root", (X, Y, Z + i * STEP))
    m.joint("noz", "root", (X, Y, END)); names += ["noz"]
    def skin(v):
        s = np.clip((v[:, 2] - Z) / STEP, 0, 8); w = {}; k = np.minimum(np.floor(s).astype(int), 7); f = s - k; f = f * f * (3 - 2 * f)
        for i, n in enumerate(names): x = np.where(k == i, 1 - f, 0) + np.where(k + 1 == i, f, 0); w[n] = x
        return w
    n = 64; rows = []; sides = 14
    for i in range(n + 1): t = i / n; r = lerp(1.34, 1.06, t) * (1.05 if i % 2 else .93); rows.append((r, Z + t * 8 * STEP))
    g = lathe([(r, z) for r, z in rows], sides, crease=0).rot(90, 0, 0) if False else tube([(X, Y, z) for _, z in rows], [r for r, _ in rows], sides, caps=False); g.k = g.k * np.where((np.round((g.v[:, 2] - Z) / (8 * STEP) * n).astype(int) % 2) == 1, 1.18, .62); m.add(g, "plain", "#6b6d7a", joint=skin, gloss=.35, shade=False)
    m.add(tube([(X, Y, Z - 2.4), (X, Y, Z + .02)], 1.28, 14, caps=False), "plain", DARK, joint="h0", shade=False)
    with m.at(X, Y, END, joint="noz"):
        m.add(lathe([(1.00, -.40), (1.32, -.30), (1.38, .20), (1.18, .35), (1.10, .8)], 18, crease=30).rot(90, 0, 0), "metal", grime(SLATE, k=.2), gloss=.4); m.add(ring(1.36, .10, 18, 6, -.02), "metal", "#8d8f9a", gloss=.5)
    m.joint("nozL", "noz", (.98, Y, END + 1.3)).joint("nozR", "noz", (-.98, Y, END + 1.3))
    zb = lambda x: END + .55 + np.clip((np.abs(x) - .98) / 3.12, 0, 1) ** 1.15 * 2.7; zf = END + 5.0; hh = lambda z: np.interp(z, [END + .5, END + 3.4, zf], [1.12, .92, .84])
    skinc = lambda p, n: mixc(grime("#8b8c98", k=.25)(p, n), "#c0bab2", smooth(zf - .9, zf - .6, p[:, 2]) * .0)
    for j, x0, x1, nx in (("noz", -.98, .98, 4), ("nozL", .98, 4.1, 5), ("nozR", -4.1, -.98, 5)):
        for s in (-1, 1): m.add(grid(lambda u, v: (lambda x, z: np.stack([x, Y + s * hh(z) * (1 - .10 * (np.abs(x) / 4.1) ** 2), z], -1))(lerp(x0, x1, u), lerp(zb(lerp(x0, x1, u)), zf, v)), nx, 5, look=(0, s, 0), thick=.0), "plain", skinc, joint=j, gloss=.45)
        g = grid(lambda u, v: (lambda x: np.stack([x, Y + (v * 2 - 1) * hh(zb(x)) * (1 - .10 * (np.abs(x) / 4.1) ** 2), zb(x)], -1))(lerp(x0, x1, u)), nx, 2, look=(0, 0, -1)); m.add(g, "plain", skinc, joint=j, gloss=.45) if j != "noz" else None
        if j != "noz": s = 1 if j == "nozL" else -1; X1 = s * 4.1; m.add(grid(lambda u, v: (lambda z: np.stack([0 * z + X1, Y + (v * 2 - 1) * hh(z) * .90, z], -1))(lerp(float(zb(4.1)), zf, u)), 3, 2, look=(s, 0, 0)), "plain", skinc, joint=j, gloss=.45)
        for s in (-1, 1):   # lips and a moustache of bristles
            y = lambda x: Y + s * .80 * (1 - .10 * (np.abs(x) / 4.1) ** 2); xs = np.linspace(x0, x1, nx + 1); m.add(tube([(x, y(x), zf + .02) for x in xs], .20, 7, caps=False), "plain", "#4a4a55", joint=j, gloss=.5); k = max(4, int((x1 - x0) * 5)); q = np.linspace(x0 + .08, x1 - .08, k); m.add(straws(np.c_[q, y(q) * 1. - s * .04, np.full(k, zf + .08)], np.tile([0, -s * .38, 1.], (k, 1)) / 1.07, np.tile([0, s, .3], (k, 1)), .62, (x1 - x0) / k * 1.3, lift=.02), "straw", "#4c4a50", joint=j, shade=False)
        if j != "noz": s = 1 if j == "nozL" else -1; m.add(tube([(s * 4.1, Y - .72, zf + .02), (s * 4.14, Y, zf + .02), (s * 4.1, Y + .72, zf + .02)], .20, 7), "plain", "#4a4a55", joint=j, gloss=.5); m.add(lathe([(.36, -.13), (.42, -.08), (.42, .08), (.36, .13)], 14, crease=30).rot(0, 0, 90).move(s * 3.3, Y - .95, zf - 1.3), "plain", "#2b2a33", joint=j, group="near", gloss=.4)
        m.add(grid(lambda u, v: np.stack([lerp(x0, x1, u), Y + (v * 2 - 1) * .8, 0 * u + zf - 1.5], -1), nx, 2, look=(0, 0, 1)), "inner", "#0d0c11", joint=j)
        g = tube([(x, Y, zf - .55) for x in np.linspace(x0 + .02, x1 - .02, max(3, nx))], .50, 12, caps=False, uround=True); g.uvs(lambda p, uv: np.c_[uv[:, 1] * 6 + p[:, 0] * 1.6, uv[:, 1]]); m.add(g, "stripes", "#cfc9be", joint=j, accent=0, shade=False)   # the brush that goes round
    for sy in (-1, 1):
        ty = lambda x, z, k=.03: Y + sy * (hh(np.asarray(z, float)) * (1 - .10 * (np.abs(x) / 4.1) ** 2) + k)
        for x0, x1, j in ((-.98, .98, "noz"), (.98, 4.0, "nozL"), (-4.0, -.98, "nozR")):   # two stripes along the lip
            for z0, z1, c in ((zf - 1.05, zf - .75, "#3a3c49"), (zf - .55, zf - .40, "#3a3c49")): m.add(grid(lambda u, v: (lambda x, z: np.stack([x, ty(x, z, .02), z], -1))(lerp(x0, x1, u), lerp(z0, z1, v)), 3, 1, look=(0, sy, 0)), "plain", c, joint=j, gloss=.4, shade=False)
        for x, z, j in ((-3.5, zf - 1.7, "nozR"), (3.5, zf - 1.7, "nozL"), (-1.7, zf - 2.7, "nozR"), (1.7, zf - 2.7, "nozL")): m.add(ball((.13, .07, .13), 8, 3, bottom=pi / 2).rot(0 if sy > 0 else 180, 0, 0).move(x, float(ty(x, z, 0)), z), "metal", "#a8abb8", joint=j, group="near", gloss=.6, shade=False)
    m.add(block(1.35, .30, 2.3, .12).rot(8, 0, 0).move(X, Y + 1.10, zf - 2.75), "plain", "#50535f", joint="noz", gloss=.5, shade=False); m.add(block(.95, .16, .85, .06).rot(-10, 0, 0).move(X, Y + 1.32, zf - 3.1), "plain", "#8a3a38", joint="noz", gloss=.6, shade=False)
    for i in range(4): m.add(block(.9, .05, .09, .02).move(X, Y + 1.24 - i * .025, zf - 2.35 + i * .22), "plain", "#2b2c36", joint="noz", group="near", shade=False)
    for k in range(2):   # the air that rushes in
        g = grid(lambda u, v: np.stack([X + np.sin(u * TAU) * (3.9 + v * 4.6) * (1 - .22 * k), Y + np.cos(u * TAU) * (.7 + v * 5.4) * (1 - .22 * k), zf + .3 + v * 17], -1), 24, 6, size=(1, 1)); g.seed[:] = .37 * k; m.add(g, "wind", joint="noz", group="glass", shade=False)
    m.spot("nozzle", X, Y, zf + .4, 0, "noz")

def legs(m):
    """Telescopes with suction cups. a: outer tube (ball joint), b, c, f: foot."""
    x, y, z = HIP
    for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
        a, b, c, f = (k + str(i) for k in "abcf"); ya, yb, yc, yf = y, y - T + LAP, y - 2 * (T - LAP), y - 3 * T + 2 * LAP; [m.joint(j, "root", (sx * x, q, sz * z)) for j, q in ((a, ya), (b, yb), (c, yc), (f, yf))]
        with m.at(sx * x, 0, sz * z):
            seg = lambda r, y1, h, n=16, rows=3: [(r, lerp(y1 - h, y1, t)) for t in np.linspace(0, 1, rows + 1)]
            A, Bb, Cc = 1.38, 1.08, .78   # radii of the three tubes
            m.add(ball(1.75, 16, 9).move(0, ya, 0), "metal", "#7a7c88", joint=a, gloss=.5, shade=False); m.add(lathe([(A - .10, ya - T), (A + .16, ya - T + .05), (A + .16, ya - T + .75), (A, ya - T + .85)] + seg(A, ya - .9, T - 1.85) + [(A + .18, ya - .8), (A + .18, ya - .2)], 16, crease=28), "metal", grime(SLATE, k=.3), joint=a, gloss=.35, shade=False)
            for q in (2.4, 4.6): m.add(lathe([(A, ya - q), (A + .08, ya - q + .05), (A + .08, ya - q + .40), (A, ya - q + .45)], 16), "metal", IRON, joint=a, shade=False)
            m.add(lathe([(Bb - .12, yb - T), (Bb + .13, yb - T + .05), (Bb + .13, yb - T + .58), (Bb, yb - T + .66)] + seg(Bb, yb, T - .66, rows=5), 14, crease=28), "metal", lambda p, n: mixc("#a5a3a4", "#6a6b77", (np.floor((p[:, 1] - yb) / 1.35) % 2)[:]), joint=b, gloss=.45, shade=False)
            m.add(lathe(seg(Cc, yc, T, rows=4), 12), "metal", "#9a9ca8", joint=c, gloss=.8, shade=False)
            m.add(lathe([(2.1, yf - 1.62), (2.60, yf - 1.70), (2.70, yf - 1.50), (2.50, yf - 1.02), (1.95, yf - .55), (1.35, yf - .28), (1.10, yf - .05)], 20, crease=40), "plain", "#34333d", joint=f, gloss=.35, shade=False); m.add(lathe([(1.10, yf - .20), (1.18, yf - .02), (1.12, yf + .42), (.84, yf + .58)], 14, crease=28), "metal", "#8d8f9a", joint=f, gloss=.5, shade=False); m.add(lathe([(1.6, yf - .90), (2.4, yf - 1.66)][::-1], 20).face(0, -1, 0), "plain", "#1e1d24", joint=f, shade=False)

def cord(m):
    """A flex and a plug. It was plugged in, of course."""
    P = [(0, 5.7, -7.9), (0, 5.3, -9.3), (0, 5.5, -10.9)]; m.joint("cord0", "body", P[0]).joint("cord1", "cord0", P[1]).joint("plug", "cord1", P[2])
    def skin(v): t = np.interp(v[:, 2], [-10.9, -9.3, -7.9], [2., 1., 0.]); return {"cord0": np.clip(1 - t, 0, 1), "cord1": 1 - np.abs(t - 1), "plug": np.clip(t - 1, 0, 1)}
    m.add(tube([(0, 5.7, -7.6), *P], .20, 8, smooth=16), "plain", "#26252d", joint=skin, gloss=.4, shade=False); m.add(lathe([(.62, 0), (.60, .25), (.30, .35)], 14, crease=30).rot(-90, 0, 0).move(0, 5.7, -8.0), "metal", IRON)
    with m.at(0, 5.5, -10.9, joint="plug", rx=-90): m.add(lathe([(.24, -.10), (.30, .25), (.62, .55), (.95, .75), (1.0, 1.25), (.92, 1.38), (0, 1.38)], 18, crease=35), "plain", "#d5d0c6", gloss=.5, shade=False); [m.add(lathe([(.11, 1.3), (.11, 2.0), (.06, 2.1), (0, 2.1)], 9, crease=40).move(s * .40, 0, -.10), "metal", CON, gloss=.8, shade=False) for s in (-1, 1)]; m.add(prism([(sin(a) * .22, -cos(a) * .22) for a in np.linspace(-pi / 2, pi / 2, 8)], .6, 0).rot(-90, 0, 0).move(0, 1.6, .34), "metal", CON, gloss=.8, shade=False)

def happy(m):
    """What somebody who likes flowers does to a factory. Joints bloom (0.94 .. 1: out through the walls), bloomL/R in the chimneys."""
    m.joint("bloom", "body", (0, 9, 0)); C = ("#e2453c", "#f0b429", "#e86a94", "#4fa8dc", "#9a6ad0", "#f2efe6"); o = dict(group="happy", shade=False, ao=.5)
    for s, j, e in ((1, "bloomL", "earL"), (-1, "bloomR", "earR")):
        X, Y, Z = s * 7.5, 24.6, -2.2; m.joint(j, e, (X, Y, Z))
        for i in range(7):
            a = i / 7 * TAU + .3; t = np.array([sin(a), 0, cos(a)]) * (1.5 if i else .0) + [0, R(1.8, 3.4) + (1.2 if i == 0 else 0), 0]; p = np.array([X, Y, Z]); m.add(tube([p + [sin(a) * .4, -.6, cos(a) * .4], p + t * [.45, .5, .45], p + t], .10, 6, smooth=6), "leaf", "#4f8a3a", joint=j, **o); N = unit(t + [0, -1.2, 0] + np.array([0, 0, 1.6])); m.add(flowers([p + t], [N], [R(.95, 1.35)], [C[(i + (s > 0) * 2) % 6]], petals=7, cup=.18), "leaf", joint=j, trans=.35, **o); m.add(ball((.30, .30, .30), 9, 5).move(*(p + t + N * .12)), "plain", "#e8a02c", joint=j, **o)
        q = rng.uniform(0, TAU, 14); m.add(leaves(np.c_[X + np.sin(q) * .7, np.full(14, Y + .3), Z + np.cos(q) * .7], np.c_[np.sin(q), rng.uniform(.2, 1.2, 14), np.cos(q)], np.c_[np.sin(q) * .3, np.ones(14), np.cos(q) * .3], rng.uniform(1.0, 1.7, 14), "long", droop=.35), "leaf", "#5f9a42", joint=j, trans=.3, **o)
    P, N, L, D = [], [], [], []
    def row(a, b, n, k, wide=.35):
        a, b, k = np.array(a, float), np.array(b, float), np.array(k, float)
        for _ in range(n): q = lerp(a, b, R()) + k * R(.05, wide) + [0, R(-.05, .45), 0]; P.append(q); N.append(k + [0, .5, 0] + rng.normal(0, .3, 3))
        for _ in range(int(n * .8)): q = lerp(a, b, R()) + k * R(.05, .25); L.append(q); D.append(k * .8 + [0, R(-1.2, .9), 0] + rng.normal(0, .4, 3))
    for s in (-1, 1): row((s * 5.6, 5.55, 7.3), (s * 10.4, 5.55, 7.3), 20, (0, 0, 1)); row((s * 5.6, 8.15, 7.2), (s * 10.4, 8.15, 7.2), 20, (0, 0, 1)); row((s * 11.3, 5.4, 6), (s * 11.3, 5.4, -7), 26, (s, 0, 0)); row((s * 11.3, 8.5, 6), (s * 11.3, 8.5, 3.8), 9, (s, 0, 0))
    row((-5.2, 14.5, 10.95), (5.2, 14.5, 10.95), 34, (0, 0, 1), .5)
    for i in range(34): a = i / 34 * TAU; q = np.array([sin(a) * 1.35, 7.3 + cos(a) * 1.35, 9.25]) + rng.normal(0, .10, 3); P.append(q); N.append([sin(a) * .5, cos(a) * .5, 1]); L.append(q); D.append([cos(a), -sin(a), .3])
    P = np.array(P); m.add(flowers(P, N, rng.uniform(.20, .36, len(P)), C, petals=5), "leaf", joint="bloom", trans=.35, flex=.03, **o); L = np.array(L); m.add(leaves(L, D, np.tile([0, .5, 1.], (len(L), 1)), rng.uniform(.45, .85, len(L)), "round"), "leaf", lambda p, n: mixc("#3f7a34", "#86b048", smooth(-.6, .6, N3(p, .9, 2))), joint="bloom", trans=.35, flex=.05, **o)
    for x, y, z, ry, r, c in ((-3.7, 8.9, 9.25, 0, 1.0, 0), (3.6, 5.8, 9.25, 0, .85, 3), (-8.8, 11.2, 7.15, 0, .7, 1), (6.6, 10.4, 7.15, 0, .8, 2), (11.1, 7.3, 1.2, 90, 1.1, 4), (11.1, 11.2, 5.2, 90, .9, 1), (-11.1, 7.2, 2.4, -90, 1.2, 2), (-11.1, 11.0, 4.6, -90, .8, 3), (3.9, 13.0, 9.25, 0, .5, 4)):
        k = 22; q = np.linspace(0, TAU, k, endpoint=False); rr = r * (.62 + .34 * np.where(np.arange(k) % 3 == 0, rng.uniform(.3, 1.1, k), rng.uniform(-.4, .2, k))); m.add(prism(np.c_[np.sin(q) * rr, np.cos(q) * rr], .06, .02, back=False).rot(0, ry, 0).move(x, y, z), "plain", C[c], joint="bloom", gloss=.5, **o); [m.add(prism(ngon(8, r * .10) + [sin(t) * r * 1.15, cos(t) * r * 1.15], .05, 0, back=False).rot(0, ry, 0).move(x, y, z), "plain", C[c], joint="bloom", gloss=.5, **o) for t in rng.uniform(0, TAU, 3)]
    for s in (-1, 1):   # flags from the bridge to the corners of the hall
        A, B = np.array([s * 5.3, 15.6, 10.8]), np.array([s * 11.3, 12.9, 7.4]); Q = np.array([lerp(A, B, t) - [0, 1.5 * 4 * t * (1 - t) * .5, 0] for t in np.linspace(0, 1, 15)]); m.add(tube(Q, .03, 4, caps=False), "plain", "#f2efe6", joint="bloom", **o)
        for i in range(1, 14): d = unit(Q[i + (i < 14)] - Q[i - 1]); p = Q[i]; g = Mesh([p - d * .19, p + d * .19, p + [0, -.52, 0]], np.tile(unit(np.cross(d, [0, 1, 0])) * s, (3, 1)), [[0, 1, 2]], [(0, 0), (1, 0), (.5, 1)]); m.add(g, "flag", C[i % 5], joint="bloom", trans=.4, flex=.02, **o)

def storsuger():
    m = Build("storsuger", 33); m.joint("body", "root", (0, 0, 0))
    with m.at(joint="body"): hall(m); face(m); ears(m); bag(m)
    hose(m); legs(m)
    with m.at(joint="body"): cord(m); happy(m)
    for s in (-1, 1): m.solid(s * 5.5, -.5, 5.6, 7.7, 3.5, 12.4)
    m.solid(0, 6.2, 5., 3.1, 3.5, 14.5); m.build(ground=None, near=.7, far=6.5, samples=80)

def factory_rock():
    """Where he sits. With a socket (the Danish kind, which cannot help smiling) and what there is under every vacuum cleaner."""
    m = Build("factory_rock", 9); fn = lambda v, n, c: mixc(mixc("#5c5b66", "#918e96", smooth(-.6, .7, N3(v, .22, 3) + .4 * N3(v, .7, 8))), "#35343c", smooth(1.6, -.4, v[:, 1]) * .8)
    p = m.clay("#8a858a", 6400, 100, "stone", tint=fn, agg=7); p.add(S.box((0, -2.2, -.6), (15.5, 6.2, 12.6), 2.6), k=.5); [p.add(S.box((x, y, z), (a, b, c), 1.2).turned(S.rot(rx, ry, rz), (x, y, z)), k=.9) for x, y, z, a, b, c, rx, ry, rz in ((-14, -1.8, 5, 4.6, 4.4, 5, 8, 25, 10), (13.5, -1, -7, 5.4, 4.9, 4.6, -6, 40, -8), (11.5, -2.4, 9.5, 4, 4, 3.8, 10, 15, -12), (-11, -1.5, -10, 5, 4.9, 4.2, -9, 30, 7), (16, -3.6, 3, 3.2, 3.4, 5, 0, 10, -14), (-17, -4, -4, 3, 3.6, 5, 4, -12, 12))]
    layers = lambda q: np.abs(((q[:, 1] if q.ndim == 2 else q[..., 1]) * .55 + noise(q, .12, 6) * 1.1) % 1 - .5) * 2
    p.ops = [(a, sh.bump(lambda q: noise(q, .17, 4) * .9 + np.abs(noise(q, .30, 7)) * -1.5 + .35 + noise(q, .8, 2) * .22 + (layers(q) - .5) * .30, 1.0), j, k, c, f) for a, sh, j, k, c, f in p.ops]; p.cut(S.box((0, 14, 0), (40, 10.05, 40), .02), k=.2)
    m.add(block(25, .5, 18.5, .12).move(0, 3.86, -.3), "stone", grime("#8b8992", k=.4))
    for sx in (-1, 1):
        for sz in (-1, 1): m.add(lathe([(2.7, 4.05), (2.75, 4.18), (2.35, 4.22), (2.3, 4.1)], 22, crease=25).move(sx * HIP[0], 0, sz * HIP[2]), "metal", IRON); m.add(disc(2.35, 20, 4.13).move(sx * HIP[0], 0, sz * HIP[2]), "inner", "#101016")
    for x, z, w in ((-3.4, -2.6, 2.2), (3.6, 1.6, 1.6), (.4, -.6, 1.2)): m.add(prism(np.c_[ngon(16, w)[:, 0] * (1 + .2 * np.sin(np.arange(16) * 2.1)), ngon(16, w * .7)[:, 1]], .02, 0, back=False).rot(-90, 0, 0).move(x, 4.13, z), "plain", "#4a474d", gloss=.6)   # oil
    # Fluff, and what the fluff has been hiding
    for x, z, r, c in ((-2.2, 1.6, 1.0, "#a29ca0"), (-3.9, 2.4, .62, "#8d888e"), (2.4, -2.9, 1.15, "#96919a"), (1.3, 2.7, .55, "#aba5a6"), (4.0, -1.2, .7, "#9d979c")):
        d = around(70, r * .82); m.add(ball((r * .84, r * .74, r * .84), 14, 9).move(x, 4.1 + r * .66, z), "moss", c); m.add(leaves(d * [1, .88, 1] + [x, 4.1 + r * .68, z], d + rng.normal(0, .35 * r, (70, 3)), d + [0, .1, 0], rng.uniform(.4, .62, 70) * r, "petal", droop=.6), "leaf", c, group="near", shade=False); [m.add(ball((r * .13, r * .16, r * .07), 9, 6).move(x + s * r * .24, 4.1 + r * .86, z + r * .84), "plain", "#f2efe8", gloss=.6, shade=False) or m.add(ball((r * .06, r * .08, r * .04), 7, 5).move(x + s * r * .22, 4.1 + r * .85, z + r * .905), "plain", "#1c1b22", gloss=.8, shade=False) for s in (-1, 1)]
    with m.at(-.6, 4.1 + .45, 3.6): m.add(ball(.45, 14, 9), "plain", lambda p, n: np.where((np.floor(np.arctan2(p[:, 0] + .6, p[:, 2] - 3.6) / TAU * 6) % 2 == 0)[:, None], colour("#d8453a"), colour("#efe6d8")), gloss=.4)
    with m.at(-1.6, 4.1, -2.4, ry=40): m.add(block(.5, .5, .5, .05).move(0, .25, 0), "paint", "#e8b32e"); m.add(block(.5, .5, .5, .05).rot(0, 25, 0).move(.62, .25, .1), "paint", "#4f97cf"); m.add(block(.5, .5, .5, .05).rot(0, -14, 0).move(.3, .75, .05), "paint", "#d8453a")
    # The socket
    with m.at(0, 3.9, -13.6): 
        m.add(block(3.6, 3.6, 1.4, .16).move(0, 1.7, 0), "stone", grime("#b5afa6", k=.3)); m.add(block(3.0, 3.0, .24, .20).move(0, 1.62, .72), "plain", "#d8d3c8", gloss=.4); m.add(lathe([(1.18, .0), (1.12, .10), (1.06, -.22)], 24, crease=25).rot(90, 0, 0).move(0, 1.62, .84), "plain", "#d8d3c8", gloss=.4); m.add(prism(ngon(22, 1.07), .02, 0, back=False).move(0, 1.62, .63), "plain", "#c9c4ba", gloss=.3); [m.add(prism(ngon(12, .15), .02, 0, back=False).move(s * .40, 1.76, .645), "inner", "#08080a", shade=False) for s in (-1, 1)]; a = np.linspace(-pi / 2, pi / 2, 9); m.add(prism(np.c_[np.sin(a) * .27, -np.cos(a) * .27], .02, 0, back=False).move(0, 1.26, .645), "inner", "#08080a", shade=False)
    # Steps, a pier, lamps, and concrete jacks against the waves
    for i in range(9): m.add(block(3.2, .46, .8, .05).move(0, 3.75 - i * .40, 11.6 + i * .62), "stone", grime("#a09a94", k=.3), vary=.06)
    for i in range(12): m.add(block(2.6, .10, .42, .02, wob=.01).move(0, .92, 16.8 + i * .47), "planks", "#6d7078", vary=.12)
    for z in (17.4, 19.8, 22.0): [m.add(tube([(s * 1.2, -4, z), (s * 1.2, 1.7 if z > 21 else .95, z)], .15, 8), "wood", "#575963") for s in (-1, 1)]
    for s in (-1, 1): m.add(rod((s * 1.2, .78, 16.6), (s * 1.2, .78, 22.3), .16, .14), "wood", "#575963")
    for x, z in ((2.6, 11.0), (-2.6, 11.0)):
        with m.at(x, 4.0, z): m.add(tube([(0, 0, 0), (0, 2.7, 0), (.0, 3.1, .3), (0, 2.9, .7)], .07, 6, smooth=10), "metal", IRON); m.add(lathe([(.34, -.18), (.08, .06), (0, .08)], 12, crease=60).move(0, 2.85, .72), "metal", SLATE); m.add(ball(.13, 8, 6).move(0, 2.72, .72), "lamp", "#e8dcc0", accent=0)
    for x, z, k, ry in ((-9.5, 14.2, 1.5, 10), (-12.6, 12.4, 1.8, 50), (-6.6, 15.4, 1.2, 80), (9.0, 15.2, 1.4, 30), (6.0, 15.9, 1.1, 0), (-18.5, 2.0, 1.7, 20), (17.8, 3.0, 1.6, 70)):
        with m.at(x, .35, z, ry=ry, rx=R(-14, 14), k=k): [m.add(lathe([(.42, 0), (.30, .9), (.22, .98), (0, .98)], 8, crease=40).turn(frame(np.array(d, float))[:, [1, 0, 2]] * [1, 1, 1]), "stone", grime("#9a948e", k=.4)) for d in ((0, 1, 0), (.94, -.33, 0), (-.47, -.33, .82), (-.47, -.33, -.82))]
    m.solid(0, -.3, 12.5, 9.2, -3, 4.1, surface="stone"); m.solid(0, 19.4, 1.3, 3.0, -.5, .98, surface="wood"); m.circle(0, -13.6, 2.0, 3, 7.4, noTop=True); [m.solid(0, 11.6 + i * .62, 1.6, .4, -1, 3.98 - i * .40, surface="stone") for i in range(0, 9)]; m.spot("pier", 0, .98, 21).spot("socket", 0, 5.5, -12.4, 0); m.build(ground=None, near=.6, far=6)

def smoke_puff():
    """A lump of smoke, r about 1. Drawn many times by storsuger.js."""
    m = Build("smoke_puff", 4); p = m.clay("#e4e1e4", 300, 40, "snow", agg=7, tint=lambda v, n, c: mixc("#c4c1cc", "#f2efee", smooth(-.8, .8, n[:, 1] + .3 * N3(v, 1.5, 2)))); p.add(S.ball((0, 0, 0), (.72, .66, .72)), k=.1); [p.add(S.ball((cos(a) * .48, y, sin(a) * .48), (r, r, r)), k=.10) for a, y, r in ((.3, .15, .46), (1.7, -.12, .42), (2.9, .22, .44), (4.1, -.05, .48), (5.3, .28, .38))]; p.add(S.ball((.05, .52, 0), (.42, .40, .42)), k=.1); m.build(ground=None, near=.3, far=1, aomin=.6)

ALL = dict(storsuger=storsuger, factory_rock=factory_rock, smoke_puff=smoke_puff)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
