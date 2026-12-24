"""The bog: a crooked hut on stilts, boardwalks, the concert stage and mushrooms to drum on."""
from bits import *
CREAM, OAK, IRON, STONE, GOLD = "#dcd6c8", "#7a5b3e", "#3a3a42", "#7f7a78", "#d0a040"
GREY, DARK = "#8d7f78", "#5f5058"

def fairy(m, a, b, sag=.35, step=.22, r=.036, first=0, lamps=4, joint=None):
    """A string of coloured bulbs from a to b. Bulbs are lamps 0..lamps-1 in turn."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); n = max(2, int(L / step)); t = np.linspace(0, 1, 9); P = a + (b - a) * t[:, None] - np.array([0, 1, 0]) * (4 * sag * t * (1 - t))[:, None]; m.add(tube(P, .007, 3, caps=False), "plain", "#2c3a34", shade=False, joint=joint)
    for i in range(n): t = (i + .5) / n; q = a + (b - a) * t - np.array([0, 4 * sag * t * (1 - t), 0]); k = (i + first) % lamps; m.add(lathe([(.014, -.018), (.012, 0)], 5).move(*q), "plain", "#2c3a34", shade=False, joint=joint); m.add(ball((r, r * 1.3, r), 6, 4).move(*(q - [0, .018 + r * 1.2, 0])), "lamp", ("#ffc874", "#f08aa8", "#8fe0c4", "#b89cf0")[k], accent=k / 15, shade=False, joint=joint)
def toadstool(m, h=.3, r=.16, color="#b8485a", spots=True, stem="#e6dccb", lean=(0, 0), lamp=None, tall=.62, joint=None):
    """h: height, r: radius of the cap."""
    x, z = lean; m.add(tube([(0, -.06, 0), (x * .3, h * .4, z * .3), (x, h * .86, z)], [r * .36, r * .26, r * .24], 8, smooth=5), "shroom", stem, joint=joint); c = lathe([(r * .2, h * .84), (r * .92, h * .80), (r, h * .83), (r * .97, h * .90), (r * .72, h * .90 + r * tall * .62), (r * .36, h * .90 + r * tall * .92), (0, h * .90 + r * tall)], 14, crease=60).move(x, 0, z); m.add(c, "lamp" if lamp is not None else "shroom", color, accent=0 if lamp is None else lamp / 15, trans=.15, joint=joint)
    if spots:
        for i in range(7): a = i * 2.4 + r * 9; q = .25 + .5 * ((i * .618) % 1); y = h * .90 + r * tall * (1 - q ** 2.2) ; m.add(ball((r * .13, r * .05, r * .13), 6, 3, bottom=pi / 2).rot(degrees(cos(a)) * q * .9, 0, -degrees(sin(a)) * q * .9).move(x + sin(a) * r * q, y - .004, z + cos(a) * r * q), "shroom", "#efe6d6", shade=False, joint=joint)
def reeds(m, x, z, n=7, h=1.3, r=.25):
    for i in range(n):
        a, d = R(0, TAU), R(0, r); q = np.array([x + sin(a) * d, -.2, z + cos(a) * d]); k = h * R(.7, 1.1); l = np.array([R(-.12, .12), 0, R(-.12, .12)]) * k; m.add(tube([q, q + l * .4 + [0, k * .6, 0], q + l + [0, k, 0]], [.011, .009, .006], 4, caps=False), "leaf", "#6d8a45", flex=lambda v, k=k: .05 * np.clip(v[:, 1] / k, 0, 1) ** 2, shade=False)
        if i % 2 == 0: m.add(tube([q + l + [0, k * .86, 0], q + l * 1.05 + [0, k * 1.02, 0]], .026, 6), "leaf", "#6a4428", flex=.05, shade=False)
        m.add(leaves([q] * 2, [(R(-.3, .3), 1, R(-.3, .3)) for _ in range(2)], [(R(-1, 1), .1, R(-1, 1)) for _ in range(2)], [k * .8, k * .65], "blade", droop=.3), "leaf", "#7f9c4c", flex=.05, trans=.25, shade=False)

def bog_hut():
    """Crooked, mossy and very proud of its lights. Deck at 1.0 m; the front is +z."""
    m = Build("bog_hut", 4); Y = 1.0; X, Z = 1.55, 1.30; OX, OZ = -.15, -.45
    # Stilts, crossed and crooked
    for x in (-2.05, -.65, .75, 2.05):
        for z in (-1.75, 0, 1.55):
            if abs(x) < 1 and z == 0: continue
            m.add(tube([(x * 1.10 + R(-.12, .12), -1.3, z * 1.10 + R(-.1, .1)), (x + R(-.05, .05), .0, z), (x + R(-.03, .03), Y - .05, z)], [.13, .115, .10], 7, smooth=5), "bark", lambda p, n: mixc("#4f5a3c", "#8a7668", smooth(-.1, .55, p[:, 1])))
    for a, b in (((-2.05, .15, 1.6), (-.65, .82, 1.6)), ((.75, .82, 1.6), (2.05, .2, 1.6)), ((-2.1, .8, -1.75), (-2.1, .15, 0)), ((2.1, .8, -1.75), (2.1, .15, 0)), ((-2.1, .15, 0), (-2.1, .8, 1.5)), ((2.1, .15, .1), (2.1, .8, 1.5))): m.add(beam(a, b, .09, .06, .01, wob=.01, seg=2), "wood", GREY)
    for z in (-1.75, 1.55): m.add(beam((-2.35, Y - .13, z), (2.35, Y - .13, z), .15, .13, .02, seg=4, wob=.01), "wood", GREY)
    x = -2.4
    while x < 2.38: w = R(.20, .30); m.add(block(w - .014, .06, 3.95 + R(-.16, .16), .008).rot(R(-.6, .6), R(-1, 1), R(-1, 1)).move(x + w / 2, Y - .03, -.08 + R(-.05, .05)), "wood", mixc(GREY, "#b8a690", R(0, .7)), vary=.10); x += w
    for i in range(3): y = Y * (3 - i) / 4 - .02; m.add(block(1.25, .07, .34, .012, wob=.01).rot(R(-2, 2), R(-3, 3), R(-2, 2)).move(-.15, y, 2.06 + i * .36), "wood", "#a08a78", vary=.08)
    for s in (-1, 1): m.add(beam((-.15 + s * .56, Y - .12, 1.75), (-.15 + s * .56, -.1, 3.10), .16, .07, .012), "wood", GREY)
    # The house itself, leaning: made straight and pushed over by the warp below
    HX, HZ = X + .50, Z + .55   # half the roof, and how high its top is above the deck: no wall may look out of it
    H = lambda x, z: 3.62 - 1.10 * np.sqrt(x * x + .035) - .10 * np.cos(z * 1.6) + .16 * np.exp(-((z - .3) / .6) ** 2) * np.exp(-(x / .35) ** 2) + .05 * noise(np.stack([x, x * 0, z], -1).astype(np.float32), 1.3, 3) - .10 * np.clip((np.abs(x) - HX + .35) / .35, 0, 1) ** 2
    RF = lambda x, z: float(H(np.array(float(x)), np.array(float(z))))
    def side(w, holes, roof, peak=None):
        h = 1.95; n = int(round(w * 2 / .2)); W = 2 * w / n
        for i in range(n):
            x = -w + (i + .5) * W; top = min(h - .04 if peak is None else h - .06 + (w - abs(x)) * .98, min(roof(x - W / 2), roof(x + W / 2)) - .06); hs = [q for q in holes if q[0] < x < q[2]]; seg = [(0, top)] if not hs else [(0, hs[0][1]), (hs[0][3], top)]
            for a, b in seg:
                if b - a > .03: m.add(block(W - .012, b - a, .045, .006, wob=.003).move(x, (a + b) / 2, 0), "wood", mixc(DARK, "#8d7a74", R(.15, .85)), vary=.10)
    with m.at(OX, Y, OZ):
        with m.at(0, 0, Z): side(X, [(-1.18, .85, -.42, 1.5), (-.12, 0, .80, 1.72)], lambda x: RF(x, Z), 1)
        with m.at(0, 0, -Z, ry=180): side(X, [(-.3, .95, .3, 1.55)], lambda x: RF(-x, -Z), 1)
        for s in (-1, 1):
            with m.at(s * X, 0, 0, ry=s * 90): side(Z, [(-.35, .85, .35, 1.5)], lambda x: RF(s * X, -s * x))
        m.add(prism([(.08 - X, 0), (X - .08, 0), (X - .08, 1.55), (0, 3.05), (.08 - X, 1.55)], 2 * Z - .15, 0), "inner", "#2a2024", ao=.6)
        for sz in (-1, 1): m.add(prism([(.03 - X, .02), (X - .03, .02)] + [(x, RF(x, sz * (Z - .05)) - .09) for x in np.linspace(X - .03, .03 - X, 11)], .02, 0).move(0, 0, sz * (Z - .05)), "inner", "#2a2024", ao=.6)   # no daylight between the boards
        for sx in (-1, 1):
            for sz in (-1, 1): m.add(tube([(sx * X, -.05, sz * Z), (sx * X * 1.01, 1.0, sz * Z), (sx * X, RF(sx * X, sz * Z) - .12, sz * Z)], .085, 6), "bark", "#7a665c")
        # Round windows, glowing
        for wx, wy, wz, ry in ((-.80, 1.17, Z + .02, 0), (X + .02, 1.17, 0, 90), (-X - .02, 1.17, 0, -90), (0, 1.25, -Z - .02, 180)):
            with m.at(wx, wy, wz, ry=ry): g = disc(.31, 18).rot(90, 0, 0); g.uvs(lambda v, uv: np.c_[v[:, 0] / .31, v[:, 1] / .62 + .5]); m.add(g, "window", accent=.25); m.add(tube([(sin(a) * .325, cos(a) * .325, .02) for a in np.linspace(0, TAU, 19)], .045, 6, caps=False), "bark", "#9a7c62"); m.add(tube([(-.31, 0, .02), (.31, 0, .02)], .016, 5) + tube([(0, -.31, .02), (0, .31, .02)], .016, 5), "wood", "#9a7c62")
        # Door with a mushroom cut into it
        with m.at(.34, 0, Z + .05):
            a = np.linspace(0, pi, 9); O = np.r_[[(.40, .02)], np.c_[np.cos(a) * .40, 1.28 + np.sin(a) * .36], [(-.40, .02)]]; m.add(prism(O, .05, .010), "planks", "#6d8a62"); m.add(block(.72, .07, .02, 0).move(0, .35, .034) + block(.72, .07, .02, 0).move(0, 1.12, .034), "metal", IRON); m.add(ball(.032, 7, 5).move(.28, .75, .05), "metal", GOLD, gloss=.8)
            m.add(tube([(.47, 0, .0), (.46, 1.26, .0), (.30, 1.62, .0), (0, 1.76, .0), (-.30, 1.62, 0), (-.46, 1.26, 0), (-.47, 0, 0)], .055, 6, smooth=16), "bark", "#8a6d58"); m.add(prism(np.r_[[(.035, -.10), (.035, .02), (.12, .02)], np.c_[np.cos(np.linspace(0, pi, 7)) * .12, .03 + np.sin(np.linspace(0, pi, 7)) * .09], [(-.12, .02), (-.035, .02), (-.035, -.10)]], .012, 0, back=False).move(0, 1.38, .028), "lamp", "#ffc874", accent=0)
        m.spot("door", .34, 0, Z + .45)
        # A roof of moss that has begun to live its own life
        g = grid(lambda u, v: np.stack([(u - .5) * 2 * HX, H((u - .5) * 2 * HX, (v - .5) * 2 * HZ), (v - .5) * 2 * HZ], -1), 22, 16, thick=.17, look=(0, 1, 0)); m.add(g, "earth", lambda p, n: mixc("#6b5a44", "#7a9a48", smooth(.10, .32, n[:, 1] + .25 * noise(p.astype(np.float32), 1.5, 5)))); n = 150; q = np.c_[rng.uniform(-HX, HX, n), np.zeros(n), rng.uniform(-HZ, HZ, n)]; q[:, 1] = H(q[:, 0], q[:, 2]) - .02
        for side_ in range(3): A = rng.uniform(0, TAU, n); m.add(leaves(q, np.c_[np.cos(A) * .5, np.ones(n), np.sin(A) * .5], np.c_[np.cos(A), np.full(n, .3), np.sin(A)], rng.uniform(.10, .26, n), "blade", droop=.3), "leaf", pick(("#7f9f4e", "#9ab860", "#6c8c40")), trans=.2, flex=.03, shade=False, ao=.4, group="near")
        e = np.linspace(-HZ, HZ, 26)   # moss hanging from the eaves
        for s in (-1, 1): P = np.array([(s * HX, float(H(np.array(s * HX), np.array(z))) - .10, z) for z in e]); P = np.repeat(P, 2, 0) + rng.normal(0, .03, (52, 3)); m.add(leaves(P, np.tile([s * .15, -1, 0], (52, 1)) + rng.normal(0, .12, (52, 3)), np.tile([s, .1, 0], (52, 1)), rng.uniform(.14, .42, 52), "long", droop=.05), "leaf", "#7d9a4a", trans=.25, flex=.03, shade=False)
        for x, z, h, r, c in ((.62, .9, .42, .24, "#c0526a"), (.88, .55, .26, .15, "#c0526a"), (-.75, -.6, .5, .28, "#a07ac0"), (-1.05, .6, .22, .13, "#d08a4a")):
            with m.at(x, float(H(np.array(x), np.array(z))) - .06, z, rz=-degrees(.32 * np.sign(x))): toadstool(m, h, r, c)
        # The stovepipe
        m.add(tube([(-.75, 2.2, -.7), (-.78, 3.55, -.72), (-.62, 3.85, -.7), (-.66, 4.25, -.7)], .095, 9, smooth=12), "metal", "#6a6468"); m.add(lathe([(.04, .20), (.20, .15), (.21, .17), (.03, .29)], 10).move(-.66, 4.20, -.7), "metal", "#6a6468"); [m.add(tube([(-.66 + sin(a) * .085, 4.17, -.7 + cos(a) * .085), (-.66 + sin(a) * .12, 4.385, -.7 + cos(a) * .12)], .010, 4), "metal", "#55504f") for a in (.4, 2.5, 4.6)]; m.spot("chimney", -.66, 4.45, -.7)
    # Rail with lights, a lantern, a frog who guards the door
    P = [(-2.3, 1.72), (2.3, 1.72), (2.3, -1.9), (-2.3, -1.9)]
    for x, z in ((-2.3, 1.72), (-.95, 1.76), (.65, 1.76), (2.3, 1.72), (2.32, -.1), (2.3, -1.9), (-2.32, -.1), (-2.3, -1.9)): m.add(tube([(x, Y - .15, z), (x + R(-.05, .05), Y + .92, z + R(-.04, .04))], [.05, .04], 6), "bark", "#8a766a")
    for a, b in (((-2.3, 1.72), (-.95, 1.76)), ((.65, 1.76), (2.3, 1.72)), ((2.3, 1.72), (2.32, -.1)), ((2.32, -.1), (2.3, -1.9)), ((-2.3, 1.72), (-2.32, -.1)), ((-2.32, -.1), (-2.3, -1.9))): m.add(tube([(a[0], Y + .82, a[1]), ((a[0] + b[0]) / 2, Y + .78 + R(-.03, .03), (a[1] + b[1]) / 2), (b[0], Y + .82, b[1])], .035, 6, smooth=4), "bark", "#8a766a"); fairy(m, (a[0], Y + .80, a[1] + .02), (b[0], Y + .80, b[1] + .02), .16, .24)
    fairy(m, (-2.3, Y + .86, 1.72), (OX - X - .2, Y + 2.05, OZ + Z + .5), .15); fairy(m, (2.3, Y + .86, 1.72), (OX + X + .3, Y + 2.05, OZ + Z + .5), .15); fairy(m, (OX - X - .35, Y + 1.98, OZ + Z + .52), (OX, Y + 3.42, OZ + Z + .56), .08, first=1); fairy(m, (OX, Y + 3.42, OZ + Z + .56), (OX + X + .35, Y + 1.98, OZ + Z + .52), .08, first=2)
    with m.at(1.55, Y, 1.05, ry=-20): m.add(lathe([(.16, 0), (.15, .28), (.18, .30), (.17, .33), (0, .33)], 10), "wood", "#9a7c62"); m.add(ball((.12, .09, .13), 12, 8).move(0, .41, 0) + ball((.09, .065, .09), 10, 7).move(0, .50, .06), "plain", "#7a9f45", gloss=.5); [m.add(ball(.030, 7, 5).move(s * .05, .56, .08), "plain", "#efe6b0", gloss=.6) or m.add(ball(.014, 6, 4).move(s * .056, .565, .104), "plain", "#22202a") or m.add(ball((.035, .025, .07), 7, 5).move(s * .10, .35, .07), "plain", "#7a9f45", gloss=.5) for s in (-1, 1)]
    with m.at(-1.75, Y, 1.1, ry=15): bucket(m, .14, .25, color="#8a6a50", kind="wood", water=True)
    with m.at(-1.65, Y + 2.02, OZ + Z + .40): lantern(m, .85, lamp=0)
    for x, z in ((-2.6, 2.3), (2.7, 1.9), (2.6, -2.3), (-2.7, -1.4), (1.3, 2.7)): reeds(m, x, z, 6, 1.35)
    for x, z, h in ((-1.4, 2.6, .34), (1.9, 2.75, .26), (-2.45, .9, .30)):
        with m.at(x, -.05, z): toadstool(m, h, h * .5, "#c0526a")
    m.warp(lambda p: np.stack([p[:, 0] + (.16 * np.clip(p[:, 1] - Y, 0, 9) ** 1.2 * .42 - .03 * np.sin(p[:, 1] * 2.2)) * (p[:, 1] > Y), p[:, 1] + .05 * np.sin(p[:, 0] * 1.7) * smooth(Y + .4, Y + 2.2, p[:, 1]), p[:, 2] + .05 * np.sin(p[:, 1] * 1.4) * smooth(Y, Y + 1, p[:, 1])], 1))
    m.solid(0, -.08, 2.40, 1.98, -.5, Y, surface="wood"); [m.solid(-.15, 2.06 + i * .36, .62, .18, -.5, Y * (3 - i) / 4, surface="wood") for i in range(3)]; m.solid(OX, OZ, X + .05, Z + .05, Y, Y + 3.4, noTop=True); m.circle(1.55, 1.05, .20, Y, Y + .5)
    for a, b in (((-2.3, 1.74), (-.95, 1.74)), ((.65, 1.74), (2.3, 1.74)), ((2.32, 1.72), (2.32, -1.9)), ((-2.32, 1.72), (-2.32, -1.9)), ((-2.3, -1.92), (2.3, -1.92))): m.solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, max(.03, abs(a[0] - b[0]) / 2), max(.03, abs(a[1] - b[1]) / 2), Y, Y + .85, noTop=True)
    m.spot("porch", 0, Y, 1.3, 0).spot("stand", -.15, 0, 3.6, pi); m.build(near=.3, far=2.4)

def boardwalk():
    """2 m along +x, for along(): deck .30 above the line it follows."""
    m = Build("boardwalk"); W, T = 1.25, .30; x = 0; k = 8
    for i in range(k): m.add(block(2 / k - .02, .05, W + R(-.08, .08), .007).rot(R(-.7, .7), R(-1.6, 1.6), R(-1, 1)).move((i + .5) * 2 / k, T - .025 + R(-.006, .006), R(-.03, .03)), "wood", mixc(GREY, "#b8a690", R(0, .8)), vary=.10)
    for z in (-.42, .42): m.add(rod((0, T - .11, z), (2, T - .11, z), .11, .09), "wood", GREY)
    for z in (-.66, .66): m.add(tube([(.12, -1.0, z * 1.02), (.12, .1, z), (.12, T + .22, z)], [.075, .070, .060], 7), "bark", lambda p, n: mixc("#4f5a3c", "#8a7668", smooth(-.1, .3, p[:, 1]))); m.add(ball((.062, .02, .062), 7, 3, bottom=pi / 2).move(.12, T + .22, z), "wood", "#c0b09c")
    m.add(rod((.12, T - .15, -.7), (.12, T - .15, .7), .09, .07, ends=True), "wood", GREY); turf(m, .3, .72, .1, 5, .25); turf(m, 1.4, -.70, .1, 5, .25); m.solid(1, 0, 1.0, W / 2, -.8, T, surface="wood"); m.build(ground=-.1)

def bog_stage():
    """Round stage, r 6, deck at .40, with an enormous mushroom bent over it like a shell. Lamps 0-4 are the footlights."""
    m = Build("bog_stage", 3); T, RR = .40, 5.75; z = -RR
    while z < RR - .02: w = min(R(.24, .33), RR - z); c = z + w / 2; L = 2 * sqrt(max(.05, RR * RR - max(abs(z), abs(z + w)) ** 2)) + .12; m.add(block(L, .06, w - .016, .008, seg=2, wob=.003).move(R(-.02, .02), T - .03, c), "wood", mixc("#8a7264", "#b89a7c", R(0, 1)), vary=.10); z += w
    n = 40
    for i in range(n): a = i / n * TAU; m.add(rock(.98 * R(.9, 1.1), .62, .62, 3, .09, .60).rot(R(-4, 4), degrees(a) + R(-4, 4), R(-4, 4)).move(sin(a) * 5.92, .13 + R(-.03, .02), cos(a) * 5.92), "mossy", mixc(STONE, pick(("#a59c94", "#6a6a78", "#948678")), R(.1, .7)), vary=.05)
    # Inlay in the middle of the floor
    m.add(prism(ngon(28, 1.35), .02, 0, [ngon(28, 1.22)], back=False).rot(-90, 0, 0).move(0, T + .004, 0), "paint", "#7a5a9a"); 
    with m.at(0, T + .008, 0, rx=-90): m.add(prism(ngon(12, .22) + [-.38, -.42], .02, 0, back=False) + prism(ngon(12, .22) + [.38, -.28], .02, 0, back=False) + prism([(-.24, -.42), (-.16, -.42), (-.16, .42), (.52, .56), (.52, -.28), (.60, -.28), (.60, .80), (-.24, .62)], .02, 0, back=False), "paint", "#e0c070")
    # The shell: gills in front, a red cap behind
    N = 26; O = np.array([0, T + .25, -4.35]); A0 = radians(104)
    def shell(u, v, back=0.):
        f = (u - .5) * 2 * A0; q = np.clip(v, 0, 1); Rm = 4.35 + .45 * np.cos(f) + .16 * np.cos(f * 6.5); r = Rm * (.10 + .90 * q); z = -1.05 * np.sin(q * pi * .62) + 2.75 * q ** 2.6 * (.55 + .45 * np.cos(f * .8)) - back * (.10 + .55 * np.sin(np.clip(q, 0, 1) * pi) ** .7)
        y = np.cos(f) * r; y = np.where(y < 0, y * .30, y); return np.stack([np.sin(f) * r, O[1] + y, O[2] + z], -1)
    def gills(u, v): p = shell(u, v); w = np.abs(((u * N) % 1) - .5) * 2; p[..., 2] += .17 * w * np.sin(np.clip(v * 1.05, 0, 1) * pi) ** .5; return p
    g = grid(gills, N * 4, 9).face(0, 0, 1); U = np.repeat(np.linspace(0, 1, N * 4 + 1), 10); k = np.abs(((U * N) % 1) - .5) * 2; k = k[:len(g.v)] if len(k) != len(g.v) else k; m.add(g.paint(lambda v, n: mixc("#a8788a", "#f0dcc6", k ** 1.2)), "shroom", trans=.25)
    b = grid(lambda u, v: shell(u, v, 1.), 44, 12).face(0, 0, -1); m.add(b, "shroom", lambda p, n: mixc("#8f3350", "#c4505e", smooth(-.6, .7, noise(p.astype(np.float32), .5, 3))), gloss=.12)
    rim = shell(np.linspace(0, 1, 60), np.ones(60)); m.add(tube(rim + [0, 0, -.04], .15, 8), "shroom", "#d8707a", trans=.1)
    for i in range(26): u, v = .06 + .88 * ((i * .618) % 1), .30 + .62 * ((i * .381 + .1) % 1); q = shell(np.array([u]), np.array([v]), 1.)[0]; e = .01; du = shell(np.array([u + e]), np.array([v]), 1.)[0] - q; dv = shell(np.array([u]), np.array([v + e]), 1.)[0] - q; nn = unit(np.cross(du, dv)); nn = nn if nn[2] < 0 else -nn; r = R(.13, .34); P = ball((r, .07, r), 9, 4, bottom=pi / 2); F = frame(nn); M = np.stack([F[:, 1], F[:, 0], F[:, 2]], 1); m.add(P.turn(M).move(*(q - nn * .015)), "shroom", "#eee3d2")
    m.add(tube([(.2, -.5, -5.9), (.05, .5, -5.6), (0, 1.25, -5.0), (0, 1.5, -4.75)], [1.25, .95, .70, .62], 16, smooth=9), "shroom", "#e2d3bf"); m.add(lathe([(1.0, -.24), (1.22, -.36), (1.15, -.22), (.86, .0)], 18, wob=.05).rot(-28, 0, 0).move(.02, 1.05, -5.25), "shroom", "#efe4d2")
    # Neighbours, footlights, lanterns, reeds
    for x, z, h, r, c in ((-5.0, -3.9, 1.7, .95, "#7a5ab0"), (-4.35, -5.0, 1.0, .55, "#7a5ab0"), (5.1, -3.7, 1.35, .80, "#d08a3a"), (4.5, -4.75, 2.1, .85, "#d08a3a"), (5.75, -2.6, .7, .42, "#7a5ab0"), (-5.9, -2.3, .75, .45, "#c0526a")):
        with m.at(x, 0 if hypot(x, z) > 6 else T, z): toadstool(m, h, r, c, lean=(R(-.12, .12), R(0, .15)))
    for i in range(5):
        a = (i - 2) * .30
        with m.at(sin(a) * 5.92, .36, cos(a) * 5.92): toadstool(m, .24, .15, ("#f4a0c0", "#8fdcae", "#ffe08a", "#8fd8e8", "#ffb87a")[i], False, lamp=i)
    top = [shell(np.array([u]), np.array([1.]))[0] for u in (.16, .34, .66, .84)]; posts = [(-5.35, 2.9), (-3.2, 5.35), (3.2, 5.35), (5.35, 2.9)]
    for (x, z), t in zip(posts, top): m.add(tube([(x, -.3, z), (x * 1.01, 1.6, z), (x * .985, 3.0, z * .985)], [.085, .07, .055], 7), "bark", "#8a766a"); m.add(tube([(x * .985, 2.92, z * .985), (x * .93, 3.02, z * .93)], .025, 5), "metal", IRON); fairy(m, (x * .985, 2.98, z * .985), t + [0, .05, .1], .65, .42, .055, lamps=4)
    fairy(m, (-5.27, 2.95, 2.86), (-3.15, 2.95, 5.27), .45, .36, .05); fairy(m, (3.15, 2.95, 5.27), (5.27, 2.95, 2.86), .45, .36, .05)
    for x, z in posts:
        with m.at(x * .93, 3.0, z * .93): lantern(m, .8, lamp=5)
    for x, z in ((-6.7, .6), (6.7, .3), (-6.3, -3.9), (6.6, -4.3), (-2.4, -6.7), (2.6, -6.6)): reeds(m, x, z, 7, 1.4, .35)
    m.circle(0, 0, 6.1, -.4, T, surface="wood"); m.solid(0, -4.75, 3.3, .55, T, 5, noTop=True); m.circle(0, -5.6, 1.05, 0, 5, noTop=True); [m.solid(s * 4.0, -4.15, .75, .4, T, 3, s * -.5, noTop=True) for s in (-1, 1)]; [m.circle(x, z, .12, 0, 3, noTop=True) for x, z in posts]; [m.circle(x, z, r * .55, 0, h, noTop=True) for x, z, h, r in ((-5.0, -3.9, 1.7, .95), (5.1, -3.7, 1.35, .8), (4.5, -4.75, 2.1, .85))]
    m.spot("middle", 0, T, 0).spot("audience", 0, 0, 8.4, pi).spot("shell", 0, 2.6, -3.8); m.build(near=.35, far=3)

def music_shroom():
    """A drum that grew by itself, .72 m. Cap takes the tint; the skin on top is lamp 0."""
    m = Build("music_shroom"); m.joint("cap", "root", (0, .40, 0)); m.add(lathe([(.24, -.05), (.20, .06), (.17, .22), (.20, .42), (.22, .46)], 14, wob=.03), "shroom", "#e9dfcc"); m.add(lathe([(.21, .27), (.30, .24), (.29, .26), (.215, .30)], 14, wob=.05), "shroom", "#f2ead8")
    with m.at(joint="cap"):
        g = grid(lambda u, v: np.stack([np.sin(u * TAU) * (.12 + v * .36), .47 - .05 * v + .03 * np.abs(((u * 22) % 1) - .5) * 2 * np.sin(v * pi), np.cos(u * TAU) * (.12 + v * .36)], -1), 88, 2).face(0, -1, 0); m.add(g, "shroom", "#c8a890")
        m.add(lathe([(.47, .40), (.505, .42), (.515, .47), (.49, .55), (.42, .62), (.375, .645)], 24, crease=60), "accent", "#f4efe8", gloss=.25); m.add(lathe([(.385, .642), (.38, .665), (.35, .675), (.20, .70), (0, .705)], 24, crease=60), "lamp", "#f4e8d0", accent=0, trans=.3); m.add(tube([(sin(a) * .382, .655, cos(a) * .382) for a in np.linspace(0, TAU, 25)], .016, 5, caps=False, uround=True), "rope", "#c9a86a")
        for i in range(12): a, b = i / 12 * TAU, (i + .5) / 12 * TAU; m.add(tube([(sin(a) * .384, .65, cos(a) * .384), (sin((a + b) / 2) * .488, .565, cos((a + b) / 2) * .488), (sin(b) * .518, .465, cos(b) * .518)], .008, 4, caps=False), "rope", "#d8bc82", shade=False); c = (i + 1) / 12 * TAU; m.add(tube([(sin(b) * .518, .465, cos(b) * .518), (sin((c + b) / 2) * .488, .565, cos((c + b) / 2) * .488), (sin(c) * .384, .65, cos(c) * .384)], .008, 4, caps=False), "rope", "#d8bc82", shade=False)
    turf(m, .22, .10, .1, 6, .16); turf(m, -.2, .12, .1, 6, .14)
    for x, z, h in ((.33, .18, .16), (-.30, .22, .12)):
        with m.at(x, 0, z): toadstool(m, h, h * .5, "#c0526a", False)
    m.circle(0, 0, .30, 0, .69); m.spot("top", 0, .71, 0, 0, "cap"); m.build()

ALL = dict(bog_hut=bog_hut, boardwalk=boardwalk, bog_stage=bog_stage, music_shroom=music_shroom)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
