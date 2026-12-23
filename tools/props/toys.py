"""Things to play with, sit on, open and carry about."""
from bits import *
from sea import crate_
CREAM, OAK, IRON, STONE, GOLD, RED, BLUE = "#ece5d8", "#7a5b3e", "#3a3a42", "#8d877d", "#d0a040", "#c8382e", "#4b88b4"

def swing():
    """A board on two ropes under a stout branch that comes from +x. Joint seat (at the branch, 3.68 m up): swings along z."""
    m = Build("swing"); H = 3.68; m.joint("seat", "root", (0, H, 0)); C = curve([(6.5, 2.5, 0), (5.4, 3.35, .05), (3.4, 3.70, -.05), (1.4, 3.80, .03), (0, 3.80, 0), (-1.2, 3.92, .08), (-2.2, 4.25, .02)], 26)
    m.add(tube(C, [.34, .25, .185, .15, .13, .09, .03], 9), "bark", "#7a6654"); [m.add(tube(q, [.06, .035, .008], 6, smooth=7), "bark", "#7a6654") for q in ([(3.0, 3.74, 0), (2.6, 4.15, .35), (2.3, 4.6, .6)], [(1.2, 3.80, 0), (.8, 4.15, -.4), (.2, 4.35, -.8)], [(-1.0, 3.9, .05), (-1.3, 4.0, .5), (-1.7, 4.3, .9)])]
    for q, n in (((2.3, 4.6, .6), 26), ((.2, 4.35, -.8), 26), ((-1.7, 4.3, .9), 24), ((-2.2, 4.25, .0), 26)): P = np.array(q) + rng.normal(0, .30, (n, 3)) * [1, .7, 1]; m.add(leaves(P, rng.normal(0, 1, (n, 3)) + [0, -.4, 0], rng.normal(0, .5, (n, 3)) + [0, 1, 0], rng.uniform(.16, .28, n), "round"), "leaf", lambda v, nn: mixc("#5f8f34", "#94b850", smooth(-.5, .5, noise(v.astype(np.float32), 2.1, 3))), trans=.35, flex=.05, shade=False)
    with m.at(joint="seat"):
        for s in (-1, 1): m.add(tube([(s * .31, H + .02, 0), (s * .31, 2.0, 0), (s * .31, .47, 0)], .014, 6, uround=True), "rope", "#cdb280"); m.add(ball((.030, .030, .030), 8, 5).move(s * .31, .425, 0), "rope", "#cdb280")
        m.add(block(.76, .045, .25, .012).move(0, .47, 0), "paint", RED); m.add(prism(heart(.12, 16), .012, 0, back=False).rot(-90, 0, 0).move(0, .497, 0), "paint", CREAM)
    for s in (-1, 1):
        for k in range(3): m.add(tube([(s * .31 + (k - 1) * .028, 3.80 + cos(a) * .152, sin(a) * .152) for a in np.linspace(0, TAU, 15)], .015, 5, caps=False, uround=True), "rope", "#cdb280")
    for x, z in ((-.55, .35), (.6, .5), (.75, -.4), (-.8, -.3)): turf(m, x, z, .14, 7, .2)
    m.spot("seat", 0, .50, 0, 0, "seat").spot("push", 0, 0, -1.3); m.build(near=.3, far=2)

def seesaw():
    """3.3 m along x over a log. Joint plank tilts about z."""
    m = Build("seesaw"); H = .52; m.joint("plank", "root", (0, H, 0)); m.add(tube([(0, .24, -.42), (0, .24, .42)], .255, 14), "bark", "#8a6d50"); [m.add(disc(.235, 14).rot(s * 90, 0, 0).move(0, .24, s * .424), "wood", "#d2b080") for s in (-1, 1)]
    for s in (-1, 1): m.add(rock(.3, .2, .34, 2, .1, .5).move(s * .30, .05, .2 * s), "mossy", STONE)
    with m.at(joint="plank"):
        m.add(beam((-1.65, H + .02, 0), (1.65, H + .02, 0), .055, .25, .012, seg=3, wob=.003), "paint", CREAM); [m.add(block(.20, .008, .252, 0).move(x, H + .051, 0), "paint", RED) for x in (-1.0, -.6, .6, 1.0)]
        for s in (-1, 1): m.add(block(.36, .04, .30, .014).move(s * 1.46, H + .068, 0), "paint", RED if s < 0 else BLUE); m.add(tube([(s * 1.16, H + .02, -.10), (s * 1.16, H + .30, -.11), (s * 1.16, H + .32, .11), (s * 1.16, H + .02, .10)], .016, 6, smooth=12), "metal", "#a8aeb6", gloss=.5); m.add(tube([(s * 1.16, H + .305, -.12), (s * 1.16, H + .315, .12)], .024, 7), "plain", "#33323a")
        m.add(block(.14, .10, .30, .02).move(0, H - .03, 0), "metal", IRON)
    m.circle(0, 0, .30, 0, .50); m.spot("left", -1.46, H + .09, 0, pi / 2, "plank").spot("right", 1.46, H + .09, 0, -pi / 2, "plank"); m.build()

