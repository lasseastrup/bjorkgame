"""The beach: lighthouse, jetty, boat, bathing hut, parasol, sandcastle, buoy, nets and ice cream."""
from bits import *
BLUE, CREAM, RED, OAK, IRON, STONE, GOLD, WHITE = "#4b88b4", "#dcd6c8", "#b83a30", "#7a5b3e", "#3a3a42", "#8d877d", "#d0a040", "#dbd3c4"
GREY = "#a3968a"                                  # timber that has seen salt water

def lifering(m, r=.30, **o):
    """In the xy plane, facing +z."""
    a = np.linspace(0, TAU, 33); g = tube([(sin(q) * r, cos(q) * r, 0) for q in a], r * .24, 8, caps=False); q = np.arctan2(g.v[:, 0], g.v[:, 1]); g.c = np.where((np.abs(((q / (pi / 2)) % 1) - .5) < .16)[:, None], colour("#c8362e"), colour("#efe6d8")); m.add(g, "paint", gloss=.2, **o); m.add(tube([(sin(q) * r * 1.27, cos(q) * r * 1.27, .01 * cos(q * 4)) for q in np.linspace(0, TAU, 21)], .010, 4, caps=False, uround=True), "rope", "#d8c8a0", **o)

def lighthouse():
    m = Build("lighthouse"); H = 9.7; rad = lambda y: lerp(2.15, 1.36, (y / H) ** .85); m.joint("lamp", "root", (0, H + 1.10, 0)); bands = [0, 2.35, 4.25, 6.05, 7.85, H]
    for i in range(5):
        ys = np.linspace(bands[i], bands[i + 1], 5); g = lathe([(rad(y), y) for y in ys], 26, crease=180); g.uv[:, 1] = -g.uv[:, 1] if False else g.uv[:, 1]; m.add(g, "plaster", (WHITE, RED)[i % 2], vary=0)
    m.add(lathe([(2.55, -.3), (2.50, .28), (2.38, .40), (2.12, .42)], 24, crease=30), "stone", STONE); [m.add(rock(R(.5, .9), R(.4, .8), R(.5, .8), 3, .11, .5).move(sin(a) * R(2.7, 3.2), .1, cos(a) * R(2.7, 3.2)), "mossy", mixc(STONE, "#a59c8c", R())) for a in (1.1, 1.9, 2.5, 3.3, 3.9, 4.6, 5.5)]
    # Gallery and lantern
    m.add(lathe([(1.36, H - .30), (1.62, H - .10), (1.92, H - .02), (1.95, H + .10), (1.90, H + .14), (.6, H + .14)], 24, crease=30), "paint", CREAM)
    for i in range(16): a = i / 16 * TAU; m.add(tube([(sin(a) * 1.84, H + .12, cos(a) * 1.84), (sin(a) * 1.84, H + 1.0, cos(a) * 1.84)], .022, 5, caps=False), "paint", RED)
    for y, r in ((H + 1.0, .032), (H + .58, .018)): m.add(tube([(sin(a) * 1.84, y, cos(a) * 1.84) for a in np.linspace(0, TAU, 25)], r, 5, caps=False), "paint", RED)
    m.add(lathe([(1.02, H + .14), (1.02, H + .52), (1.08, H + .54), (1.08, H + .60), (.98, H + .60)], 16, crease=30), "paint", RED); L0, L1 = H + .60, H + 1.95
    for i in range(8): a = (i + .5) / 8 * TAU; m.add(tube([(sin(a) * 1.0, L0, cos(a) * 1.0), (sin(a) * 1.0, L1, cos(a) * 1.0)], .030, 5, caps=False), "paint", RED)
    m.add(lathe([(.99, L0), (.99, L1)], 8, crease=5).rot(0, 22.5, 0), "glass", "#e8f4f4", group="glass", trans=.05, shade=False); m.add(tube([(sin(a) * 1.0, (L0 + L1) / 2, cos(a) * 1.0) for a in np.linspace(0, TAU, 17)], .014, 4, caps=False), "paint", RED)
    m.add(lathe([(.4, L1 - .02), (1.24, L1 - .04), (1.27, L1 + .02), (1.10, L1 + .12), (1.0, L1 + .42), (.72, L1 + .78), (.34, L1 + .98), (.16, L1 + 1.02), (.15, L1 + 1.18), (.10, L1 + 1.24), (0, L1 + 1.25)], 18, crease=45), "paint", RED, gloss=.25); m.add(ball(.13, 10, 7).move(0, L1 + 1.34, 0), "metal", GOLD, gloss=.8); m.add(tube([(0, L1 + 1.4, 0), (0, L1 + 2.1, 0)], [.02, .008], 5), "metal", IRON)
    with m.at(0, H + 1.10, 0, joint="lamp"):
        m.add(lathe([(.28, -.48), (.30, -.42), (.12, -.36), (.10, -.30)], 12), "metal", GOLD, gloss=.8); m.add(lathe([(.10, -.30), (.24, -.22), (.33, -.06), (.36, .10), (.33, .26), (.24, .42), (.10, .50)], 12, squash=.72), "lamp", "#fff2cc", accent=0, gloss=.6, shade=False)
        for s in (-1, 1): m.add(lathe([(.30, -.02), (.33, .02), (.33, .05), (.30, .07)], 14).rot(s * 90, 0, 0).move(0, .10, s * .20), "metal", GOLD, gloss=.8)
        for s in (-1, 1):
            for tilt in (0, 90): g = grid(lambda u, v: np.stack([(u - .5) * 2 * (.30 + v * 5.2), 0 * u, s * (.3 + v * 34)], -1), 4, 8, size=(1, 1)); g.uv = np.c_[g.uv[:, 0] * 2 - 1, g.uv[:, 1]]; m.add(g.rot(0, 0, tilt).move(0, .10, 0), "beam", "#ffffff", group="glass", trans=.16, shade=False)
    # Door, steps, windows, life ring
    with m.at(0, .30, rad(.3) - .02, rx=-4.5):
        a = np.linspace(0, pi, 11); O = np.r_[[(.50, 0)], np.c_[np.cos(a) * .50, 1.55 + np.sin(a) * .50], [(-.50, 0)]]; I = np.r_[[(.40, .02)], np.c_[np.cos(a) * .40, 1.55 + np.sin(a) * .40], [(-.40, .02)]]
        m.add(prism(np.r_[O, (I * [1, 1] - [0, .02])[::-1]], .20, .02).move(0, 0, .02), "stone", "#a39a8c"); m.add(prism(I, .06, .008).move(0, 0, .02), "paint", BLUE); [m.add(rod((x, .1, .055), (x, 1.80, .055), .012, .006, up=(1, 0, 0)), "paint", "#2c5674") for x in (-.2, 0, .2)]; g = disc(.13, 14).rot(90, 0, 0).move(0, 1.50, .056); g.uvs(lambda v, uv: np.c_[v[:, 0] / .13, (v[:, 1] - 1.5) / .26 + .5]); m.add(g, "window", accent=0); m.add(lathe([(.125, 0), (.165, 0), (.16, .02), (.13, .02)], 14).rot(90, 0, 0).move(0, 1.50, .055), "metal", GOLD); m.add(ball(.032, 7, 5).move(.28, .95, .08), "metal", GOLD, gloss=.8)
    for i in range(2): m.add(block(1.5 - i * .3, .16, .9 - i * .32, .03).move(0, .06 + i * .15, 2.55 - i * .12), "stone", "#a39a8c")
    for y, a in ((3.3, 20), (5.2, -62), (7.0, 32), (4.6, 150), (6.6, 200), (3.1, 250)):
        with m.at(sin(radians(a)) * rad(y) * .985, y, cos(radians(a)) * rad(y) * .985, ry=a, rx=-4.5): window(m, .55, .78, 2, 2, casements=1, curtain=.2, depth=-.03, rim=.07)
    with m.at(sin(radians(-38)) * (rad(1.7) + .05), 1.6, cos(radians(-38)) * (rad(1.7) + .05), ry=-38, rx=-4.5): lifering(m, .30)
    # The keeper's shed
    with m.at(3.95, 0, -.35, ry=-10):
        X, Z = 1.55, 1.2; roof = lambda x: 2.05 + (Z - np.abs(x)) * .92; W = [(-1.12, .95, -.42, 1.62)]
        with m.at(0, 0, Z): wall(m, -X, X, 2.05, W, color=WHITE, cell=.7); 
        with m.at(-.77, .95, Z): window(m, .70, .67, 2, 2, casements=1)
        with m.at(-.77, .72, Z + .02): flowerbox(m, .8, ("#c8362e", "#efe6e0"), box=BLUE)
        with m.at(0, 0, -Z, ry=180): wall(m, -X, X, 2.05, color=WHITE, cell=.8)
        for s in (-1, 1):
            with m.at(s * X, 0, 0, ry=s * 90): wall(m, -Z, Z, roof, color=WHITE, cell=.6)
        for s in (-1, 1): g = grid(lambda u, v: np.stack([(u - .5) * (2 * X + .40), roof(0) + .10 - v * (Z + .28) * .92, s * v * (Z + .28)], -1), 6, 4, thick=.06, look=(0, 1, 0)); m.add(g, "tile", RED)
        m.add(tube([(-X - .2, roof(0) + .12, 0), (X + .2, roof(0) + .12, 0)], .075, 7), "plaster", mixc(RED, "#e08a60", .2)); m.add(boards(.80, 1.75, .05, 5).move(.62, .92, Z + .03), "paint", BLUE, vary=.06); m.add(block(.10, 1.85, .09, .012).move(.17, .92, Z + .03) + block(.10, 1.85, .09, .012).move(1.07, .92, Z + .03) + block(1.10, .10, .10, .012).move(.62, 1.86, Z + .03), "paint", CREAM); m.add(ball(.03, 7, 5).move(.92, .95, Z + .08), "metal", GOLD)
        plinth(m, -X, X, .26, holes=[(.2, 1.05)]) if False else None
        with m.at(0, 0, Z): plinth(m, -X, X, .26, holes=[(.15, 1.1)], d=.14, big=(.3, .5))
        with m.at(X, 0, 0, ry=90): plinth(m, -Z, Z, .26, d=.14, big=(.3, .5)); m.add(tube([(-.6, 1.65, .05), (.6, 1.65, .05)], .02, 5), "wood", OAK); [m.add(ball((.10, .14, .10), 10, 7).move(x, 1.42, .10), "paint", c, gloss=.3) or rope(m, [(x, 1.55, .10), (x, 1.67, .06)], .012) for x, c in ((-.42, "#e07a2a"), (-.12, "#efe6d8"), (.20, "#c8362e"), (.48, "#e8b93a"))]
        with m.at(.5, 0, 0): m.add(boxuv(block(.36, .9, .36, .02).move(0, 3.05, -.45)), "brick", "#a9553c"); m.spot("chimney", 0, 3.55, -.45)
        m.solid(0, 0, X + .06, Z + .06, 0, 3)
    with m.at(2.35, 0, 1.75, ry=30): crate_(m, .5)
    m.circle(0, 0, 2.2, 0, 14); m.spot("door", 0, .3, 2.7, 0).spot("lamp", 0, H + 1.2, 0).spot("gallery", 0, H + .14, 1.5)
    m.warp(lambda p: np.stack([p[:, 0] + .06 * np.sin(p[:, 1] * .45) * smooth(.4, 3, p[:, 1]), p[:, 1], p[:, 2]], 1)); m.build(near=.35, far=2.6)
