"""The pet shop on the hill, and the whole house on top of it: crooked, thatched, half-timbered, and never quite empty."""
from bits import *
m = Build("shop", 11)
BLUE, WHITE, OAK, STONE, IRON, RED = "#4b88b4", "#d3c8b5", "#6b523c", "#8d877d", "#3a3a42", "#b8452f"
X, Z = 4.3, 3.0                                   # half width, half depth
UP, OUT, ROSE = 2.45, .16, "#d0967a"              # the storey where one lives: how high, how far it leans out over the shop
X2, Z2, F2 = X + OUT, Z + OUT, 2.42               # ... and its floor
HX, HZ, RIDGE = 5.10, 3.76, 6.25 + UP             # edge of the thatch, ridge
DX, GX = -1.25, 2.72                              # middle of the two dormers: one's own round window, and Mormor's little one

# --- The roof as a landscape: two slopes, two half hips and a dormer, melted together ---------------
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * k * .25
def H(x, z):
    ridge = RIDGE - .16 * np.cos(x * .5) + .05 * np.sin(x * 1.7 + 1); main = ridge - 1.06 * (np.sqrt(z * z + .10) - .20); hip = 4.62 + UP + 1.75 * (HX - .06 - np.abs(x)) + .04 * z
    dorm = 5.02 + UP - 1.30 * (np.sqrt((x - DX) ** 2 + .12) - .22) - .05 * np.maximum(z, 0) - 40. * np.maximum(0, .4 - z); h = smax(-smax(-main, -hip, .34), dorm, .55)
    small = 4.42 + UP - .95 * (np.sqrt((x - GX) ** 2 + .16) - .26) - .05 * np.maximum(z, 0) - 40. * np.maximum(0, 1.2 - z); h = smax(h, small, .45)
    ex, ez = np.clip((np.abs(x) - (HX - .42)) / .42, 0, 1), np.clip((np.abs(z) - (HZ - .42)) / .42, 0, 1); h = h - .20 * ex ** 2.4 - .16 * ez ** 2.4 * (np.abs(x - DX) > 1.35) * (np.abs(x - GX) > .95); p = np.stack([x, h * 0, z], -1).astype(np.float32); return h + .050 * noise(p, .8, 2) + .028 * noise(p, 2.1, 5)
thatch(m, H, -HX, HX, -HZ, HZ, cell=.29, thick=.44, step=.215)
ridgelogs(m, [(x, float(H(np.array(x), np.array(0.))) + .03, 0) for x in np.linspace(-4.1, 4.1, 7)], 12, H)
top = lambda x, z, d=.28: H(*np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))) - d
near = dict(group="near", shade=False)

# --- Front ----------------------------------------------------------------------------------------
door, bay, win = (-.56, .0, .56, 2.16), (-3.30, .78, -1.45, 2.16), (1.62, 1.02, 2.98, 2.10)
CREAM, YELLOW = "#dcd6c8", "#cf9530"
with m.at(0, 0, Z):
    wall(m, -X, X, F2, [door, bay, win], color=WHITE)
    timbers(m, [(-X, .43, -.62, .43), (.62, .43, X, .43), (-X, 2.27, X, 2.27, .22), (-X + .1, .40, -X + .1, 2.4, .24), (X - .1, .40, X - .1, 2.4, .24), (-.66, .0, -.66, 2.3, .20), (.66, .0, .66, 2.3, .20), (-3.40, .5, -3.40, 2.3), (-1.34, .5, -1.34, 2.3), (1.50, .5, 1.50, 2.3), (3.10, .5, 3.10, 2.3), (-3.38, .70, -1.36, .70), (1.5, .93, 3.1, .93), (.70, 1.25, 1.46, 1.25), (3.18, 2.18, 4.12, .60), (3.2, 1.32, 3.62, 1.32), (3.78, 1.32, 4.1, 1.32), (-4.12, .60, -3.5, 1.7), (1.95, .5, 1.95, .9, .15), (2.65, .5, 2.65, .9, .15)], color=BLUE)
    with m.at(2.30, win[1], 0): window(m, win[2] - win[0], win[3] - win[1], 2, 3, frame=CREAM)
    with m.at(2.30, win[1] - .24, .03), m.at(): flowerbox(m, 1.42, box=BLUE)
    for s, x in ((-1, 1.62 - .27), (1, 2.98 + .27)):
        with m.at(x, win[1] - .03, .075, ry=s * 7): shutter(m, .44, 1.14, BLUE)
    plinth(m, -X, X, holes=[(-.62, .62)])
    m.spot("windowR", 2.3, 1.55, .3)

# --- The house over the shop ------------------------------------------------------------------------
def girdle(m, w, gaps=()):
    """The storey stands on a thick beam with hearts and stars on it, and on the ends of the joists."""
    m.add(beam((-w - .04, F2 + .06, -.09), (w + .04, F2 + .06, -.09), .25, .26, .025, seg=5, wob=.012), "paint", BLUE)
    n = int(2 * w / .62)
    for i in range(n + 1):
        x = -w + .12 + i * (2 * w - .24) / n
        if not any(a < x < b for a, b in gaps): m.add(block(.15, .16, .24, .02).rot(0, 0, R(-3, 3)).move(x, F2 - .13, -.08), "wood", OAK, vary=.08)
        if i < n: m.add(prism((heart(.13, 18) if i % 2 else star(5, .085, .042)), .012, .002, back=False).move(x + (w - .12) / n, F2 + .06, .042), "paint", CREAM)
def pie(m, r=.17):
    m.add(lathe([(0, 0), (r * .8, 0), (r * 1.08, .055), (r * 1.02, .06), (0, .05)], 20), "plain", "#cfd6de", gloss=.5)
    m.add(lathe([(r * .98, .05), (r * 1.02, .075), (r * .92, .085), (0, .10)][::-1], 20), "plain", "#c98a45"); m.add(disc(r * .86, 18).move(0, .088, 0), "plain", "#8a2f3a", gloss=.6)
    for a in (0, 90):
        for q in (-.5, 0, .5): m.add(block(r * 1.7 * sqrt(1 - q * q * .8), .016, .026, .006).move(0, .097, q * r).rot(0, a + 20, 0), "plain", "#d79a52")