def toyball():
    """Beach ball, r .22, origin in its middle."""
    m = Build("ball"); r = .22; g = ball(r, 24, 14); a = np.arctan2(g.v[:, 0], g.v[:, 2]); out = []
    for i in range(6): q = ball(r, 4, 14); t = np.arctan2(q.n[:, 0], q.n[:, 2]); s = grid(lambda u, v, i=i: r * np.stack([np.sin(v * pi) * np.sin((i + u) * TAU / 6), np.cos(v * pi), np.sin(v * pi) * np.cos((i + u) * TAU / 6)], -1), 5, 14); s.n = s.v / r; m.add(s, "plain", ("#c8382e", "#efe6d8", "#3f84b8", "#efe6d8", "#e8b32e", "#efe6d8")[i], gloss=.45)
    for s in (-1, 1): m.add(ball((.036, .008, .036), 10, 3, bottom=pi / 2).rot(0 if s > 0 else 180, 0, 0).move(0, s * r * .985, 0), "plain", "#efe6d8", gloss=.45)
    m.meta["radius"] = r; m.build(ground=None, near=.01, far=.02)

def bell():
    """Brass bell on a post with a little roof, 2.25 m. Joint bell."""
    m = Build("bell"); m.add(beam((-.32, -.3, 0), (-.32, 2.05, 0), .13, .13, .02, seg=3, wob=.005, up=(0, 0, 1)), "paint", CREAM); m.add(beam((-.42, 1.90, 0), (.42, 1.90, 0), .10, .10, .016), "paint", CREAM); m.add(beam((-.32, 1.42, 0), (.12, 1.88, 0), .08, .07, .012, up=(0, 0, 1)), "paint", CREAM)
    for s in (-1, 1): m.add(boards(1.06, .34, .03, 3, upright=False).rot(-90, 0, 0).rot(s * 32, 0, 0).move(0, 2.10, s * .135), "wood", "#9a6f48", vary=.08)
    m.add(block(1.08, .05, .07, .014).move(0, 2.21, 0), "wood", OAK); m.joint("bell", "root", (.10, 1.82, 0)); m.joint("clapper", "bell", (.10, 1.72, 0))
    with m.at(.10, 1.82, 0, joint="bell"): m.add(lathe([(.02, .0), (.05, -.01), (.085, -.04), (.115, -.12), (.13, -.22), (.165, -.31), (.20, -.35), (.195, -.365), (.15, -.34), (.10, -.2), (.06, -.08)][::-1], 22, crease=50), "metal", GOLD, gloss=.9); m.add(tube([(sin(a) * .137, -.235, cos(a) * .137) for a in np.linspace(0, TAU, 23)], .007, 4, caps=False), "metal", GOLD, gloss=.8); m.add(tube([(-.05, .03, 0), (-.03, .0, 0), (.03, 0, 0), (.05, .03, 0)], .014, 5), "metal", IRON)
    with m.at(.10, 1.82, 0, joint="clapper"): m.add(tube([(0, -.08, 0), (0, -.32, 0)], .010, 5), "metal", IRON); m.add(ball(.034, 9, 6).move(0, -.345, 0), "metal", IRON); rope(m, [(0, -.37, 0), (.01, -.62, .01), (0, -.86, 0)], .012, 6); m.add(ball((.035, .05, .035), 8, 6).move(0, -.90, 0), "cloth", RED)
    for a in range(4): m.add(rock(.24, .17, .2, 2, .1, .5).move(-.32 + .17 * sin(a * 1.6), .03, .17 * cos(a * 1.6)), "mossy", STONE, vary=.08)
    turf(m, -.1, .2, .1, 6, .18); m.circle(-.32, 0, .13, 0, 2.2, noTop=True); m.spot("bell", .10, 1.55, 0, 0, "bell").spot("stand", .1, 0, .8, pi); m.build()