def crate_(m, s=.5, color="#a8845c", icon_=None, lid=True, fill=None):
    """A slatted box, s wide."""
    h = s * .78; m.add(block(s - .04, h - .05, s - .04, 0).move(0, h / 2, 0), "wood", mixc(color, "#2a1c10", .55))
    for k in range(3):
        y = (k + .5) * h / 3
        for a in range(4): m.add(block(s, h / 3 - .014, .022, 0).move(0, y, s / 2).rot(0, a * 90, 0), "wood", color, vary=.12)
    for a in range(4): m.add(block(.055, h, .055, .008).move(s / 2 - .01, h / 2, s / 2 - .01).rot(0, a * 90, 0), "wood", mixc(color, "#ffffff", .08), vary=.08)
    if lid: [m.add(block(s + .02, .024, s / 4 - .012, 0).move(0, h + .012, (k - 1.5) * s / 4), "wood", color, vary=.12) for k in range(4)]
    elif fill: m.add(disc(s * .5, 8, h - .06), *fill)
    if icon_:
        for a in (0, 180):
            with m.at(ry=a): icon(m, icon_, s * .55, .008, s / 2 + .014) if False else None
            with m.at(0, h / 2, 0, ry=a): icon(m, icon_, s * .52, .010, s / 2 + .014)