def duckling(m, k=1.):
    with m.at(k=k):
        m.add(ball((.075, .055, .095), 12, 8).move(0, .05, 0) + ball(.05, 10, 8).move(0, .125, .045) + ball((.02, .03, .04), 6, 5).move(0, .09, -.09), "plain", "#f0c02c", gloss=.5); m.add(ball((.026, .010, .030), 8, 5).move(0, .118, .095), "plain", "#e07a28")
        for s in (-1, 1): m.add(ball(.009, 6, 4).move(s * .026, .14, .082), "plain", "#1a1412", gloss=.8)
def upstairs(m, w, T, wins, posts, braces, rail=3.30, plate=4.74, gaps=()):
    """One wall of it, seen from the outside. wins: (x0, y0, x1, y1)."""
    wall(m, -w, w, T, wins, color=ROSE, y0=F2 + .02); girdle(m, w, gaps); low = [q for q in wins if q[1] < plate]
    a = -w
    for q in sorted(low): timbers(m, [(a, rail, q[0] - .08, rail, .15)], color=BLUE); a = q[2] + .08
    timbers(m, [(a, rail, w, rail, .15), (-w, plate, w, plate, .20), (-w + .1, F2 + .1, -w + .1, plate + .1, .24), (w - .1, F2 + .1, w - .1, plate + .1, .24), *[(x, F2 + .15, x, plate, .17) for q in low for x in (q[0] - .09, q[2] + .09)], *[(q[0] - .1, rail, q[2] + .1, rail, .13) for q in low], *[(x, F2 + .15, x, plate, .16) for x in posts], *braces], color=BLUE)
bath, live, cook, mum = (-3.58, 3.46, -2.70, 4.40), (-1.24, 3.42, .54, 4.54), (2.08, 3.42, 3.36, 4.48), (GX - .42, 5.17, GX + .42, 5.79)
with m.at(0, 0, Z2):
    upstairs(m, X2, lambda x: top(x, Z2), [bath, live, cook, mum], [1.32], [(-2.52, 2.70, -1.42, 3.22, .14), (.74, 2.72, 1.24, 3.20, .13), (1.40, 3.40, 1.90, 4.62, .14), (-2.50, 4.62, -1.42, 3.42, .14), (.72, 4.62, 1.24, 3.42, .14), (3.56, 2.70, 4.24, 3.22, .13), (-4.24, 2.70, -3.76, 3.22, .13), (2.5, 2.7, 2.5, 3.25, .13), (2.95, 2.7, 2.95, 3.25, .13), (-3.14, 2.7, -3.14, 3.25, .13)], gaps=[(-3.55, -1.2), (-1.1, 1.1)])
    # The bathroom, the living room and the kitchen
    with m.at((bath[0] + bath[2]) / 2, bath[1], 0):
        window(m, .88, .94, 1, 2, frame=CREAM, curtain=.55)
        with m.at(.20, -.028, .09, ry=35): duckling(m, 1.)
        m.add(lathe([(0, 0), (.035, 0), (.035, .11), (.014, .13), (.014, .155), (0, .155)], 10).move(-.24, -.028, .08), "plain", "#5fb0a8", gloss=.6); m.add(lathe([(0, 0), (.03, 0), (.03, .08), (0, .09)], 10).move(-.14, -.028, .09), "plain", "#d8657a", gloss=.6)
    with m.at((live[0] + live[2]) / 2, live[1], 0): window(m, live[2] - live[0], live[3] - live[1], 2, 3, frame=CREAM, casements=3, curtain=.36)
    with m.at((live[0] + live[2]) / 2, live[1] - .24, .03): flowerbox(m, 1.84, ("#e88aa6", "#efe6e0", "#d9493a"), box=BLUE)
    with m.at((cook[0] + cook[2]) / 2, cook[1], 0): window(m, 1.28, 1.06, 2, 3, frame=CREAM, curtain=.30)
    with m.at(cook[0] + .34, cook[1] - .030, .13): pie(m)
    with m.at(cook[2] - .22, cook[1] - .030, .08): pot(m, .075, .12, flower=("#8fbf6a", "#b9d98a"), tall=.17)
    with m.at(cook[2] - .46, cook[1] - .030, .08): pot(m, .065, .10, color="#4b88b4", flower=("#efe6f4", "#c9b0ea"), tall=.14)
    for q, col in ((live, BLUE), (cook, BLUE)):
        for s, x in ((-1, q[0] - .27), (1, q[2] + .27)):
            with m.at(x, q[1] - .03, .075, ry=s * 7): shutter(m, .42, q[3] - q[1] + .06, col, "star" if q is cook else "heart")
    # One's own room: a king post, braces, a round window, and the end of a telescope
    timbers(m, [(x0, y0 + UP, x1, y1 + UP, k) for x0, y0, x1, y1, k in ((-2.75, 2.92, .12, 2.92, .17), (-2.18, 2.3, -2.18, 3.45, .16), (-.36, 2.3, -.36, 3.42, .16), (DX, 4.12, DX, 4.62, .15), (-2.72, 2.35, -2.26, 2.86, .13), (.18, 2.35, -.28, 2.86, .13), (-1.72, 2.32, -1.72, 2.85, .13), (-.80, 2.32, -.80, 2.85, .13), (-2.12, 3.05, -1.74, 3.32, .12), (-.42, 3.05, -.78, 3.32, .12))], color=BLUE)
    with m.at(DX, 3.60 + UP, .02):
        g = disc(.46, 28).rot(90, 0, 0).move(0, 0, -.02); g.uvs(lambda v, uv: np.c_[v[:, 0] / .46, v[:, 1] / .92 + .5]); m.add(g, "window", accent=.30, gloss=.8); m.add(lathe([(.445, -.05), (.60, -.04), (.60, .05), (.555, .085), (.50, .085), (.445, .03)], 28, r=.012, nr=1).rot(90, 0, 0), "paint", YELLOW)
        for a in (0, 90): m.add(block(.045, .92, .04, .010).rot(0, 0, a).move(0, 0, .012), "paint", CREAM)
        a, d = np.array([.02, -.06, -.05]), unit([.62, .42, .66]); at = lambda k: a + d * k
        m.add(tube([at(0), at(.36)], .055, 14), "plain", "#b8322a", gloss=.6); m.add(tube([at(.30), at(.70)], .070, 14), "plain", "#b8322a", gloss=.6); m.add(tube([at(.29), at(.33)], .080, 14) + tube([at(.67), at(.72)], .084, 14), "metal", "#d0a040", gloss=.8); m.add(tube([at(.715), at(.726)], .062, 14), "glass", "#cfe6f2", gloss=.9)
    # Mormor's
    timbers(m, [(GX - 1.05, 5.05, GX + 1.05, 5.05, .14), (GX - .53, 4.8, GX - .53, 5.94, .13), (GX + .53, 4.8, GX + .53, 5.94, .13)], color=BLUE)
    with m.at(GX, mum[1], 0): window(m, .84, .62, 1, 2, frame=CREAM, curtain=.50); m.add(prism(heart(.16, 20), .02, .004, back=False).move(0, .78, .03), "paint", "#c4574a")