def kite():
    """A dragon of paper that flies by itself. Joints: line (from the peg, 1 m along +y), kite, and it has a face."""
    m = Build("kite"); m.joint("line", "root", (0, .20, 0)).joint("kite", "root", (0, 9, 0)); m.add(tube([(0, -.2, 0), (0, .30, 0)], [.03, .022], 7), "wood", "#b98d58"); m.add(tube([(sin(a) * .035, .20 + a * .004, cos(a) * .035) for a in np.linspace(0, TAU * 3, 26)], .010, 4), "rope", "#efe6d8")
    m.add(tube([(0, .20, 0), (0, 1.20, 0)], .0075, 4, caps=False), "plain", "#efe6d8", joint="line", shade=False)
    with m.at(0, 9, 0, joint="kite"):
        O = np.array([(0, .95), (.62, .22), (0, -.85), (-.62, .22)]); Z = lambda x, y: .02 - .16 * np.abs(x) ** 1.3
        for i, c in enumerate(("#e8b32e", "#d8453a", "#e8b32e", "#d8453a")):
            A, B = O[i], O[(i + 1) % 4]; g = grid(lambda u, v: np.stack([(A[0] * (1 - u) + B[0] * u) * v, .22 * (1 - v) + (A[1] * (1 - u) + B[1] * u) * v, Z((A[0] * (1 - u) + B[0] * u) * v, 0)], -1), 5, 5).face(0, 0, 1); m.add(g, "paper", c, trans=.6, shade=False)
        m.add(tube([(0, .97, .03), (0, -.87, .03)], .010, 5) + tube([(-.63, .22, -.07), (-.3, .22, -.01), (0, .22, .03), (.3, .22, -.01), (.63, .22, -.07)], .009, 5), "wood", "#c8a878", shade=False)
        for s in (-1, 1): m.add(prism(ngon(14, .115), .012, 0, back=False).move(s * .19, .30, .012), "paper", CREAM, shade=False); m.add(prism(ngon(12, .052), .012, 0, back=False).move(s * .175, .285, .024), "paper", "#2a2630", shade=False)
        m.add(tube([(-.18, .04, .035), (-.08, -.03, .045), (.08, -.03, .045), (.18, .04, .035)], .016, 5, smooth=9), "paper", "#2a2630", shade=False)
        for s in (-1, 1): m.add(grid(lambda u, v, s=s: np.stack([s * (.62 + .30 * v) + .03 * np.sin(v * 9), .22 - .18 * v + (u - .5) * .16 * (1 - .6 * v), -.07 - 0 * u], -1), 2, 5).face(0, 0, 1), "flag", "#4f9ad0", trans=.5, flex=lambda v, s=s: .10 * np.clip(np.abs(v[:, 0]) - .62, 0, 1) / .3, shade=False)
        tail = grid(lambda u, v: np.stack([(u - .5) * .10 * (1 - .4 * v) + .10 * np.sin(v * 7), -.85 - 2.9 * v, .02 + 0 * u], -1), 2, 30).face(0, 0, 1); m.add(tail, "flag", "#efe6d8", trans=.5, flex=lambda v: .34 * np.clip((-.85 - v[:, 1]) / 2.9, 0, 1), shade=False)
        for i in range(6):
            y = -1.15 - i * .46; x = .10 * sin((-.85 - y) / 2.9 * 7)
            for s in (-1, 1): m.add(prism([(0, 0), (s * .15, .075), (s * .15, -.075)], .008, 0).move(x, y, .02), "flag", ("#4f9ad0", "#e8b32e", "#d8453a")[i % 3], trans=.5, flex=.34 * (-.85 - y) / 2.9, shade=False)
    m.spot("kite", 0, 9, 0, 0, "kite").spot("peg", 0, .2, 0); m.build(near=.2, far=.8)