def jetty():
    """18 m from the origin along +z. y = 0 is the sea, the planks are at y = 1.12."""
    m = Build("jetty")
    with m.at(ry=-90): pier(m)
    m.build(ground=None)
def pier(m):
    L, W, T = 18., 1.75, 1.12; x = -.55; i = 0
    while x < L - 2.9: w = R(.20, .29); m.add(block(w - .014, .055, W + R(-.10, .12), 0).rot(R(-.6, .6), R(-1.2, 1.2), R(-.8, .8)).move(x + w / 2, T - .028 + R(-.006, .006), R(-.03, .03)), "wood", mixc(GREY, "#c0b09c", R(0, .7)), vary=.10); x += w
    x0 = x
    while x < L: w = R(.20, .29); m.add(block(w - .014, .055, 3.3 + R(-.10, .10), 0).rot(R(-.6, .6), R(-1, 1), R(-.6, .6)).move(x + w / 2, T - .028 + R(-.006, .006), 0), "wood", mixc(GREY, "#c0b09c", R(0, .7)), vary=.10); x += w
    for z in (-.62, .62): m.add(beam((-.4, T - .13, z), (L - .1, T - .13, z), .15, .12, .018, seg=8, wob=.006), "wood", GREY)
    for z in (-1.42, 1.42): m.add(beam((x0, T - .13, z), (L - .1, T - .13, z), .15, .12, .018), "wood", GREY)
    def pile(x, z, top): lean = R(-.05, .05); m.add(tube([(x + lean, -2.6, z), (x, .0, z), (x, top, z)], [.125, .115, .105], 8), "bark" if False else "wood", lambda p, n: mixc("#5d6a4a", "#8f8274", smooth(-.1, .45, p[:, 1]))); m.add(ball((.11, .035, .11), 8, 3, bottom=pi / 2).move(x, top, z), "wood", "#c8bba6")
    for k in range(7):
        x = .6 + k * 2.4; hi = k in (2, 5)
        for z in (-.95, .95): pile(x, z, T + (.95 if hi else .22) + R(-.04, .06))
    for x in (x0 + .1, L - .2):
        for z in (-1.62, 1.62): pile(x, z, T + (1.05 if x > 17 else .30))
    # Rope between the tall ones, a ladder, a lamp, a life ring, and things for fishing
    for z in (-.95, .95): rope(m, [(5.4, T + .85, z), (7.8, T + .30, z * 1.02), (10.2, T + .24, z * 1.02), (12.6, T + .85, z)], .020, 6, 14)
    with m.at(L + .06, 0, .6, ry=90): 
        for s in (-1, 1): m.add(beam((s * .20, -.9, .04), (s * .20, T + .55, .04), .06, .05, .01, up=(1, 0, 0)), "wood", GREY)
        for k in range(5): m.add(tube([(-.2, -.6 + k * .35, .04), (.2, -.6 + k * .35, .04)], .02, 5), "wood", "#c0b09c")
    with m.at(L - .2, T + 1.05, -1.62): m.add(tube([(0, 0, 0), (0, .62, 0), (-.10, .74, 0), (-.30, .72, 0)], .022, 6, smooth=9), "metal", IRON)
    with m.at(L - .50, T + 1.77, -1.62): lantern(m, 1.0, lamp=0)
    m.spot("lamp", L - .5, T + 1.5, -1.62)
    with m.at(10.2, T, -.98): pass
    with m.at(5.4, T + .50, .83, ry=180): lifering(m, .26)
    with m.at(L - 2.35, T, -1.15, ry=12): crate_(m, .5)
    with m.at(L - 1.75, T, -1.2, ry=-20): crate_(m, .42, "#8fa0a8")
    with m.at(L - 2.3, T + .41, -1.12): basket(m, .14, .14, handle=True)
    with m.at(L - .75, T, 1.2): bucket(m, .14, .25, color="#4b88b4", water=True, handle=60)
    m.add(tube([(L - 1.1, T + .03, 1.45), (L + .3, T + 1.15, 1.35), (L + 1.1, T + 1.75, 1.3)], [.016, .010, .005], 5, smooth=8), "wood", "#b98d58"); m.add(tube([(L + 1.1, T + 1.75, 1.3), (L + 1.16, .05, 1.3)], .003, 3), "plain", "#e9e2d6", shade=False); m.add(ball((.04, .055, .04), 8, 6).move(L + 1.16, .04, 1.3), "paint", RED)
    m.add(tube([(12.6, T + .5, .95), (12.75, T + .32, 1.25), (12.9, T - .3, 1.45), (13.4, .15, 2.0)], .022, 6, smooth=10, uround=True), "rope", "#c9b68e"); [m.add(tube([(12.6 + sin(a) * .13, T + .48 + k * .045, .95 + cos(a) * .13) for a in np.linspace(0, TAU, 11)], .022, 5, caps=False, uround=True), "rope", "#c9b68e") for k in range(3)]
    for q in range(3): m.add(tube([(1.6 + sin(a) * (.12 + q * .045), T + .02 + q * .0, .55 + cos(a) * (.12 + q * .045)) for a in np.linspace(0, TAU, 15)], .021, 5, caps=False, uround=True), "rope", "#c9b68e")
    m.solid((L - .55) / 2 - .0, 0, (L + .55) / 2, W / 2 + .05, -3, T, surface="wood"); m.solid(L - 1.45, 0, 1.5, 1.68, -3, T, surface="wood"); m.solid(L - 2.05, -1.18, .55, .28, T, T + .42); m.spot("end", L - 1.2, T, 0, pi / 2).spot("start", -.6, T, 0, pi / 2).spot("boat", 13.6, 0, 2.2, pi / 2).spot("ladder", L + .5, 0, .6, -pi / 2)