# The bay window, where the animals look out
with m.at(-2.375, .74, Z):
    W0, W1, D, HH = .95, .60, .56, 1.42; ring = [(-W0, 0), (-W1, D), (W1, D), (W0, 0)]
    m.add(prism([(-W0 - .06, -.02), (-W1 - .03, D + .07), (W1 + .03, D + .07), (W0 + .06, -.02)], .08, .014).rot(-90, 0, 0).scale([1, 1, -1]).move(0, 0, 0), "paint", BLUE)
    for a, b in zip(ring, ring[1:]):
        L = hypot(b[0] - a[0], b[1] - a[1]); yaw = degrees(atan2(-(b[1] - a[1]), b[0] - a[0])); n = 5 if L > 1 else 3
        with m.at((a[0] + b[0]) / 2, .04, (a[1] + b[1]) / 2, ry=yaw):
            for y, h in ((.035, .07), (HH - .04, .08)): m.add(block(L + .02, h, .08, .012).move(0, y, 0), "paint", CREAM)
            m.add(block(L, .045, .05, .010).move(0, HH - .36, 0), "paint", CREAM)
            for i in range(1, n): m.add(block(.026, HH - .1, .034, .006).move(-L / 2 + L * i / n, HH / 2, 0), "paint", CREAM)
            for y in (.40, .73): m.add(block(L - .04, .026, .032, .006).move(0, y, 0), "paint", CREAM)
            g = grid(lambda u, v: np.stack([(u - .5) * L, .04 + v * (HH - .1), 0 * u - .008], -1), 1, 1); m.add(g, "glass", "#dff0f4", group="glass", trans=.03, shade=False)
    for x, z in ring: m.add(block(.085, HH, .085, .016).rot(0, 45 if z else 0, 0).move(x, .04 + HH / 2, z - (0 if z else -.03)), "paint", CREAM)
    # Panels under it, and little brackets
    for a, b in zip(ring, ring[1:]):
        L = hypot(b[0] - a[0], b[1] - a[1]); yaw = degrees(atan2(-(b[1] - a[1]), b[0] - a[0]))
        with m.at((a[0] + b[0]) / 2 * .97, -.05, (a[1] + b[1]) / 2 * .93, ry=yaw): m.add(boards(L * .98, .34, .035, max(2, round(L / .19))).move(0, -.16, 0), "paint", BLUE, vary=.05)
    for x in (-.42, .42): m.add(prism([(0, 0), (.50, 0), (.44, -.09), (.14, -.20), (.07, -.46), (0, -.50)], .09, .014).rot(0, -90, 0).move(x, -.36, .0), "paint", BLUE)
    m.add(prism([(-W0, .0), (-W1, D * .92), (W1, D * .92), (W0, 0)], .03, .006).rot(-90, 0, 0).scale([1, 1, -1]).move(0, -.37, 0), "paint", mixc(BLUE, "#0c1420", .3))
    # A little tiled hat
    zt, yt, yb, o = .02, HH + .56, HH + .02, .13; O = [(-W0 - o, 0), (-W1 - o * .7, D + o), (W1 + o * .7, D + o), (W0 + o, 0)]; I = [(-.42, 0), (-.34, .05), (.34, .05), (.42, 0)]
    for k in range(3):
        a, b, c, d = np.array([O[k][0], yb, O[k][1]]), np.array([O[k + 1][0], yb, O[k + 1][1]]), np.array([I[k + 1][0], yt, I[k + 1][1]]), np.array([I[k][0], yt, I[k][1]])
        f = lambda u, v, a=a, b=b, c=c, d=d: ((d + (c - d) * u[..., None]) * (1 - v[..., None]) + (a + (b - a) * u[..., None]) * v[..., None]) - np.array([0, .10, 0]) * np.sin(v * pi)[..., None]
        g = grid(f, 8 if k == 1 else 5, 5, thick=.05); g.seed[:] = .37; m.add(g, "tile", RED)
        m.add(tube([d + [0, .02, 0], (a + d) / 2 + [0, -.075, 0], a + [0, .03, 0]], .045, 6, smooth=5), "plaster", mixc(RED, "#e08a60", .25))
    m.add(tube([(W0 + o, yb + .03, 0), (.40, HH + .22, .05), (.42, yt, .02)], .045, 6, smooth=5), "plaster", mixc(RED, "#e08a60", .25)); m.add(block(1.0, .07, .10, .02).move(0, yt, .04), "plaster", RED)
    # Inside: a shelf of friends
    IN = "#8a6a48"
    m.add(prism([(-.92, .46), (-.92, 0), (-.59, -.53), (.59, -.53), (.92, 0), (.92, .46)], .02, 0, back=False).rot(-90, 0, 0).move(0, .035, 0), "inner", "#a07a4e"); m.add(grid(lambda u, v: np.stack([(u - .5) * 1.84, v * 1.46, 0 * u - .46], -1), 4, 4), "inner", lambda p, n: mixc("#7a5638", "#a98154", smooth(0, 1.4, p[:, 1])))
    for s in (-1, 1): m.add(grid(lambda u, v: np.stack([0 * u + s * .92, v * 1.46, -u * .46], -1), 1, 2), "inner", IN)
    m.add(prism([(-.92, .46), (-.92, 0), (-.59, -.53), (.59, -.53), (.92, 0), (.92, .46)], .02, 0).rot(-90, 0, 0).move(0, HH + .03, 0), "inner", "#6a5038")
    m.add(block(1.8, .03, .20).move(0, .86, -.36), "inner", "#6b4a2e")
    for i, x in enumerate((-.78, -.62, -.47, -.28, .30, .46, .60, .76)): h = R(.12, .24); m.add(lathe([(0, 0), (.055, 0), (.06, .02), (.055, h * .8), (.035, h * .9), (.035, h), (0, h)], 6).move(x, .875, -.36), "inner", pick(("#c8553a", "#d9a53a", "#5a9a8a", "#7a6aa8", "#c9b592")))
    with m.at(-.52, .05, .16, ry=18): m.add(lathe([(0, 0), (.19, 0), (.21, .04), (.17, .06), (0, .05)], 12), "inner", "#a8433e"); pet_cat(m, "#d08a44", "inner", asleep=False)
    with m.at(.10, .05, .20, ry=-8): pet_dog(m, "#9a6a40", "inner")
    with m.at(.52, .05, .10, ry=-20): m.add(lathe([(0, 0), (.13, 0), (.13, .16), (0, .16)], 10), "inner", "#4a7a9a")
    with m.at(.52, .21, .10): birdcage(m, .13, .30, "#f0c030", "inner")
    with m.at(-.16, .05, -.18): m.add(lathe([(0, 0), (.12, 0), (.12, .12), (0, .12)], 10), "inner", "#c05a4a")
    with m.at(-.16, .17, -.18): pet_rabbit(m, "#e2dacd", "inner")
    m.add(tube([(.0, HH + .02, .12), (0, HH - .14, .12)], .006, 3), "inner", "#3a3a42"); m.add(lathe([(.10, HH - .24), (.03, HH - .15), (0, HH - .13)][::1], 10).move(0, 0, .12), "inner", "#4a7a5a"); m.add(ball(.035, 8, 6).move(0, HH - .235, .12), "lamp", "#fff0d0", accent=3 / 15, shade=False)
    m.spot("windowL", 0, .7, .8)