def bun(m, r=.055):
    """Kanelsnegl."""
    m.add(lathe([(r * .95, 0), (r * 1.05, r * .35), (r * .9, r * .75), (0, r * .8)], 12, crease=70), "plain", "#c08444"); m.add(tube([(sin(a) * r * (.12 + .75 * a / (TAU * 2.2)), r * .80, cos(a) * r * (.12 + .75 * a / (TAU * 2.2))) for a in np.linspace(0, TAU * 2.2, 24)], r * .12, 4), "plain", "#7a4422", shade=False); m.add(ball((r * .45, r * .12, r * .42), 8, 3, bottom=pi / 2).move(r * .1, r * .80, 0), "plain", "#f2ebe0", gloss=.5, shade=False)
def picnic():
    """A checked rug 2.1 x 1.8 m with everything on it."""
    m = Build("picnic"); W, D = 2.1, 1.8; f = lambda x, z: .022 + .016 * np.sin(x * 4.2 + z * 2) * np.sin(z * 3.6 + 1) + .05 * np.clip((np.abs(x) - .92) / .13, 0, 1) ** 2 * (np.sin(z * 7) > .2); nx, nz = 14, 12
    for i in range(nx):
        for j in range(nz): k = (i % 2) + (j % 2); m.add(grid(lambda u, v: np.stack([(i + u) / nx * W - W / 2, f((i + u) / nx * W - W / 2, (j + v) / nz * D - D / 2), (j + v) / nz * D - D / 2], -1), 1, 1).face(0, 1, 0), "cloth", (CREAM, "#dd8478", RED)[k], ao=.6, shade=False)
    n = 62; m.add(leaves([(-W / 2 + (i + .5) / 31 * W, .02, s * D / 2) for s in (-1, 1) for i in range(31)], [(R(-.2, .2), -.05, s) for s in (-1, 1) for i in range(31)], [(0, 1, 0)] * n, .07, "petal"), "cloth", CREAM, group="near", shade=False)
    with m.at(-.45, .02, -.40, ry=20):
        basket(m, .26, .26, color="#b98a4a", rim=True, handle=True); m.add(ball((.22, .05, .17), 12, 4, bottom=pi / 2).move(0, .22, 0), "cloth", CREAM); [m.add(ball((.055, .05, .055), 9, 6).move(x, .27, z), "plain", c, gloss=.4) for x, z, c in ((-.08, .04, "#c8382e"), (.05, .07, "#8fae3a"), (.10, -.04, "#c8382e"))]; m.add(lathe([(.045, .0), (.046, .16), (.018, .20), (.018, .27), (.022, .275)], 10).rot(0, 0, -22).move(-.06, .24, -.06), "glass", "#4f8a5a", group="glass", trans=.5, shade=False)
    with m.at(.42, .025, .20): m.add(lathe([(.20, 0), (.215, .014), (.205, .020), (.12, .010), (0, .010)], 20), "plain", "#e8e2d6", gloss=.5); [bun_at(m, sin(a) * .105, .012, cos(a) * .105) for a in np.linspace(0, TAU, 6)[:-1]]; bun_at(m, 0, .055, 0)
    with m.at(.62, .02, -.45): m.add(lathe([(.055, 0), (.058, .01), (.058, .24), (.045, .27)], 14, r=.01), "paint", "#4b88b4", gloss=.4); m.add(lathe([(.048, .27), (.050, .34), (.044, .355), (0, .358)], 14, crease=50), "plain", "#e8e2d6", gloss=.5); m.add(lathe([(.0585, .10), (.0585, .16)], 14), "plain", CREAM)
    for x, z, c in ((.18, -.30, RED), (.86, -.05, "#e8b32e"), (-.12, .52, BLUE)):
        with m.at(x, .02, z): m.add(lathe([(.030, 0), (.040, .075), (.036, .075), (.028, .008), (0, .008)], 12, crease=45), "plain", c, gloss=.5); m.add(disc(.035, 12, .058), "plain", "#8a4a2a" if c != RED else "#e8c86a", gloss=.5); m.add(tube([(.038, .06, 0), (.062, .055, 0), (.058, .025, 0), (.034, .02, 0)], .006, 5), "plain", c, gloss=.5)
    with m.at(-.62, .025, .38): m.add(lathe([(.06, 0), (.13, .055), (.125, .055), (.05, .012), (0, .012)], 16, crease=45), "plain", "#e8e2d6", gloss=.5); [m.add(lathe([(0, 0), (.018, .012), (.020, .024), (.010, .034), (0, .035)], 7).rot(R(0, 180), R(0, 90), 0).move(R(-.06, .06), .05 + R(0, .03), R(-.06, .06)), "plain", "#d03028", gloss=.5) for _ in range(11)]
    m.joint("flag", "root", (.14, .34, .05)); m.add(lathe([(.045, 0), (.04, .018), (.008, .022)], 10).move(.14, .02, .05), "wood", "#c8a878"); m.add(tube([(.14, .03, .05), (.14, .36, .05)], .005, 5), "plain", CREAM); g = grid(lambda u, v: np.stack([.145 + u * .15, .355 - v * .115, .05 + 0 * u], -1), 5, 3, size=(1, 1)); m.add(g, "dannebrog", "#ffffff", joint="flag", trans=.5, flex=lambda v: .02 * (v[:, 0] - .145) / .15, shade=False)
    m.add(ball((.20, .07, .15), 12, 6).rot(0, 25, 0).move(-.72, .08, -.30), "cloth", "#7aa84f"); m.spot("sit", 0, .03, .55, pi).spot("buns", .42, .08, .20); m.build(near=.12, far=.8)