def rowboat():
    """3.3 m, bow towards +z; y = 0 is the water line. Joints hull, oarL, oarR."""
    m = Build("rowboat"); m.joint("hull", "root", (0, 0, 0)).joint("oarL", "hull", (.60, .40, -.10)).joint("oarR", "hull", (-.60, .40, -.10)); Lh = 1.65
    B = lambda t: .66 * np.clip(1 - np.clip((t - .42) / .58, 0, 1) ** 2.3, 0, 1) * (1 - .30 * np.clip((.42 - t) / .42, 0, 1) ** 1.6); K = lambda t: -.22 + .10 * np.clip((.3 - t) / .3, 0, 1) ** 2 + .50 * np.clip((t - .72) / .28, 0, 1) ** 2.2; Sh = lambda t: .36 + .10 * (1 - t) ** 3 + .24 * t ** 3
    def P(t, s, side, inset=0.): b, k, h = B(t) - inset * (B(t) > .05), K(t) + inset, Sh(t); q = np.sin(np.clip(s, 0, 1) * pi / 2) ** .75; return np.stack([side * np.maximum(b, .012) * q, k + (h - k) * (1 - np.cos(s * pi / 2)) ** .85, -Lh + 2 * Lh * t], -1)
    with m.at(joint="hull"):
        for s in (-1, 1):
            for v0, v1, nv, c in ((0, .80, 6, "#e6dfd0"), (.80, 1, 2, "#c8362e")): m.add(grid(lambda u, v: P(u, v0 + v * (v1 - v0), s), 18, nv).face(s, -.2, 0), "planks" if nv > 2 else "paint", c, gloss=.15)
            g = grid(lambda u, v: P(u, v, s, .03), 18, 6).face(-s, .3, 0); m.add(g, "planks", "#b08a5a"); T_ = np.linspace(0, 1, 15); m.add(tube(P(T_, np.ones(15), s), .030, 6), "wood", "#a8743f")
            for t in (.18, .36, .54, .72): m.add(tube(P(np.full(6, t), np.linspace(.12, 1, 6), s, .035), .016, 4, caps=False), "wood", "#8f6a42")
        q = np.linspace(0, 1, 7); w = P(np.zeros(7), q, 1); O = np.r_[w[:, :2], (w[::-1] * [-1, 1, 1])[1:, :2]]; m.add(prism(O, .04, .008).move(0, 0, -Lh), "paint", "#c8362e")
        for z, y in ((-1.05, .20), (-.28, .18), (.55, .22)): t = (z + Lh) / 2 / Lh; m.add(block(2 * float(B(np.array(t))) * .93, .035, .24, .008).move(0, y, z), "wood", "#c39a66")
        m.add(tube([(0, -.24, -Lh), (0, -.27, .5), (0, -.05, 1.25), (0, .60, 1.66), (0, .72, 1.68)], .032, 6, smooth=12), "wood", "#8f6a42"); m.add(boards(.62, 1.7, .02, 4).rot(-90, 0, 0).move(0, -.10, -.35), "wood", "#a07a50", vary=.1); m.add(tube([(sin(a) * .05, .58 + .05, 1.56 + cos(a) * .05) for a in np.linspace(0, TAU, 9)], .010, 4), "metal", IRON)
        for i in range(3): m.add(tube([(sin(a) * (.10 + i * .035), -.05 + i * .01, 1.0 + cos(a) * (.10 + i * .035)) for a in np.linspace(0, TAU, 13)], .017, 5, caps=False, uround=True), "rope", "#c9b68e")
        with m.at(.18, -.08, -1.02): bucket(m, .11, .20, color="#e8b93a", kind="paint")
        for s, j in ((1, "oarL"), (-1, "oarR")):
            m.add(tube([(s * .60, .34, -.10), (s * .60, .44, -.10)], .016, 5), "metal", IRON)
            with m.at(s * .60, .43, -.10, rz=-s * 14, joint=j): m.add(tube([(-s * .42, 0, 0), (s * 1.0, 0, 0)], .022, 6), "wood", "#c39a66"); m.add(prism([(-.0, -.022), (.22, -.075), (.48, -.075), (.52, 0), (.48, .075), (.22, .075), (0, .022)], .018, .005).rot(0, 0 if s > 0 else 180, 0).move(s * .98, 0, 0), "paint", "#c8362e")
    m.solid(0, -.1, .62, 1.55, -.3, .30); m.spot("seat", 0, .20, -.28, 0, "hull").spot("bow", 0, .7, 1.7, 0, "hull"); m.build(ground=None, near=.18, far=1.2)