for x, y in ((-2.375, 0),): m.solid(-2.375, Z + .3, .80, .34, 0, 2.6)

# The door and what one sees behind it
m.joint("door", "root", (-.50, .14, Z - .07)).joint("flap", "door", (0, .52, Z - .07))
with m.at(0, .14, Z - .07, joint="door", ao=.45):
    for i in range(6):
        x = (i - 2.5) * .165; m.add(block(.158, 1.98, .05, .010).move(x, .995, 0) if i not in (2, 3) else block(.158, 1.60, .05, .010).move(x, 1.185, 0), "paint", YELLOW, vary=.08)
    m.add(block(.32, .05, .05, .008).move(0, .025, 0), "paint", YELLOW)
    for y in (.52, 1.86): m.add(block(.92, .13, .035, .010).move(0, y + .03, .038), "paint", YELLOW, vary=.05); m.add(prism([(-.49, -.025), (.12, -.02), (.20, -.045), (.27, 0), (.20, .045), (.12, .02), (-.49, .025)], .012, .003).move(0, y + .03, .062), "metal", IRON, gloss=.3)
    g = disc(.155, 20).rot(90, 0, 0).move(0, 1.42, .03); g.uvs(lambda v, uv: np.c_[v[:, 0] / .155, (v[:, 1] - 1.42) / .31 + .5]); m.add(g, "window", accent=.0, gloss=.8); m.add(lathe([(.15, .0), (.205, .0), (.20, .035), (.165, .035), (.15, .0)], 20, r=.006).rot(90, 0, 0).move(0, 1.42, .026), "paint", CREAM)
    m.add(block(.022, .31, .02, .004).move(0, 1.42, .038) + block(.31, .022, .02, .004).move(0, 1.42, .038), "paint", CREAM)
    m.add(ball(.034, 10, 7).move(.40, 1.0, .085) + lathe([(.040, .0), (.036, .012), (.013, .02), (.013, .05)], 10).rot(90, 0, 0).move(.40, 1.0, .026), "metal", "#d0a040", gloss=.8); m.add(prism(rrect(.17, .045, .012), .008, .002).move(.18, 1.02, .032), "metal", "#d0a040", gloss=.6)
    # Letters for the cat: a brass paw above its own little door
    for q in paw(.13): m.add(prism(q, .010, 0, back=False).move(0, .70, .034), "metal", "#d0a040", gloss=.6)
    m.add(block(.40, .04, .03, .006).move(0, .40, .04) + block(.04, .38, .03, .006).move(-.18, .21, .04) + block(.04, .38, .03, .006).move(.18, .21, .04), "paint", CREAM)
    m.add(prism(rrect(.326, .328, .014), .022, .005).move(0, .216, 0), "paint", "#7a4a2a", joint="flap")
with m.at(0, .1, Z - .15):
    m.add(grid(lambda u, v: np.stack([(u - .5) * 1.9, 0 * u + .035, -v * 1.7], -1), 2, 2), "inner", "#9a7248"); m.add(grid(lambda u, v: np.stack([(u - .5) * 1.9, v * 2.3, 0 * u - 1.7], -1), 3, 3), "inner", "#b08a5c")
    for s in (-1, 1): m.add(grid(lambda u, v: np.stack([0 * u + s * .95, v * 2.3, -u * 1.7], -1), 2, 2), "inner", "#a07c50")
    m.add(grid(lambda u, v: np.stack([(u - .5) * 1.9, 0 * u + 2.2, -v * 1.7], -1), 1, 1), "inner", "#5a4430"); m.add(prism(ngon(20, .55, 0, .7), .02, .005).rot(-90, 0, 0).move(0, .05, -.85), "inner", "#b84a40")
    for y in (.55, 1.0, 1.45):
        m.add(block(1.5, .035, .22).move(.1, y, -1.56), "inner", "#6b4a2e")
        for x in np.arange(-.55, .8, .15): h = R(.12, .30); m.add(block(R(.08, .13), h, .12, 0).move(x, y + .02 + h / 2, -1.56), "inner", pick(("#c8553a", "#d9a53a", "#5a9a8a", "#7a6aa8", "#d8c8a4", "#4a86b0")))