def bun_at(m, x, y, z):
    with m.at(x, y, z, ry=R(0, 360)): bun(m)

def campfire():
    """Ring of stones, logs and flames: joint flame (its scale is how well it burns). Bread on sticks."""
    m = Build("campfire"); m.joint("flame", "root", (0, .10, 0)); n = 11
    for i in range(n): a = i / n * TAU; m.add(rock(.30 * R(.85, 1.15), .20 * R(.9, 1.2), .24, 3, .11, .5).rot(R(-8, 8), degrees(a), R(-8, 8)).move(sin(a) * .52, .06, cos(a) * .52), "stone", mixc("#8d877d", pick(("#b0a698", "#6f6c70")), R(.1, .8)), vary=.08)
    m.add(ball((.46, .07, .46), 16, 4, bottom=pi / 2), "sand", "#3a3230"); m.add(ball((.22, .05, .22), 10, 3, bottom=pi / 2).move(0, .055, 0), "lamp", "#4a2a1c", accent=0)
    for i in range(6): a = i / 6 * TAU + .2; m.add(tube([(sin(a) * .40, .05, cos(a) * .40), (sin(a) * .20, .20, cos(a) * .20), (-sin(a) * .02, .40, -cos(a) * .02)], [.050, .046, .034], 7), "bark", lambda p, nn: mixc("#2a201c", "#8a6d50", smooth(.10, .36, np.hypot(p[:, 0], p[:, 2])))); m.add(disc(.045, 8).rot(100, 0, 0).rot(0, degrees(a), 0).move(sin(a) * .405, .052, cos(a) * .405), "wood", "#c8a070")
    with m.at(joint="flame"):
        for i, (w, h, x, z) in enumerate(((.42, .95, 0, 0), (.34, .72, .08, .06), (.32, .66, -.09, .04), (.30, .58, .02, -.10))):
            for q in range(2): g = grid(lambda u, v: np.stack([(u - .5) * w, .06 + v * h, 0 * u], -1), 2, 6); g.uv = np.c_[g.uv[:, 0] / g.uv[:, 0].max() * 2 - 1, g.uv[:, 1] / g.uv[:, 1].max()]; g.seed[:] = (i * .23 + q * .11) % 1; m.add(g.rot(0, q * 90 + i * 37, 0).move(x, 0, z), "fire", "#ffffff", shade=False)
    for a, L in ((.7, .95), (2.5, .9)):   # snobroed
        d = np.array([sin(a), 0, cos(a)]); p, q = d * .92 + [0, -.05, 0], d * .30 + [0, .62, 0]; m.add(tube([p, (p + q) / 2 + [0, .02, 0], q], .010, 5), "bark", "#8a6d50"); f = frame(q - p); t = np.linspace(0, TAU * 4.5, 40); m.add(tube([p + (q - p) * (.76 + .22 * k / 39) + (f[:, 1] * cos(x) + f[:, 2] * sin(x)) * .022 for k, x in enumerate(t)], .017, 5), "plain", "#d8a458")
    m.circle(0, 0, .56, 0, .62, noTop=True); m.spot("fire", 0, .20, 0).spot("sit", 0, 0, 1.5, pi); m.build(near=.2, far=1)