def beach_hut():
    """A striped Danish bathing hut, 1.5 x 1.7 m. Stripes and door take the tint."""
    m = Build("beach_hut"); W, D, H, Y = 1.5, 1.6, 1.95, .22; A = "#ffffff"
    for x in (-.55, .55):
        for z in (-.6, 0, .6): m.add(block(.14, Y + .3, .14, 0).move(x, Y / 2 - .15, z), "wood", GREY)
    m.add(boards(W + .1, D + .75, .05, 9, upright=False).rot(-90, 0, 0).move(0, Y, .32), "wood", "#b8a68e", vary=.10); n = 9
    peak = lambda x: H + (W / 2 - abs(x)) * .62
    def stripes_(w, h, k): return boards(w, h, .035, k, gap=.008, r=0, each=None)
    for i in range(n):
        x = (i + .5) / n * W - W / 2; c = dict(kind="accent", color=A) if i % 2 == 0 else dict(kind="paint", color="#ece5d8")
        for z in ((D / 2, -D / 2) if abs(x) > .38 else (-D / 2,)): m.add(prism([(-W / n / 2 + .004, 0), (W / n / 2 - .004, 0), (W / n / 2 - .004, peak(x + W / n / 2)), (-W / n / 2 + .004, peak(x - W / n / 2))], .035, 0).move(x, Y, z), vary=.05, **c)
        if abs(x) <= .38: m.add(prism([(-W / n / 2 + .004, 1.62), (W / n / 2 - .004, 1.62), (W / n / 2 - .004, peak(x + W / n / 2)), (-W / n / 2 + .004, peak(x - W / n / 2))], .035, 0).move(x, Y, D / 2), vary=.05, **c)
    for s in (-1, 1):
        for i in range(10): c = dict(kind="accent", color=A) if i % 2 == 0 else dict(kind="paint", color="#ece5d8"); m.add(block(D / 10 - .008, H, .035, 0).rot(0, 90, 0).move(s * W / 2, Y + H / 2, (i - 4.5) * D / 10), vary=.05, **c)
        m.add(beam((s * (W / 2 + .19), Y + peak(W / 2 + .19) + .03, 0), (0, Y + peak(0) + .055, 0), .045, D + .34, .010, up=(0, 1, 0)), "paint", "#8fb0c0"); m.add(beam((s * (W / 2 + .18), Y + peak(W / 2 + .18), D / 2 + .15), (0, Y + peak(0) + .02, D / 2 + .15), .11, .03, .006), "paint", "#ece5d8")
        m.add(block(.07, H, .07, .010).move(s * W / 2, Y + H / 2, D / 2 + .01), "paint", "#ece5d8")
    m.add(block(.96, 1.64, .02, 0).move(0, Y + .82, D / 2 - .03), "inner", "#1c1612"); m.add(boards(.82, 1.58, .04, 5).move(0, Y + .80, D / 2 + .01), "accent", A, vary=.06); m.add(block(.76, .09, .03, 0).move(0, Y + .30, D / 2 + .04) + block(.76, .09, .03, 0).move(0, Y + 1.30, D / 2 + .04), "paint", "#ece5d8")
    for x in (-.46, .46): m.add(block(.07, 1.64, .06, .010).move(x, Y + .82, D / 2 + .015), "paint", "#ece5d8")
    m.add(block(1.0, .08, .07, .010).move(0, Y + 1.66, D / 2 + .02), "paint", "#ece5d8"); hh = heart(.17, 18); m.add(prism(hh, .02, 0, back=False).move(0, Y + 1.02, D / 2 + .035), "inner", "#1c1612"); m.add(ball(.026, 7, 5).move(.30, Y + .82, D / 2 + .06), "metal", GOLD); m.add(ball(.055, 9, 6).move(0, Y + peak(0) + .10, D / 2 + .15), "paint", "#e8b93a")
    with m.at(0, Y + 1.98, D / 2 + .035): [m.add(q, "paint", "#ece5d8") for q in [prism(ngon(14, .16), .02, 0, back=False)]]; icon(m, "shell", .22, .02, .008)
    m.add(block(.8, .10, .28, .02).move(0, .08, D / 2 + .78), "wood", "#b8a68e"); m.add(tube([(.62, Y, D / 2 + .5), (.55, Y + .9, D / 2 + .06)], .016, 5), "wood", "#c8a878"); m.add(tube([(.62, Y, D / 2 + .5), (.66, Y - .02, D / 2 + .60)], .012, 4), "wood", "#c8a878")
    for x in (-.62, -.50): m.add(ball((.045, .03, .11), 8, 5).move(x, Y + .05, D / 2 + .42), "plain", "#e8b93a" )
    m.solid(0, 0, W / 2 + .06, D / 2 + .06, 0, 2.7); m.solid(0, D / 2 + .32, W / 2, .32, 0, Y + .03); m.spot("door", 0, Y, D / 2 + .3); m.build()

def parasol():
    """Tinted stripes; a towel and a pair of sunglasses underneath."""
    m = Build("parasol"); m.joint("top", "root", (.10, 1.35, 0)); m.add(tube([(0, -.3, 0), (.165, 2.12, 0)], .022, 7), "paint", "#ece5d8"); n = 8
    with m.at(.158, 2.02, 0, rz=-4, joint="top"):
        for i in range(n):
            a0, a1 = i / n * TAU, (i + 1) / n * TAU; r = lambda v: 1.22 * np.sin(v * 1.12) / sin(1.12); f = lambda u, v: np.stack([np.sin(lerp(a0, a1, u)) * r(v) * (1 - .05 * np.sin(u * pi) * v), .10 - .50 * (1 - np.cos(v * 1.12)) / (1 - cos(1.12)) - .05 * np.sin(u * pi) * v * v, np.cos(lerp(a0, a1, u)) * r(v) * (1 - .05 * np.sin(u * pi) * v)], -1); g = grid(f, 3, 6).face(0, 1, 0); m.add(g, "accent" if i % 2 else "cloth", "#ffffff" if i % 2 else "#ece5d8", trans=.45)
            h = grid(lambda u, v: np.stack([np.sin(lerp(a0, a1, u)) * 1.22 * (1 - .05 * np.sin(u * pi)), -.405 - .05 * np.sin(u * pi) - v * (.10 + .05 * np.sin(u * pi)), np.cos(lerp(a0, a1, u)) * 1.22 * (1 - .05 * np.sin(u * pi))], -1), 4, 1); h.n = h.n * np.sign(np.sum(h.n * [sin((a0 + a1) / 2), 0, cos((a0 + a1) / 2)], 1, keepdims=True)); m.add(h, "cloth" if i % 2 else "accent", "#ece5d8" if i % 2 else "#ffffff", trans=.45); m.add(tube([(sin(a0) * r(v), .085 - .50 * (1 - cos(v * 1.12)) / (1 - cos(1.12)), cos(a0) * r(v)) for v in (.02, .35, .7, .98)], .007, 3, caps=False), "metal", "#d8d4cc", shade=False)
        m.add(ball(.045, 8, 6).move(0, .15, 0), "paint", "#e8b93a")
    with m.at(-.55, 0, .35, ry=18):
        g = grid(lambda u, v: np.stack([(u - .5) * .75, .018 + .010 * np.sin(u * 9 + v * 4) + .008 * np.sin(v * 17), (v - .5) * 1.5], -1), 8, 12, size=(.75, 1.5)).face(0, 1, 0); g.uvs(lambda v, uv: np.c_[(v[:, 2] + .75) * 6, v[:, 0]]); m.add(g, "stripes", "#efe6d8", ao=.5); m.add(ball((.13, .05, .09), 10, 6).move(.08, .06, -.62), "cloth", "#efe6d8")
    m.add(ball((.24, .09, .24), 12, 6).move(0, 0, 0), "sand", "#dcbf8a"); m.circle(.02, 0, .07, 0, 2); m.spot("shade", -.4, 0, .4); m.build()