m.spot("door", 0, .14, Z + .1)
m.add(block(1.62, .17, .74, .05, wob=.01).move(0, .055, Z + .42), "stone", "#9a9288"); m.add(block(1.1, .035, .52, .008).move(0, .155, Z + .46), "straw", "#a8824a")

# The porch: two posts, a tiny shaggy roof, and roses
PH = lambda x, z: 3.02 - .98 * (np.sqrt(x * x + .03) - .17) + .03 * np.sin(z * 2) - .10 * np.clip((np.abs(x) - .75) / .3, 0, 1) ** 2
thatch(m, PH, -1.06, 1.06, 2.9, 4.62, cell=.27, thick=.22, row=.23, straw=(.48, .60), width=(.16, .24), lift=(.02, .055), rimin=.6, under=9)
P0, P1 = 2.1, 4.34
with m.at(0, 0, 0):
    for s in (-1, 1):
        m.add(beam((s * .80, .12, P1), (s * .78, 2.18, P1), .14, .14, .02, seg=4, wob=.008, up=(0, 0, 1)), "paint", BLUE); m.add(rock(.30, .24, .30, 2, .08, .6).move(s * .80, .08, P1), "stone", STONE)
        m.add(tube([(s * .78, 1.62, P1), (s * .66, 1.92, P1), (s * .40, 2.12, P1)], [.045, .055, .045], 6, smooth=6), "paint", BLUE); m.add(beam((s * .79, 2.14, 3.02), (s * .79, 2.14, P1 + .16), .13, .12, .016), "paint", BLUE)
        m.circle(s * .80, P1, .10, 0, 2.3)
        with m.at(s * .50, 2.13, P1 + .02): lantern(m, .92, lamp=0 if s < 0 else 1)
    m.add(beam((-.95, 2.18, P1), (.95, 2.18, P1), .15, .13, .018, seg=3, wob=.006), "paint", BLUE); m.add(prism([(-.72, 2.25), (.72, 2.25), (0, 2.92)], .05, .008).move(0, 0, P1), "paint", mixc(CREAM, BLUE, .10))
    m.add(lathe([(0, -.02), (.235, -.02), (.25, .0), (.25, .03), (.215, .045), (.21, .03), (0, .03)], 24).rot(90, 0, 0).move(0, 2.50, P1 + .05), "paint", BLUE); m.add(disc(.205, 22).rot(90, 0, 0).move(0, 2.50, P1 + .083), "paint", "#efe6d2")
    for q in paw(.27): m.add(prism(q, .02, 0, back=False).move(0, 2.505, P1 + .09), "paint", "#b0563a")
for s, n in ((-1, 7), (1, 6)):
    with m.at(s * .92, 0, P1 + .03, ry=s * 35): climber(m, 0, 2.35, n, .28, (.07, .12), ("#3a6a30", "#6f9a3c"), ("#e07a94", "#efa9b8", "#d95a7c"), .055, .20, wide=.13, keep=lambda x, y, s=s: x * s > -.10)
rp = []
for i in range(120): x = (R(0, 1) ** .7) * pick((-1, 1)) * 1.0; z = 4.50 - R(0, 1) ** 2 * .7; rp.append((x, float(PH(np.array(x), np.array(z))) + .05, z))
rp = np.array(rp); rp = rp[np.abs(rp[:, 0]) > .35]; m.add(leaves(rp, rng.normal(0, 1, (len(rp), 3)) * [1, .3, 1] + [0, -.3, .4], np.tile([0, 1, .5], (len(rp), 1)), rng.uniform(.08, .13, len(rp)), "round"), "leaf", "#557f35", trans=.35, flex=.012, **near); q = rp[::3] + [0, .05, .02]; m.add(flowers(q, np.tile([0, 1, .6], (len(q), 1)) + rng.normal(0, .3, (len(q), 3)), rng.uniform(.04, .07, len(q)), ("#e07a94", "#efa9b8", "#d95a7c"), cup=.7), "leaf", trans=.4, flex=.01, **near)

# --- Sides and back ---------------------------------------------------------------------------------
def gable(right):
    s = 1 if right else -1
    T = (lambda x: top(X2, -x)) if right else (lambda x: top(-X2, x)); w = (-1.62, 1.02, -.42, 2.02) if right else (-1.9, 1.02, -.75, 2.02)
    wall(m, -Z, Z, F2, [w], color=WHITE); mx = (w[0] + w[2]) / 2
    timbers(m, [(-Z, .43, Z, .43), (-Z, 2.27, Z, 2.27, .21), (-Z + .1, .4, -Z + .1, 2.5, .24), (Z - .1, .4, Z - .1, 2.5, .24), (w[0] - .10, .5, w[0] - .10, 2.2), (w[2] + .10, .5, w[2] + .10, 2.2), (1.25, .5, 1.25, 2.2), (w[2] + .15, 1.35, 1.2, 1.35), (1.35, .55, 2.75, 1.95) if right else (1.35, 1.95, 2.75, .55), (w[0] - .05, .93, w[2] + .05, .93, .14), (-2.8, 1.35, w[0] - .15, 1.35, .15)], color=BLUE)
    with m.at(0, 0, OUT):
        u = (-2.15, 3.42, -1.10, 4.46) if right else (-2.25, 3.42, -1.25, 4.40)
        upstairs(m, Z2, T, [u], [.95, 1.95] if right else [1.25, 2.1], [(-.98, 2.70, .85, 3.22, .14), (2.05, 2.70, 2.9, 3.22, .13), (-.90, 4.62, -.1, 3.42, .14), (2.05, 4.62, 2.9, 3.42, .14)] if right else [(-1.05, 2.70, -.3, 3.22, .14), (2.2, 4.62, 2.95, 3.42, .14)])
        timbers(m, [(x0, y0 + UP, x1, y1 + UP, k) for x0, y0, x1, y1, k in ((-1.55, 2.35, -1.55, 3.75, .17), (1.55, 2.35, 1.55, 3.75, .17), (-1.7, 3.80, 1.7, 3.80, .18), (-.72, 2.35, -.72, 3.75, .15), (.72, 2.35, .72, 3.75, .15), (0, 3.9, 0, 5.15, .16), (-1.2, 3.88, -.42, 4.72, .14), (1.2, 3.88, .42, 4.72, .14), (-2.7, 2.36, -1.72, 3.1, .14), (2.7, 2.36, 1.72, 3.1, .14))], color=BLUE)
        with m.at((u[0] + u[2]) / 2, u[1], 0): window(m, u[2] - u[0], u[3] - u[1], 2, 3, frame=CREAM, curtain=.40)
        for k, x in ((-1, u[0] - .25), (1, u[2] + .25)):
            with m.at(x, u[1] - .02, .075, ry=k * 7): shutter(m, .40, u[3] - u[1] + .04, BLUE, "heart" if right else "star")
    with m.at(mx, w[1], 0): window(m, w[2] - w[0], w[3] - w[1], 2, 3, frame=CREAM)
    for k, x in ((-1, w[0] - .24), (1, w[2] + .24)):
        with m.at(x, w[1] - .02, .075, ry=k * 7): shutter(m, .40, 1.04, BLUE, "star" if right else "heart")
    plinth(m, -Z, Z); return mx