def bunting():
    """Half a metre of paper flags along +x, hung up by bunting() in src/world/props.js."""
    m = Build("bunting"); m.add(tube([(0, 0, 0), (.5, 0, 0)], .005, 4, caps=False), "plain", CREAM, shade=False)
    for x in (.06, .31): g = grid(lambda u, v: np.stack([x + u * .15, -.004 - v * .115, 0 * u], -1), 4, 3, size=(1, 1)).face(0, 0, 1); m.add(g, "dannebrog", "#ffffff", trans=.55, flex=lambda v: .035 * np.clip(-v[:, 1] / .115, 0, 1), shade=False)
    m.build(ground=None, near=.01, far=.02)

def balloon():
    """Tinted, tied to a stone. Joints balloon and line (1 m along +y)."""
    m = Build("balloon"); m.joint("line", "root", (0, .08, 0)).joint("balloon", "root", (0, 1.35, 0)); m.add(rock(.12, .09, .11, 2, .1, .4).move(0, .035, 0), "stone", STONE); m.add(tube([(0, .08, 0), (0, 1.08, 0)], .003, 3, caps=False), "plain", CREAM, joint="line", shade=False)
    with m.at(0, 1.35, 0, joint="balloon"): m.add(lathe([(.022, -.012), (.010, .014), (.022, .032), (.085, .085), (.145, .17), (.172, .265), (.165, .345), (.125, .415), (.06, .452), (0, .460)], 18, crease=80), "accent", "#f4efe8", gloss=.75, trans=.45); m.add(tube([(sin(a) * .014, .010, cos(a) * .014) for a in np.linspace(0, TAU, 8)], .006, 4, caps=False), "accent", "#f4efe8")
    m.spot("balloon", 0, 1.62, 0, 0, "balloon"); m.build(near=.05, far=.3)

def crate(): m = Build("crate"); crate_(m, .62, icon_="star"); m.solid(0, 0, .31, .31, 0, .50); m.build()
def barrel_(): m = Build("barrel"); barrel(m, .32, .88, water=False, lid=True); m.circle(0, 0, .34, 0, .90); m.build()
def bucket_(): m = Build("bucket"); bucket(m, .15, .27, color="#8fa6b0", water=True, handle=70); m.build()
def wheelbarrow():
    m = Build("wheelbarrow"); m.joint("wheel", "root", (0, .19, .62)); g = "#4d8a5a"
    with m.at(0, .19, .62, ry=90, joint="wheel"): wheel(m, .19, 6, .05, CREAM, "#33323a", .035)
    for s in (-1, 1): m.add(tube([(s * .05, .19, .62), (s * .20, .30, .20), (s * .27, .42, -.40), (s * .28, .56, -.85)], .020, 6, smooth=10), "wood", "#b98d58"); m.add(tube([(s * .28, .545, -.80), (s * .28, .58, -.95)], .026, 7), "plain", RED); m.add(tube([(s * .24, .38, -.22), (s * .26, .0, -.30)], .018, 5), "wood", "#b98d58")
    P = [(-.17, .36, .46), (.17, .36, .46), (.23, .40, -.34), (-.23, .40, -.34)]; Q = [(-.33, .64, .66), (.33, .64, .66), (.33, .60, -.46), (-.33, .60, -.46)]
    for i in range(4): j = (i + 1) % 4; A = np.array([P[i], P[j], Q[i], Q[j]]); g_ = grid(lambda u, v: (A[0] * (1 - u)[..., None] + A[1] * u[..., None]) * (1 - v)[..., None] + (A[2] * (1 - u)[..., None] + A[3] * u[..., None]) * v[..., None], 2, 2); c = A.mean(0) - [0, 0, .05]; g_.face(*(c * [1, 0, 1])); m.add(g_, "paint", g, gloss=.25); b = g_.copy(); b.v = b.v - b.n * .012; b.n = -b.n; m.add(b, "paint", g)
    m.add(grid(lambda u, v: np.stack([(u - .5) * .4, .37 + .04 * v * 0 + .0 * u, .46 - v * .8], -1), 1, 1).face(0, 1, 0), "paint", g); m.add(tube([*Q, Q[0]], .014, 5), "metal", "#a8aeb6"); 
    h = grid(lambda u, v: np.stack([(u - .5) * .56, .56 + .15 * np.sin(u * pi) * np.sin(v * pi) + .02 * np.sin(u * 17 + v * 9), .56 - v * .94], -1), 7, 9).face(0, 1, 0); m.add(h, "sand", "#6a4a34"); [pumpkin(m, x, .66, z, r, c) for x, z, r, c in ((-.07, .14, .15, "#d9802e"), (.13, -.16, .12, "#d9802e"), (-.12, -.22, .10, "#e0a83a"))]
    m.solid(0, .05, .33, .60, 0, .62, noTop=True); m.build()