def sandcastle():
    m = Build("sandcastle"); C = "#d9b87e"; m.add(ball((1.05, .16, .95), 20, 6, bottom=pi / 2 + .2).move(0, 0, 0), "sand", C); m.add(lathe([(1.12, .0), (1.03, .10), (.96, .10), (.87, .03)], 26, squash=.92, wob=.02), "sand", C); m.add(lathe([(.52, .10), (.50, .34), (.47, .36), (0, .36)], 4, crease=20).rot(0, 45, 0), "sand", C)
    def tower(x, z, r, h, teeth=6): 
        m.add(lathe([(r * 1.12, .05), (r, h * .6), (r * .96, h - .06), (r * 1.12, h - .03), (r * 1.10, h + .03), (r * .8, h + .03), (r * .78, h), (0, h)], 12, crease=40, wob=.03).move(x, 0, z), "sand", C)
        for k in range(teeth): a = k / teeth * TAU; m.add(block(r * .42, .055, r * .30, .010).move(0, h + .05, r * .94).rot(0, degrees(a), 0).move(x, 0, z), "sand", C)
    for x, z, h in ((-.44, .42, .52), (.44, .42, .48), (-.44, -.40, .56), (.44, -.40, .50)): tower(x, z, .155, h)
    tower(0, -.02, .20, .84, 7); m.add(lathe([(.22, .86), (.02, 1.14), (0, 1.15)], 12), "sand", C) if False else None
    a = np.linspace(0, pi, 8); m.add(prism(np.r_[[(.10, 0)], np.c_[np.cos(a) * .10, .13 + np.sin(a) * .10], [(-.10, 0)]], .02, 0, back=False).move(0, .10, .385), "inner", "#5a4020"); [m.add(prism(ngon(8, .028), .01, 0, back=False).move(x, .42 if abs(x) < .1 else .36, .19 if abs(x) < .1 else .575), "inner", "#6a4c28") for x in (-.44, .44)]
    m.joint("flag", "root", (0, 1.22, -.02)); m.add(tube([(0, .80, -.02), (0, 1.26, -.02)], .007, 5), "wood", "#b98d58"); g = grid(lambda u, v: np.stack([u * .24, -v * .18, 0 * u - .02], -1), 6, 3, size=(1, 1)).move(0, 1.25, 0); m.add(g, "dannebrog", "#ffffff", joint="flag", trans=.5, flex=lambda v: .035 * v[:, 0] / .24, shade=False)
    for x, z, k in ((.30, .60, "shell"), (-.28, .62, "shell"), (.0, .68, "star")):
        with m.at(x, .13, z, rx=-62, rz=R(-20, 20)): icon(m, k, .13, .03)
    for q in range(9): a = R(-.6, .6) + (pi if q % 2 else 0); m.add(ball((.03, .02, .025), 7, 5).move(sin(a) * R(.7, .95), .10, cos(a) * R(.7, .9)), "stone", pick(("#e8ddd0", "#c0a898", "#a8b0b8")))
    with m.at(1.12, 0, .55, rz=0): m.add(lathe([(.09, .0), (.125, .22), (.135, .22), (.135, .235), (.115, .235), (.085, .02)], 14, crease=40), "paint", "#d8403a", gloss=.35); m.add(disc(.115, 12, .19), "sand", C); m.add(tube([(cos(a) * .128, .22 + sin(a) * .10, .05 * sin(a)) for a in np.linspace(0, pi, 8)], .007, 4), "paint", "#efe6d8")
    m.add(tube([(.85, .10, .85), (1.02, .34, .98)], .014, 6), "paint", "#e8b93a"); m.add(prism([(-.06, 0), (.06, 0), (.055, -.13), (0, -.17), (-.055, -.13)], .012, .004).rot(-28, 40, 0).move(.84, .11, .84), "paint", "#3f8fc0"); m.add(tube([(.98, .345, 1.02), (1.06, .345, .93)], .014, 6), "paint", "#e8b93a"); m.circle(0, 0, .82, 0, .34); m.spot("top", 0, 1.0, 0); m.build()