with m.at(X, 0, 0, ry=90):   # the street side: loft hatch with a hoist, bicycle
    mx = gable(True)
    with m.at(mx, .78, .03): flowerbox(m, 1.2, ("#e8c23a", "#f0d878", "#e08a3a"), box=BLUE)
    with m.at(0, 2.44 + UP, .05 + OUT):
        for s in (-1, 1): m.add(boards(.54, 1.06, .04, 3).move(s * .285, .60, 0), "paint", YELLOW, vary=.06); m.add(beam((s * .06, .16, .035), (s * .50, .98, .035), .07, .03, .008, up=(1, 0, 0)), "paint", YELLOW); m.add(block(.075, 1.20, .09, .014).move(s * .60, .60, 0), "paint", CREAM)
        m.add(block(1.28, .08, .10, .014).move(0, 1.18, 0) + block(1.28, .07, .13, .014).move(0, .03, .01), "paint", CREAM)
    with m.at(0, UP, OUT):
        m.add(beam((0, 4.02, -.1), (0, 4.06, .82), .15, .13, .02), "wood", OAK); m.add(beam((0, 3.62, .02), (0, 3.98, .46), .09, .08, .014), "wood", OAK)
        m.add(lathe([(0, -.025), (.085, -.025), (.07, 0), (.085, .025), (0, .025)], 12).rot(0, 0, 90).move(0, 3.82, .74), "metal", IRON)
    rope(m, [(0, 3.90 + UP, .90), (0, 4.2, .94), (0, 2.14, .92)], .013); rope(m, [(0, 3.80 + UP, .82), (.05, 4.0, .62), (.10, 2.75, .30)], .011, n=10); m.add(block(.16, .03, .03).move(.10, 2.75, .28), "metal", IRON)
    with m.at(0, 1.72, .92, ry=20): basket(m, .20, .22, squash=1., fill=("straw", "#d2a84a")); m.add(tube([(cos(a) * .22, .22 + sin(a) * .22, 0) for a in np.linspace(0, pi, 9)], .012, 5, uround=True), "rope", "#b99a66")
    with m.at(1.66, .03, .20, ry=0, rx=-6): bicycle(m, "#c0402f")
    m.solid(1.66, .24, .78, .16, 0, .9)
with m.at(-X, 0, 0, ry=-90):   # the garden side: the cat's own staircase, firewood, ivy
    mx = gable(False)
    with m.at(mx, .78, .03): flowerbox(m, 1.15, ("#c8362e", "#e06a86", "#efe6e0"), box=BLUE)
    for i in range(9): x, y = lerp(2.55, .55, i / 8), lerp(.42, 3.22, i / 8); o = OUT * (y > 2.25); m.add(block(.34, .035, .20, .010).move(x, y, .13 + o), "wood", "#9a7248", vary=.10); m.add(prism([(0, 0), (.15, 0), (0, -.12)], .03, .005).rot(0, -90, 0).move(x, y - .016, .03 + o), "wood", OAK)
    m.add(disc(.17, 16).rot(90, 0, 0).move(.22, 3.66, .035 + OUT), "inner", "#1a130e"); m.add(lathe([(.165, 0), (.235, 0), (.225, .05), (.18, .05), (.165, 0)], 18, r=.008).rot(90, 0, 0).move(.22, 3.66, .03 + OUT), "paint", YELLOW); m.add(block(.62, .035, .26, .010).move(.22, 3.44, .15 + OUT), "wood", "#9a7248")
    with m.at(.16, 3.46, .17 + OUT, ry=55): pet_cat(m, "#3f3a40", light="#e6ddcf")
    with m.at(-2.2, .02, .06): woodpile(m, .95, .82, .42)
    m.solid(-2.2, .28, .5, .22, 0, .85)