def pumpkin(m, x, y, z, r, c):
    g = ball((r, r * .74, r), 21, 8); a = np.arctan2(g.v[:, 0], g.v[:, 2]); g.v[:, [0, 2]] *= (1 - .10 * np.abs(np.cos(a * 3.5)) ** 4)[:, None]; m.add(g.move(x, y, z), "plain", c, gloss=.25); m.add(tube([(x, y + r * .62, z), (x + r * .08, y + r * 1.0, z)], [r * .13, r * .09], 6), "wood", "#6a7a3a")
def basket_eggs():
    m = Build("basket_eggs"); basket(m, .17, .16, color="#b98a4a", rim=True, handle=True); m.add(ball((.145, .05, .12), 12, 4, bottom=pi / 2).move(0, .10, 0), "straw", "#d8b050")
    for i in range(9): a = i * 2.4; r = .09 * sqrt((i + .3) / 9); m.add(ball((.029, .037, .029), 9, 6).rot(R(40, 100), R(0, 180), 0).move(sin(a) * r, .155 + (.022 if i < 3 else 0), cos(a) * r * .85), "plain", pick(("#efe2cf", "#d9a57e", "#c9e0d8", "#f2ead8")), gloss=.2)
    m.build()

def treasure_chest():
    """Iron-bound oak chest, .95 m wide. Joint lid (open 0..1); lamp 0 is the gold."""
    m = Build("treasure_chest"); W, D, H = .95, .60, .42; m.joint("lid", "root", (0, H, -D / 2)); W_ = "#9a6a3e"
    for z, ry in ((D / 2, 0), (-D / 2, 180)): m.add(boards(W, H - .04, .045, 3, upright=False).rot(0, ry, 0).move(0, H / 2 + .02, z - .022 * np.sign(z)), "wood", W_, vary=.06)
    for s in (-1, 1): m.add(boards(D - .09, H - .04, .045, 3, upright=False).rot(0, s * 90, 0).move(s * (W / 2 - .022), H / 2 + .02, 0), "wood", W_, vary=.06)
    m.add(block(W + .03, .05, D + .03, .012).move(0, .025, 0), "wood", "#7a5030"); m.add(block(W - .1, .02, D - .1, 0).move(0, .16, 0), "inner", "#2a1a10")
    iron = "#5a5660"
    for x in (-.33, .33): m.add(block(.075, H, .012, 0).move(x, H / 2, D / 2 + .004), "metal", iron); m.add(block(.075, H, .012, 0).move(x, H / 2, -D / 2 - .004), "metal", iron); [m.add(ball((.012, .012, .008), 6, 3, bottom=pi / 2).rot(90, 0, 0).move(x, y, D / 2 + .010), "metal", GOLD) for y in (.08, .22, .36)]
    for sx in (-1, 1):
        for sz in (-1, 1): m.add(block(.055, H, .055, .008).move(sx * (W / 2 - .015), H / 2, sz * (D / 2 - .015)), "metal", iron)
        m.add(tube([(sx * (W / 2 + .01), .26, -.09), (sx * (W / 2 + .045), .22, -.07), (sx * (W / 2 + .045), .22, .07), (sx * (W / 2 + .01), .26, .09)], .013, 6, smooth=9), "metal", iron)
    a = np.linspace(0, pi, 9); arc = np.c_[np.cos(a) * D / 2, np.sin(a) * .23]
    with m.at(0, H, 0, joint="lid"):
        for i in range(8): p, q = arc[i], arc[i + 1]; m.add(beam((-W / 2, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2), (W / 2, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2), .035, np.linalg.norm(p - q) + .006, .006, up=(0, sin((a[i] + a[i + 1]) / 2), cos((a[i] + a[i + 1]) / 2))), "wood", W_, vary=.08)
        for x in (-W / 2 + .025, W / 2 - .025): m.add(prism(np.r_[arc, arc[:1]][:, [0, 1]], .045, .006).rot(0, -90, 0).move(x, 0, 0), "wood", W_)
        for x in (-.33, .33): m.add(tube(np.c_[np.full(9, x), arc[:, 1] * 1.075 + .002, arc[:, 0] * 1.065], .020, 4, caps=False, squash=.5), "metal", iron)
        m.add(block(.15, .15, .03, .012).move(0, -.02, D / 2 + .018), "metal", GOLD, gloss=.8)
    m.add(prism(np.r_[ngon(9, .020, 0)[2:8], [(-.012, -.05), (.012, -.05)]], .008, 0, back=False).move(0, H - .01, D / 2 + .036), "inner", "#15100c")
    g = grid(lambda u, v: np.stack([(u - .5) * (W - .10), .30 + .13 * np.sin(u * pi) ** .7 * np.sin(v * pi) ** .7, (v - .5) * (D - .10)], -1), 10, 7).face(0, 1, 0); m.add(g, "lamp", "#d8a636", accent=0, gloss=.7)
    for i in range(34): u, v = R(.08, .92), R(.1, .9); y = .305 + .13 * (sin(u * pi) * sin(v * pi)) ** .7; m.add(lathe([(.030, 0), (.032, .003), (.030, .007), (0, .007)], 9).rot(R(-35, 35), 0, R(-35, 35)).move((u - .5) * (W - .14), y, (v - .5) * (D - .14)), "lamp", pick(("#e8bc48", "#d8a030", "#f0cc68")), accent=0, gloss=.8)
    for x, z, c, r in ((-.2, .08, "#d0304a", .035), (.16, -.05, "#3f9ac8", .040), (.28, .12, "#4fae6a", .030)): m.add(ball(r, 5, 3).move(x, .44, z), "plain", c, gloss=.9)
    m.add(tube([(-.05 + sin(a) * .085, .45 + .02 * cos(a * 2), .12 + cos(a) * .07) for a in np.linspace(0, TAU, 16)], .011, 6, caps=False), "plain", "#efe8dc", gloss=.8); m.solid(0, 0, W / 2, D / 2, 0, .62); m.spot("inside", 0, .45, 0).spot("stand", 0, 0, .9, pi); m.build(near=.12, far=.7)