def buoy():
    """Red navigation buoy with a lamp and a bell; y = 0 is the water line."""
    m = Build("buoy"); m.joint("float", "root", (0, 0, 0)).joint("bell", "float", (0, 1.32, 0))
    with m.at(joint="float"):
        m.add(lathe([(0, -.55), (.30, -.5), (.58, -.25), (.64, .0), (.64, .22), (.58, .30), (.20, .34), (0, .34)], 18, r=.03), "paint", RED, gloss=.3); m.add(lathe([(.63, .02), (.72, .04), (.72, .14), (.63, .16)], 18, r=.01), "plain", "#2c2b30")
        m.add(lathe([(.595, -.18), (.645, .01)], 18), "paint", "#efe6d8")
        for i in range(4): a = i * pi / 2 + pi / 4; m.add(tube([(sin(a) * .42, .30, cos(a) * .42), (sin(a) * .17, 1.45, cos(a) * .17)], .026, 6), "paint", "#efe6d8")
        for y, r in ((.72, .355), (1.42, .19)): m.add(tube([(sin(a) * r, y, cos(a) * r) for a in np.linspace(0, TAU, 17)], .020, 5, caps=False), "paint", "#efe6d8")
        m.add(lathe([(.21, 1.45), (.21, 1.49), (.10, 1.50)], 12), "paint", RED); m.add(lathe([(.085, 1.50), (.095, 1.60), (.075, 1.74), (0, 1.79)], 10), "lamp", "#ffd890", accent=0, gloss=.5); [m.add(tube([(sin(a) * .11, 1.49, cos(a) * .11), (sin(a) * .09, 1.76, cos(a) * .09), (0, 1.83, 0)], .009, 4, smooth=5), "metal", IRON) for a in (0, pi / 2, pi, 3 * pi / 2)]
        m.add(lathe([(.02, 1.32), (.055, 1.29), (.075, 1.20), (.085, 1.10), (.12, 1.04), (.11, 1.04), (.06, 1.14)], 14, crease=50), "metal", GOLD, gloss=.8, joint="bell"); m.add(ball(.026, 7, 5).move(0, 1.05, 0), "metal", IRON, joint="bell"); m.add(tube([(0, 1.32, 0), (0, 1.44, 0)], .012, 4), "metal", IRON)
        for i in range(12): a = R(0, TAU); m.add(ball((.02, .014, .02), 5, 3).move(sin(a) * .645, R(-.06, .02), cos(a) * .645), "stone", "#d8d0c0", shade=False)
        with m.at(.0, .34, .28, ry=200): gull(m)
    m.circle(0, 0, .68, -.6, .34); m.spot("lamp", 0, 1.65, 0, 0, "float").spot("bell", 0, 1.15, 0, 0, "bell"); m.build(ground=None, near=.2, far=1.4)
def gull(m, joint=None):
    p = m.clay("#e9e5de", 340, 48, joint=joint); p.add(S.ball((0, .145, 0), (.062, .062, .11)), k=.02).add(S.limb((0, .17, .07), (0, .235, .085), .040, .034), k=.025).add(S.ball((0, .26, .095), .038), k=.015); p.paint(S.ball((0, .19, -.05), (.10, .05, .12)), "#9aa4ae", .02).paint(S.ball((0, .15, -.13), (.05, .05, .05)), "#3a3a44", .015)
    m.add(lathe([(.012, 0), (.004, .05), (0, .055)], 6).rot(95, 0, 0).move(0, .255, .128), "plain", "#e8a83a", joint=joint); [m.add(ball(.007, 5, 4).move(s * .031, .268, .115), "plain", "#22202a", joint=joint) or m.add(tube([(s * .025, .09, .0), (s * .025, .005, .0), (s * .025, .004, .04)], .007, 4), "plain", "#e8a83a", joint=joint) for s in (-1, 1)]

def net_rack():
    """Nets hung out to dry, with floats and a row of flatfish."""
    m = Build("net_rack"); W = 3.2
    for x in (-W / 2, 0, W / 2):
        for s in (-1, 1): m.add(tube([(x + R(-.04, .04), -.15, s * .42), (x, 1.62, -s * .03), (x + R(-.05, .05), 1.86, -s * .09)], [.050, .040, .032], 6), "wood", GREY)
    m.add(tube([(-W / 2 - .28, 1.66, 0), (0, 1.62, 0), (W / 2 + .30, 1.67, 0)], .042, 7, smooth=6), "wood", GREY); [m.add(tube([(x + sin(a) * .06, 1.64 + .05 * cos(a), .07 * sin(a * 2)) for a in np.linspace(0, TAU, 9)], .014, 4, caps=False, uround=True), "rope", "#c9b68e") for x in (-W / 2, 0, W / 2)]
    def net(x0, x1, h, side, col, seed_): 
        f = lambda u, v: np.stack([lerp(x0, x1, u) + .10 * np.sin(v * 3 + u * 5 + seed_) * v, 1.68 - v * h * (1 - .22 * np.sin(u * pi) ** 2 + .05 * np.sin(u * 23)), side * (.05 + .26 * v + .07 * np.sin(u * 14 + seed_) * v)], -1); nu, nv = 17, 9
        for i in range(nu + 1): t = i / nu; m.add(tube(f(np.full(7, t), np.linspace(0, 1, 7)), .0065, 3, caps=False), "rope", col, shade=False)
        for j in range(1, nv + 1): t = j / nv; m.add(tube(f(np.linspace(0, 1, 12), np.full(12, t)), .0065 if j < nv else .014, 3, caps=False), "rope", col, shade=False)
        for i in range(7): t = (i + .5) / 7; p = f(np.array([t]), np.array([1.]))[0]; m.add(ball((.055, .04, .04), 8, 5).move(*p), "paint", pick(("#e07a2a", "#efe6d8", "#c8362e")), gloss=.2)
    net(-1.45, .35, 1.15, 1, "#4f8f86", 1); net(-.1, 1.5, 1.0, -1, "#b08a50", 4)
    rope(m, [(.12, 1.45, .06), (.85, 1.38, .10), (1.55, 1.46, .06)], .008, 4, 8)
    for i in range(5):
        x = .28 + i * .29
        with m.at(x, 1.40 - .02 * sin(i * .8 + .6), .10, rz=R(-6, 6)): P = [(0, 0), (.05, -.04), (.095, -.12), (.10, -.20), (.06, -.28), (.02, -.31), (.045, -.40), (-.045, -.40), (-.02, -.31), (-.06, -.28), (-.10, -.20), (-.095, -.12), (-.05, -.04)]; m.add(prism(P, .018, .006), "plain", pick(("#c8b090", "#b89c7c", "#d2bea0")), gloss=.15); m.add(ball(.009, 5, 3).move(.02, -.055, .010), "plain", "#22202a")
    with m.at(-1.2, 0, .95, ry=20): crate_(m, .46)
    with m.at(-1.2, .36, .95): [m.add(tube([(sin(a) * q, .03 + k * .03, cos(a) * q) for a in np.linspace(0, TAU, 13)], .022, 5, caps=False, uround=True), "rope", "#4f8f86") for k, q in ((0, .15), (1, .12), (2, .09))]
    m.solid(0, 0, W / 2 + .1, .40, 0, 1.7); m.spot("front", 0, 0, 1.3, pi); m.build()