with m.at(0, 0, -Z, ry=180):   # the back: a low door to the garden, windows, and very old ivy
    W1, W2, DD = (-3.35, 1.02, -2.15, 2.02), (1.95, 1.02, 3.15, 2.02), (-.42, 0, .42, 1.86); wall(m, -X, X, F2, [W1, W2], color=WHITE)
    timbers(m, [(-X, .43, -.55, .43), (.55, .43, X, .43), (-X, 2.27, X, 2.27, .21), (-X + .1, .4, -X + .1, 2.4, .24), (X - .1, .4, X - .1, 2.4, .24), (-.56, 0, -.56, 2.2, .18), (.56, 0, .56, 2.2, .18), (-.56, 1.98, .56, 1.98, .16), *[(x, .5, x, 2.2) for x in (W1[0] - .1, W1[2] + .1, W2[0] - .1, W2[2] + .1)], (-1.95, .55, -.7, 2.1, .15), (1.75, .55, .7, 2.1, .15), (W1[0], .93, W1[2], .93, .14), (W2[0], .93, W2[2], .93, .14), ], color=BLUE)
    with m.at(0, 0, OUT):
        U = [(-3.1, 3.42, -2.1, 4.42), (-.55, 3.42, .55, 4.42), (2.1, 3.42, 3.1, 4.42)]
        upstairs(m, X2, lambda x: top(-x, -Z2), U, [-1.3, 1.3], [(-1.95, 2.70, -1.38, 3.22, .13), (1.95, 2.70, 1.38, 3.22, .13), (-1.95, 4.62, -1.38, 3.42, .13), (1.95, 4.62, 1.38, 3.42, .13), (-4.24, 2.7, -3.28, 3.22, .13), (4.24, 2.7, 3.28, 3.22, .13)])
        for w in U:
            with m.at((w[0] + w[2]) / 2, w[1], 0): window(m, w[2] - w[0], 1.0, 2, 3, frame=CREAM)
        climber(m, 3.9, 5.0, 7, .7, (.15, .24), keep=lambda x, y: x < 4.4 and not (1.95 < x < 3.3 and 3.3 < y < 4.55), y0=2.6)
    for w in (W1, W2):
        with m.at((w[0] + w[2]) / 2, w[1], 0): window(m, 1.2, 1.0, 2, 3, frame=CREAM)
    with m.at(-2.75, .78, .03): flowerbox(m, 1.2, ("#8a6ac0", "#b49ae0", "#efe6f4"), box=BLUE)
    m.add(boards(.92, 1.86, .05, 6).move(0, .97, .03), "paint", "#5f8a50", vary=.06); m.add(ball(.028, 8, 6).move(.33, .98, .09), "metal", "#d0a040", gloss=.7)
    for y in (.45, 1.55): m.add(block(.84, .11, .03, .008).move(0, y, .065), "paint", "#5f8a50"); m.add(prism([(-.42, -.02), (.10, -.016), (.17, -.035), (.22, 0), (.17, .035), (.10, .016), (-.42, .02)], .010, .002).move(0, y, .085), "metal", IRON)
    m.add(block(1.1, .13, .46, .04).move(0, .05, .25), "stone", STONE); plinth(m, -X, X, holes=[(-.6, .6)])
    climber(m, 4.0, 2.75, 8, .8, (.15, .25), keep=lambda x, y: x < 4.35 and not (x < 3.35 and y > .75 and y < 2.2)); climber(m, 1.5, 2.6, 5, .5, (.15, .24), keep=lambda x, y: .72 < x < 1.85 or y > 2.3)
    with m.at(-3.75, 0, .28): barrel(m, .31, .86)
    m.circle(-3.75, .28, .30, 0, .86)
    with m.at(-1.35, 0, .18): hollyhock(m, 1.9)
    with m.at(-1.75, 0, .20): hollyhock(m, 1.55, ("#efd9a0",))

# --- On the roof ------------------------------------------------------------------------------------
cx, cz = 2.10, -.22; h0 = float(H(np.array(cx), np.array(cz + .3)))
with m.at(cx - sin(radians(2.5)) * UP, UP, cz, rz=-2.5):
    m.add(boxuv(block(.84, 2.6, .62, .03, seg=4, wob=.012).move(0, 5.85, 0)), "brick", "#a9553c"); m.add(boxuv(block(.98, .11, .76, .025).move(0, 7.06, 0)), "brick", "#b8654a"); m.add(boxuv(block(1.08, .10, .86, .03).move(0, 7.17, 0)), "mossy", "#9a8f80"); m.add(boxuv(block(.86, .16, .64, .03).move(0, 7.28, 0)), "brick", "#8e4a36")
    for x, h, r in ((-.21, .40, .135), (.22, .30, .12)): m.add(lathe([(r * 1.12, 0), (r, .04), (r * .86, h * .72), (r * 1.10, h * .78), (r * 1.12, h), (r * .82, h), (r * .72, h * .5)], 12, crease=40).move(x, 7.35, 0), "plaster", lambda p, n: mixc("#b8653f", "#3a2c28", smooth(7.55, 7.78, p[:, 1]) * .8))
    m.spot("chimney", -.21, 7.78, 0)
C = curve([(cx + a * .47, cz + b * .36) for a, b in ((-1, -1), (0, -1.05), (1, -1), (1.05, 0), (1, 1), (0, 1.05), (-1, 1), (-1.05, 0))], 22, True); m.add(tube([(x, float(H(np.array(x), np.array(z))) + .02, z) for x, z in np.r_[C, C[:1]]], .10, 7, caps=False), "thatch", "#8a7346")
vx = -3.86; vy = float(H(np.array(vx), np.array(0.)))
m.joint("vane", "root", (vx, vy + .92, 0))
with m.at(vx, vy, 0):
    m.add(tube([(0, -.3, 0), (0, .92, 0)], .017, 6), "metal", IRON); m.add(ball(.05, 8, 6).move(0, .40, 0), "metal", "#c9a040", gloss=.7)
    for a in (0, 90): m.add(rod((-.27, 0, 0), (.27, 0, 0), .018, .018, ends=True).rot(0, a + 20, 0).move(0, .62, 0), "metal", IRON)
    for a in (0, 90, 180, 270): m.add(ball(.026, 6, 4).move(.28, 0, 0).rot(0, a + 20, 0).move(0, .62, 0), "metal", "#c9a040", gloss=.7)
    with m.at(0, .92, 0, joint="vane"):
        K = dict(t=.018, r=.004); m.add(rod((-.42, .02, 0), (.44, .02, 0), .022, .018), "metal", IRON); m.add(prism([(.42, -.055), (.60, .02), (.42, .095)], **K), "metal", "#c9a040", gloss=.6); m.add(prism([(-.40, .02), (-.52, .10), (-.62, .10), (-.52, .02), (-.62, -.06), (-.52, -.06)], **K), "metal", "#c9a040", gloss=.6)
        cat = [(-.21, .06), (-.17, .06), (-.15, .17), (-.05, .165), (.07, .165), (.10, .06), (.14, .06), (.145, .18), (.165, .23), (.225, .245), (.255, .275), (.235, .325), (.235, .375), (.200, .345), (.165, .345), (.13, .375), (.125, .315), (.09, .27), (-.02, .275), (-.14, .27), (-.20, .30), (-.235, .39), (-.215, .46), (-.245, .475), (-.275, .39), (-.255, .28), (-.225, .20)]
        m.add(prism(cat, **K), "metal", IRON)