def star_jar():
    """Jar of stardust, .30 m. Joint stars (its height is how full it is), lamp 0."""
    m = Build("star_jar"); m.joint("stars", "root", (0, .018, 0)); m.add(lathe([(.02, 0), (.085, 0), (.098, .015), (.10, .05), (.10, .19), (.085, .225), (.066, .24), (.066, .262)], 20, crease=60), "glass", "#e4f6f8", group="glass", trans=.08, shade=False); m.add(lathe([(.060, .240), (.062, .27), (.055, .30), (.02, .305), (0, .305)], 14, crease=45), "wood", "#c39a66"); rope(m, [(sin(a) * .070, .248, cos(a) * .070) for a in np.linspace(0, TAU * 2, 34)], .006, 4, color="#c8453a")
    with m.at(joint="stars"):
        m.add(lathe([(0, .018), (.088, .018), (.092, .05), (.092, .175), (.05, .195), (0, .19)], 16, crease=40), "lamp", "#f2d98a", accent=0, trans=.6, shade=False)
        for i in range(24): a = i * 2.39996; y = .035 + .155 * ((i * .618) % 1); s = R(.016, .026); m.add(prism(star(5, s, s * .45, R(0, 6)), .008, 0).rot(R(-20, 20), degrees(a), 0).move(sin(a) * .094, y, cos(a) * .094), "lamp", pick(("#fff2b8", "#ffd860", "#ffe9f0")), accent=0, shade=False)
    m.add(prism(star(5, .035, .016), .006, 0, back=False).rot(0, 0, 8).move(0, .13, .102), "paint", "#f0b838") if False else None; m.spot("top", 0, .32, 0); m.build(near=.05, far=.3)

ALL = dict(swing=swing, seesaw=seesaw, ball=toyball, bell=bell, kite=kite, picnic=picnic, campfire=campfire, bunting=bunting, balloon=balloon, crate=crate, barrel=barrel_, bucket=bucket_, wheelbarrow=wheelbarrow, basket_eggs=basket_eggs, treasure_chest=treasure_chest, star_jar=star_jar)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