def icecream_cart():
    m = Build("icecream_cart"); P, C = "#e58aa0", "#efe6d8"; m.joint("bell", "root", (-.62, 1.10, .30)).joint("cone", "root", (0, 2.18, 0))
    m.add(block(1.35, .62, .72, .05).move(0, .66, 0), "paint", P, gloss=.3); m.add(block(1.40, .08, .78, .02).move(0, .99, 0), "paint", C, gloss=.3); m.add(block(1.40, .07, .78, .02).move(0, .36, 0), "paint", C, gloss=.3); g = grid(lambda u, v: np.stack([(u - .5) * 1.30, .44 + v * .46, 0 * u + .366], -1), 1, 1); g.uv = g.v[:, :2] * [7.7, 1]; 
    for x, c in ((-.40, "#f2c94a"), (0, "#efe6d8"), (.40, "#8a5a3a")): m.add(lathe([(.105, 1.02), (.125, 1.03), (.125, 1.06), (.03, 1.09), (.03, 1.13), (0, 1.14)], 14).move(x, 0, 0), "metal", "#c9ccd0", gloss=.7)
    for s in (-1, 1):
        with m.at(s * .40, .34, .44 if s < 9 else 0): wheel(m, .34, 10, .045, "#efe6d8", "#4c4a50", .06)
        with m.at(s * .40, .34, -.44): wheel(m, .34, 10, .045, "#efe6d8", "#4c4a50", .06)
        for z in (-.33, .33): m.add(tube([(s * .62, 1.0, z), (s * .62, 1.98, z)], .020, 6), "paint", C, gloss=.3)
    n = 9
    for i in range(n):
        x0, x1 = (i / n - .5) * 1.6, ((i + 1) / n - .5) * 1.6; f = lambda u, v: np.stack([lerp(x0, x1, u), 2.14 - .30 * np.abs(v * 2 - 1) ** 1.6, (v - .5) * 1.15], -1); m.add(grid(f, 1, 8, thick=.012, look=(0, 1, 0)), "cloth", (P, C)[i % 2], trans=.4)
        for s in (-1, 1): a = np.linspace(0, pi, 6); w = (x1 - x0) / 2; m.add(prism(np.r_[[(-w, 0)], np.c_[-np.cos(a) * w, -.07 - np.sin(a) * .055], [(w, 0)]], .012, 0).move((x0 + x1) / 2, 1.85, s * .575), "cloth", (P, C)[i % 2], trans=.4)
    with m.at(0, 2.18, 0, joint="cone"):
        m.add(lathe([(0, -.06), (.03, -.04), (.17, .38), (.17, .41), (0, .41)], 14, crease=50), "wicker", "#d8a45a"); q = m.clay("#f3d9de", 420, 46, joint="cone"); q.add(S.ball((-.075, .47, .03), .125), k=.02, color="#ef9ab0").add(S.ball((.085, .48, -.02), .125), k=.02, color="#f6ecd2").add(S.ball((.0, .62, .0), .125), k=.02, color="#8a5a40"); m.add(ball(.040, 8, 6).move(.02, .76, .01), "plain", "#c8203a", gloss=.6); m.add(tube([(.02, .79, .01), (.05, .88, .0)], .006, 4), "plain", "#5a7a34"); [m.add(rod((R(-.1, .1), .70 + R(-.05, .02), .10), (R(-.1, .1), .70, .11), .012, .012, ends=True), "plain", pick(("#e8b93a", "#4b88b4", "#efe6d8"))) for _ in range(6)]
    with m.at(0, .66, .372): m.add(prism(ngon(18, .20), .016, 0, back=False), "paint", C); m.add(prism([(0, -.15), (.055, .0), (-.055, .0)], .02, 0, back=False).move(0, .0, .008), "paint", "#d8a45a"); [m.add(prism(ngon(10, .045) + [x, y], .02, 0, back=False).move(0, 0, .01), "paint", c) for x, y, c in ((-.035, .025, P), (.035, .025, "#f2c94a"), (0, .075, "#8a5a40"))]
    m.add(tube([(.68, .92, -.25), (.95, .98, -.25), (.95, .98, .25), (.68, .92, .25)], .018, 6), "metal", "#c9ccd0", gloss=.6); m.add(tube([(-.70, 1.02, .30), (-.74, 1.16, .30), (-.62, 1.18, .30)], .010, 5, smooth=6), "metal", GOLD); m.add(lathe([(.015, 1.16), (.045, 1.13), (.055, 1.08), (.078, 1.05), (.05, 1.06)], 12), "metal", GOLD, gloss=.8, joint="bell")
    m.solid(0, 0, .72, .50, 0, 1.0); m.spot("serve", 0, 0, 1.15, pi).spot("counter", 0, 1.05, .2).spot("seller", 0, 0, -1.0, 0); m.build()

ALL = dict(lighthouse=lighthouse, jetty=jetty, rowboat=rowboat, beach_hut=beach_hut, parasol=parasol, sandcastle=sandcastle, buoy=buoy, net_rack=net_rack, icecream_cart=icecream_cart)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