# --- The sign on its crooked post ---------------------------------------------------------------------
with m.at(4.95, 0, 4.35):
    m.add(tube([(0, -.1, 0), (.04, .9, .02), (-.03, 1.9, -.01), (.03, 3.05, 0)], [.10, .085, .075, .06], 8, smooth=9), "wood", OAK); m.add(ball((.075, .06, .075), 8, 5).move(.03, 3.08, 0), "metal", "#c9a040", gloss=.7)
    for a in range(5): q = a * 72 + 20; m.add(rock(.26, .20, .24, 2, .1, .6).move(sin(radians(q)) * .17, .05, cos(radians(q)) * .17), "mossy", STONE, vary=.12)
    m.add(tube([(.0, 2.78, 0), (.5, 2.86, 0), (1.02, 2.84, 0), (1.12, 2.76, 0), (1.06, 2.70, 0)], .022, 6, smooth=10), "metal", IRON); m.add(tube([(.0, 2.36, 0), (.20, 2.42, 0), (.34, 2.60, 0), (.30, 2.72, 0), (.20, 2.68, 0), (.24, 2.60, 0)], .015, 5, smooth=11), "metal", IRON); m.add(tube([(.30, 2.62, 0), (.50, 2.72, 0), (.62, 2.84, 0)], .014, 5, smooth=5), "metal", IRON)
    for x in (.44, .84): m.add(tube([(x, 2.84, 0), (x, 2.70, 0)], .009, 4), "metal", IRON)
    m.joint("sign", "root", (.64, 2.74, 0)); m.circle(0, 0, .10, 0, 3.0)
    with m.at(.64, 2.74, 0, joint="sign"):
        for x in (-.20, .20): m.add(tube([(x, .0, 0), (x, -.13, 0)], .008, 4), "metal", IRON)
        O = rrect(.88, .84, .30, 5) + [0, -.53]; m.add(prism(O, .06, .012), "paint", BLUE); I = rrect(.74, .70, .25, 5) + [0, -.53]
        for z in (.036, -.036): m.add(prism(I, .014, .003).move(0, 0, z), "paint", "#efe6d2")
        for z, sg in ((.047, 1), (-.047, -1)):
            for q in paw(.52): m.add(prism(q + [0, -.60], .014, 0).move(0, 0, z), "paint", "#b0563a")
            m.add(prism(star(5, .115, .055) + [.225, -.315], .018, 0).move(0, 0, z), "metal", "#e0b040", gloss=.7)
    m.spot("sign", .64, 2.2, .3, 0, "sign")
    with m.at(-.09, 2.05, .0): m.add(tube([(.10, .02, 0), (-.08, .10, 0), (-.18, .06, 0), (-.18, 0, 0)], .012, 5, smooth=6), "metal", IRON)
    with m.at(-.27, 2.06, .0): lantern(m, .85, lamp=2)
    with m.at(.12, 0, .16): pot(m, .11, .17, flower=("#e8c23a", "#f0d878"), tall=.2)

# --- In front of the house -----------------------------------------------------------------------------
with m.at(2.32, .0, Z + .30, ry=1.5):
    bench(m, 1.55, BLUE, back=False); m.solid(0, .24, .78, .20, 0, .47); m.spot("bench", -.1, .47, .26)
    with m.at(.42, .475, .24, ry=-20): pet_cat(m, "#7d7a80", light="#e9e2d6", asleep=True)
    with m.at(-.58, .475, .24): pot(m, .085, .13, flower=("#efe6f4", "#c9b0ea"), tall=.16)
for x, z, h in ((3.62, Z + .42, .62), (3.98, Z + .34, .50)):
    with m.at(x, 0, z, ry=R(0, 90)): milkcan(m, h)
    m.circle(x, z, .17, 0, h)
with m.at(4.68, 0, 2.72): barrel(m, .32, .88)
m.circle(4.68, 2.72, .32, 0, .88)
for x, z, h, c in ((-3.72, Z + .22, 1.95, ("#d8577c", "#e88aa6")), (-4.02, Z + .30, 1.60, ("#efd9a0", "#f4e8c8")), (4.12, Z + .22, 1.85, ("#b8274a", "#d8577c")), (-3.95, Z + .12, 2.1, ("#e07a94",))):
    with m.at(x, 0, z): hollyhock(m, h, c, 10)
seed(5)
flags(m, [(.28, 4.02, .72, .52), (-.46, 4.18, .66, .60), (.10, 4.62, .80, .56), (.72, 4.72, .52, .56), (-.62, 4.86, .60, .52), (.22, 5.22, .66, .54), (-.36, 5.48, .60, .50), (.62, 5.62, .56, .48)], "#a39a8b")
m.solid(0, 0, X + .06, Z + .04, 0, 2.3); m.solid(0, 0, X2 + .06, Z2 + .04, 2.3, 6 + UP)

def crooked(p):
    """Nothing in this house has been straight since it was built."""
    x, y, z = p.T; g = np.clip(y, 0, 1.2) / 1.2; return np.stack([x + (.085 * np.sin(.62 * y) + .020 * y) * g, y + .065 * np.sin(x * .8 + .5) * smooth(.3, 2.6, y), z + .05 * np.sin(.8 * y + .5 * x) * g], 1)
# A dark board behind the planks of the door, but not behind the flap: nobody shall look into the house through the joints
with m.at(0, .14, Z - .07, joint="door", ao=.45):
    for x, w, y0 in ((-.33, .33, .01), (.33, .33, .01), (0, .335, .39)): m.add(block(w, 1.975 - y0, .012, 0).move(x, (y0 + 1.975) / 2, -.010), "paint", "#6f5312")
# The door hangs in a frame of its own, with a sill
with m.at(0, 0, Z - .04):
    for x in (-1, 1): m.add(block(.090, 2.12, .11, .010).move(x * .543, 1.10, 0), "paint", BLUE)
    m.add(block(1.17, .06, .11, .010).move(0, 2.160, 0), "paint", BLUE); m.add(block(1.13, .06, .30, .010).move(0, .112, -.02), "wood", "#8a6a45")
m.warp(crooked)
m.build()
