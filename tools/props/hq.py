"""The headquarters of the monster catchers, right beside the pet shop. It is well hidden: it looks exactly like a muffin.

A pleated paper cup with round windows, icing that has run a little, and a cherry that blinks when somebody has seen a
monster. The chimney is a birthday candle, and a periscope sticks up through the icing and looks at whoever comes by."""
from bits import *
RED, CREAM, TEAL, GOLD, OAK, STONE, IRON, PINK = "#d8344a", "#f4e9d6", "#1f7f86", "#e0b040", "#6b523c", "#9a9389", "#3a3a42", "#f59ac0"
PLEATS = 32                      # red and white by turns
Y0, Y1 = .12, 2.86               # the cup: from its bottom to its edge
def cup(y): return 2.44 + .66 * (np.asarray(y, float) - Y0) / (Y1 - Y0)      # how wide it is up there

SPRINKLES = ("#ffd84a", "#5fd0e6", "#ffffff", "#8fdc6a", "#ff7a59", "#b690ff")

def swirl(t):
    """The icing goes round and up: angle, radius, height and thickness at 0..1."""
    a = t * TAU * 2.75 + 2.2; r = 2.62 * (1 - t) ** .86 + .10 * (1 - t); y = 3.20 + 2.22 * t ** 1.02; return a, r, y, (.74 - .34 * t) * (.45 + .55 * float(smooth(0, .13, t)))
def top_of(m_, x, z):
    """How high the icing is over this place: found by asking the finished clay."""
    return m_

def hq():
    m = Build("hq", 41); near = dict(group="near", shade=False)

    # --- The paper cup --------------------------------------------------------------------------------------
    n = PLEATS * 2 * 4                                            # points round it: four to every fold
    doorway = lambda a, y: (np.cos(a) > 0) & (np.abs(np.sin(a) * 2.72) < (.57 if y < 1.48 else sqrt(max(0, .57 ** 2 - (y - 1.48) ** 2))))
    a = np.linspace(0, TAU, n + 1); ys = np.array([-.95, Y0, .55, 1.05, 1.48, 1.62, 1.76, 1.90, 2.04, 2.45, Y1 - .06, Y1]); K = len(ys) - 1; fold = np.abs(((a * PLEATS / TAU) % 1) - .5) * 2      # 0..1..0 over one pleat
    rr = np.stack([cup(max(y, Y0)) + (fold - .5) * (.085 + .055 * k / K) + (.05 if k == K else 0) for k, y in enumerate(ys)]); yy = np.stack([np.full(n + 1, y) + (.055 * (fold - .5) if k > K - 2 else 0) for k, y in enumerate(ys)])
    P = np.stack([np.sin(a) * rr, yy, np.cos(a) * rr], -1); uv = np.stack([np.broadcast_to(a * 2.8, rr.shape), yy], -1); f = []
    for i in range(len(ys) - 1):
        for j in range(n):
            am, ym = (a[j] + a[j + 1]) / 2, (ys[i] + ys[i + 1]) / 2
            if doorway(am, ym): continue
            p = i * (n + 1) + j; q = p + n + 1; f += [[p, p + 1, q], [p + 1, q + 1, q]]
    col = lambda v, nn: np.where((np.floor(((np.arctan2(v[:, 0], v[:, 2]) % TAU) * PLEATS / TAU) * 1.0 + 1e-3) % 2 == 0)[:, None], colour(RED), colour(CREAM))
    g = Mesh(P.reshape(-1, 3), None, f, uv.reshape(-1, 2)); g = flat(g, 28)          # every face of a pleat is flat, and has one colour
    mid = g.v[g.f].mean(1); band = np.floor((np.arctan2(mid[:, 0], mid[:, 2]) % TAU) * PLEATS / TAU + 1e-6).astype(int) % 2; g.c = np.repeat(np.where(band[:, None] == 0, colour(RED), colour(CREAM)), 3, 0).astype(float)
    m.add(g, "paper")
    m.add(lathe([(cup(Y1) - .02, Y1 - .10), (2.2, Y1 + .02), (0, Y1 + .02)], 24), "plain", "#e8c08a", ao=.8)                      # the cake under the icing
    # stones round its foot
    for i in range(34):
        q = (i + .5) / 34 * TAU; r = 2.62 + R(-.03, .05)
        if abs(sin(q) * r) < 1.02 and cos(q) > 0: continue
        m.add(hide(rock(.50, .34, .34, 2, .12, .55).rot(0, degrees(q), 0).move(sin(q) * r, .07 + R(-.03, .03), cos(q) * r), (0, -1, 0)), "mossy", STONE, vary=.12)

    # --- The icing ------------------------------------------------------------------------------------------
    p = m.clay(PINK, tris=9000, res=120, kind="plain", soft=.10, gloss=.55, trans=.10, agg=4)
    p.add(S.ring((0, 3.10, 0), 2.80, .56, "y"), k=.16)                                              # it lies on the edge of the paper all the way round ...
    N = 58; ts = np.linspace(0, 1, N); A = [swirl(t) for t in ts]; pts = [(sin(a) * r, y, cos(a) * r) for a, r, y, _ in A]
    p.add(S.tube([tuple(float(v) for v in q) for q in pts], [float(q[3]) for q in A]), k=.16)                # ... and from there it winds upwards
    p.add(S.ball((0, 3.35, 0), (2.7, 1.0, 2.7)), k=.2); p.add(S.ball((0, 4.4, 0), (1.5, 1.0, 1.5)), k=.2); p.add(S.ball((0, 5.30, 0), (.62, .42, .62)), k=.16)
    drips = [(28, 1.02, .24), (52, .50, .20), (81, .86, .25), (112, .58, .20), (139, 1.05, .24), (168, .66, .22), (201, .95, .25), (228, .52, .20), (252, .90, .24), (283, .60, .21), (309, .98, .25), (334, .46, .20)]
    for d, l, r in drips:
        q = radians(d); e = lambda y, o=.0: (sin(q) * (cup(min(y, Y1)) + .06 + o), y, cos(q) * (cup(min(y, Y1)) + .06 + o))
        p.add(S.tube([e(3.05, .10), e(2.75, .07), e(2.90 - l * .55, .03), e(2.90 - l, .0)], [r * 1.5, r * 1.05, r * .72, r * .95]), k=.16)

    # --- What sits in the icing. Found by looking for the surface from above or from the side ------------------
    clay = m.parts[-1]["clay"]; field = clay.sm_ if hasattr(clay, "sm_") else None
    shapes = [(o[1], o[3]) for o in clay.ops]
    def dist(P_):
        P_ = np.asarray(P_, np.float32).reshape(-1, 3); d = None
        for sh, k in shapes:
            q = sh.f(P_); d = q if d is None else -np.log(np.exp(-np.clip((d) / (k * .35), -60, 60)) + np.exp(-np.clip(q / (k * .35), -60, 60))) * (k * .35)
        return d
    def surface(o, d, far=9.):
        """From o along d until the icing is met; and which way it faces there."""
        o, d = np.array(o, float), unit(d); t = 0.
        for _ in range(90):
            q = float(dist(o + d * t)[0]); t += q * .8
            if q < .004 or t > far: break
        x = o + d * t; e = .02; g_ = np.array([float(dist(x + np.eye(3)[i] * e)[0] - dist(x - np.eye(3)[i] * e)[0]) for i in range(3)]); return x, unit(g_), t < far
    many = 420; q, el = rng.uniform(0, TAU, many), rng.uniform(.10, 1.25, many); D = -np.c_[np.sin(q) * np.cos(el), np.sin(el), np.cos(q) * np.cos(el)]; X = np.c_[0 * q, rng.uniform(3.1, 4.6, many), 0 * q] - D * 7
    for _ in range(46): X += D * dist(X)[:, None] * .82
    G_ = np.stack([dist(X + np.eye(3)[i] * .02) - dist(X - np.eye(3)[i] * .02) for i in range(3)], 1); G_ /= np.linalg.norm(G_, axis=1, keepdims=True); placed = []
    for x, nn, far in zip(X, G_, np.abs(dist(X)) > .02):
        if len(placed) > 83 or far or nn[1] < -.05 or x[1] < 2.95 or x[1] > 5.35 or any(np.linalg.norm(x - y) < .40 for y in placed): continue
        placed.append(x); side = unit(np.cross(nn, [R(-1, 1), R(-1, 1), R(-1, 1)])); L = R(.17, .23); r = .060; c = SPRINKLES[len(placed) % len(SPRINKLES)]
        w = [x + nn * .018 - side * L, x + nn * .034, x + nn * .018 + side * L]; lit = len(placed) % 4 == 0
        g = tube([w[0] - side * .045, w[0] - side * .02, w[0], w[1], w[2], w[2] + side * .02, w[2] + side * .045], [.0, r * .8, r, r, r, r * .8, .0], 7, caps=False)
        m.add(g, "lamp" if lit else "plain", c, gloss=.6, accent=(1 + len(placed) // 4 % 5) / 15 if lit else 0, shade=False)

    # --- The cherry: a lamp that blinks when there is a monster about ---------------------------------------------
    m.joint("cherry", "root", (0, 5.62, 0))
    with m.at(0, 5.62, 0, joint="cherry"):
        prof = [(0, .0), (.25, .015), (.45, .14), (.565, .40), (.555, .66), (.43, .88), (.24, .955), (.09, .93), (0, .895)]; m.add(lathe(curve(prof, 18), 22), "lamp", "#e0142c", gloss=1., accent=6 / 15)
        m.add(tube([(0, .90, 0), (.05, 1.20, .02), (.20, 1.52, .02), (.42, 1.74, 0)], [.045, .036, .036, .060], 7, smooth=10), "plain", "#6f8a34", gloss=.2)
        m.add(leaves([(.16, 1.45, .02)], [(1., .12, .15)], [(0, 1, .1)], .62, "round", droop=.28), "leaf", "#5f9a3a", trans=.3, flex=.02)
        m.spot("cherry", 0, .48, 0, joint="cherry")
    m.add(lathe([(.66, 5.40), (.70, 5.55), (.52, 5.66), (.30, 5.68)], 20), "plain", "#fff3f6", gloss=.6)                            # a blob of cream under it

    # --- The chimney is a candle from somebody's birthday -----------------------------------------------------------
    cx, cz = -1.72, -.62; x, _, _ = surface((cx, 9, cz), (0, -1, 0)); cy = float(x[1]) - .25
    with m.at(cx, cy, cz, rz=3, rx=-2):
        H = 1.75; g = lathe([(0, 0), (.200, 0), (.200, H - .03), (.175, H), (.10, H - .04), (0, H - .05)], 16); t = g.v[:, 1] / .42 + np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU
        rows = 26; b = grid(lambda u, v: np.stack([np.sin(u * TAU) * .206, v * (H - .03), np.cos(u * TAU) * .206], -1), 24, rows); s_ = (b.v[:, 1] / .50 + np.arctan2(b.v[:, 0], b.v[:, 2]) / TAU) % 1
        m.add(g, "plain", "#fbf4e6", gloss=.35); q = grid(lambda u, v: np.stack([np.sin((u + v * 3.4) * TAU + 0) * .211, v * (H - .10) + .03 + (u * 0), np.cos((u + v * 3.4) * TAU) * .211], -1), 1, 2)
        for k in range(2): m.add(grid(lambda u, v, k=k: np.stack([np.sin((v * 3.2 + k * .5 + u * .20) * TAU) * .2075, v * (H - .16) + .05, np.cos((v * 3.2 + k * .5 + u * .20) * TAU) * .2075], -1), 3, 40), "plain", "#4fb3d9", gloss=.35, shade=False)
        for a_, l in ((40, .22), (150, .34), (255, .16)): q = radians(a_); m.add(tube([(sin(q) * .17, H - .01, cos(q) * .17), (sin(q) * .213, H - .07, cos(q) * .213), (sin(q) * .213, H - l, cos(q) * .213)], [.03, .04, .045], 6), "plain", "#fffaf0", gloss=.4)
        m.add(tube([(0, H - .06, 0), (.01, H + .10, 0), (.035, H + .16, 0)], .016, 5), "plain", "#2c2620")
        for ry in (0, 90): m.add(grid(lambda u, v: np.stack([(u - .5) * .30, H + .06 + v * .52, 0 * u], -1), 2, 4).uvs(lambda v, uv: np.c_[(v[:, 0]) / .15, (v[:, 1] - H - .06) / .52]).rot(0, ry, 0).move(.03, 0, 0), "fire", "#ffffff", **near)
        m.spot("chimney", .03, H + .55, 0)

    # --- The periscope: it turns, and it ducks ------------------------------------------------------------------------
    sx, sz = 1.30, .95; x, _, _ = surface((sx, 9, sz), (0, -1, 0)); sy = float(x[1]); m.add(lathe([(.20, sy - .16), (.20, sy + .06), (.155, sy + .10), (.13, sy + .10)], 14).move(sx, 0, sz), "metal", GOLD, gloss=.7)
    m.joint("scope", "root", (sx, sy + .06, sz))
    with m.at(sx, sy + .06, sz, joint="scope"):
        m.add(tube([(0, -1.0, 0), (0, .62, 0)], .105, 12, caps=False), "metal", "#c98f3a", gloss=.75)
        for y in (.10, .40): m.add(lathe([(.105, y - .025), (.125, y - .02), (.125, y + .02), (.105, y + .025)], 12), "metal", GOLD, gloss=.8)
        m.add(tube([(0, .60, 0), (0, .72, .01), (0, .80, .08), (0, .82, .20), (0, .82, .30)], [.105, .108, .118, .130, .135], 12, smooth=9), "metal", "#c98f3a", gloss=.75)
        m.add(lathe([(.135, 0), (.185, .02), (.190, .09), (.160, .10), (.150, .04), (0, .035)], 18, crease=30).rot(90, 0, 0).move(0, .82, .28), "metal", GOLD, gloss=.85)
        m.add(ball((.150, .150, .055), 16, 8).move(0, .82, .315), "plain", "#12202e", gloss=1.); m.add(ball((.085, .085, .03), 14, 6).move(0, .82, .352), "plain", "#5fc6d8", gloss=1.); m.add(ball((.042, .042, .02), 10, 5).move(0, .82, .373), "plain", "#0c1118", gloss=1.); m.add(ball((.024, .024, .012), 8, 4).move(-.04, .86, .37), "plain", "#ffffff", shade=False)
        m.add(tube([(cos(t) * .20, .82 + sin(t) * .20, .20 + .20 * max(0, sin(t))) for t in np.linspace(.15, pi - .15, 8)], .022, 6), "metal", GOLD, gloss=.7)       # an eyebrow
        m.spot("scope", 0, .82, .40, joint="scope")

    # --- Round windows, with a bar across --------------------------------------------------------------------------------
    for k, (d, y, r) in enumerate(((43, 1.42, .37), (-43, 1.42, .37), (84, 1.30, .33), (-84, 1.36, .33), (128, 1.42, .37), (-124, 1.42, .37), (176, 1.42, .40))):
        q = radians(d); lean = degrees(atan2(.66, Y1 - Y0))
        with m.at(sin(q) * (cup(y) + .035), y, cos(q) * (cup(y) + .035), ry=d):
            with m.at(rx=lean):
                g = disc(r - .02, 22).rot(90, 0, 0); g.uvs(lambda v, uv: np.c_[v[:, 0] / r, v[:, 1] / r * .5 + .5]); g.seed[:] = R(); m.add(g, "window", accent=.18, gloss=.8)
                a_ = np.linspace(0, TAU, 25); m.add(tube([(cos(t) * (r + .015), sin(t) * (r + .015), .025) for t in a_], .060, 7, caps=False), "paint", CREAM, gloss=.2)
                m.add(tube([(cos(t) * (r + .085), sin(t) * (r + .085), -.01) for t in a_], .040, 6, caps=False), "paint", TEAL)
                for v_ in ((r, 0), (0, r)): m.add(rod((-v_[0], -v_[1], .018), (v_[0], v_[1], .018), .034, .030, up=(0, 0, 1)), "paint", CREAM)
                if abs(d) < 60:                     # a wafer for a shelter over the two at the front
                    m.add(grid(lambda u, v: np.stack([np.cos(pi * (1 - u)) * (r + .15), np.sin(pi * (1 - u)) * (r + .15) * .92 + .03, v * .26 - .03], -1), 12, 1, thick=.030, look=(0, 1, 0)), "wicker", "#d9a45c")

    # --- The way in: a porch of biscuits, and a door with a hatch to look out through ---------------------------------------
    DW, DH, DZ = .50, 1.42, 2.98                    # half the door, how high its sides are, where it stands
    arch = lambda w, h, k=13: np.array([(-w, 0), (w, 0)] + [(cos(t) * w, h + sin(t) * w) for t in np.linspace(0, pi, k)])
    ring = lambda w, h, k=13: [(-w, 0)] + [(-cos(t) * w, h + sin(t) * w) for t in np.linspace(0, pi, k)] + [(w, 0)]
    o_, i_ = ring(DW + .16, DH), ring(DW + .02, DH)
    q = np.array(o_ + i_[::-1]); m.add(prism(q, .13, .02).move(0, .06, DZ), "paint", TEAL)
    # the porch: a short passage from the cup out to the door, baked in one piece
    m.add(prism(np.array(ring(DW + .20, DH) + ring(DW + .06, DH)[::-1]), .80, .02).move(0, .06, 2.56), "plain", "#cf9450")
    w_ = np.array(ring(DW + .10, DH + .0, 13)); m.add(grid(lambda u, v: np.stack([np.interp(u, np.linspace(0, 1, len(w_)), w_[:, 0]), np.interp(u, np.linspace(0, 1, len(w_)), w_[:, 1]) + .06, lerp(DZ - .05, 2.20, v)], -1), 42, 3), "plain", "#b9824a")
    rows = 9                                        # its roof: butter biscuits, laid like tiles
    for i in range(rows):
        t = (i + .5) / rows * pi; c, s_ = -cos(t) * (DW + .235), DH + .06 + sin(t) * (DW + .235)
        for k, z in enumerate((2.62, 2.90)):
            b = prism(rrect(.255, .30, .035, 2), .055, .014).rot(-90, 0, 0); b.v[:, 1] += .010 * np.sin(b.v[:, 0] * 40) * np.sin(b.v[:, 2] * 40); m.add(b.rot(6, 0, 0).rot(0, 0, degrees(pi / 2 - t)).move(c, s_, z + .02), "plain", mixc("#d99a4a", "#e8b468", R()), vary=.10)
    m.add(prism(star(5, .25, .125), .07, .018).move(0, DH + DW + .50, DZ + .06), "lamp", "#ffc83c", gloss=.8, accent=7 / 15); m.spot("star", 0, DH + DW + .50, DZ + .1)
    m.joint("door", "root", (-DW, .06, DZ - .01)); m.joint("slot", "door", (0, .60, DZ + .03))
    with m.at(0, .06, DZ - .01, joint="door"):
        n_ = 6; sl = (DW / 3, .555, .735); w0 = DW - .008; hy = lambda x: DH + sqrt(max(0, w0 ** 2 - x * x))   # the hatch: half its width, from, to
        m.add(prism(np.array([(-w0, .02), (w0, .02)] + [(cos(t) * w0, DH + sin(t) * w0) for t in np.linspace(0, pi, 19)]), .030, 0, holes=[[(-sl[0], sl[1]), (sl[0], sl[1]), (sl[0], sl[2]), (-sl[0], sl[2])]]).move(0, 0, -.016), "paint", "#a8681c")
        for i in range(n_):
            x0, x1 = -w0 + i * 2 * w0 / n_ + .004, -w0 + (i + 1) * 2 * w0 / n_ - .004; up_ = [(x, hy(x)) for x in np.linspace(x1, x0, 5)]; cut = i in (2, 3)
            for P_ in ([[(x0, .02), (x1, .02), (x1, sl[1]), (x0, sl[1])], [(x0, sl[2]), (x1, sl[2]), *up_]] if cut else [[(x0, .02), (x1, .02), *up_]]): m.add(prism(np.array(P_), .034, .008).move(0, 0, .016), "paint", "#e8a33a", vary=.07)
        for y in (.30, 1.30): m.add(block(2 * DW - .06, .10, .03, .008).move(0, y, .042), "paint", "#c97f22")
        for x in (-sl[0] - .02, sl[0] + .02): m.add(block(.045, sl[2] - sl[1] + .10, .05, .008).move(x, (sl[1] + sl[2]) / 2, .035), "metal", GOLD, gloss=.6)
        for y in (sl[1] - .025, sl[2] + .025): m.add(block(2 * sl[0] + .085, .045, .05, .008).move(0, y, .036), "metal", GOLD, gloss=.6)
        # the emblem: a muffin, so that there can be no doubt
        with m.at(0, .985, .055, k=.92):
            m.add(prism([(-.10, 0), (.10, 0), (.135, .13), (-.135, .13)], .020, .004, back=False), "paint", RED, shade=False)
            for x in (-.062, 0, .062): m.add(prism([(x * .85 - .011, .0), (x * .85 + .011, .0), (x * 1.2 + .014, .13), (x * 1.2 - .014, .13)], .024, 0, back=False), "paint", CREAM, shade=False)
            m.add(prism([(cos(t) * (.165 + .014 * cos(6 * t)), .15 + sin(t) * .135 * (1 if sin(t) > 0 else .35)) for t in np.linspace(0, TAU, 30, endpoint=False)], .030, .007, back=False), "plain", PINK, gloss=.4, shade=False); m.add(ball((.042, .042, .024), 10, 6).move(0, .30, .012), "plain", "#d8142c", gloss=.9, shade=False)
        m.add(ball((.040, .040, .040), 10, 7).move(DW - .11, .82, .085), "metal", GOLD, gloss=.9); m.add(lathe([(0, 0), (.050, 0), (.045, .02), (.018, .03), (.018, .06)], 12).rot(90, 0, 0).move(DW - .11, .82, .03), "metal", GOLD, gloss=.8)
        for y in (.30, 1.30): m.add(block(.26, .045, .016, .005).move(-DW + .13, y, .064), "metal", IRON)
    with m.at(0, .06, DZ - .01, joint="slot"): m.add(block(.33, .172, .024, .006).move(0, .645, .020), "metal", "#d8a53c", gloss=.7); m.add(ball(.022, 8, 5).move(0, .60, .042), "metal", GOLD, gloss=.9)
    m.spot("slot", 0, .705, DZ - .30); m.spot("knock", 0, .06, DZ + .85, pi)
    # what one sees when it is open: a warm room with a round table under a lamp. All of it is lamp number 8, lit as the door opens
    q8 = dict(accent=8 / 15, shade=False)
    g = grid(lambda u, v: np.stack([(u - .5) * 1.5, v * 2.1 + .04, 0 * u + 2.02], -1), 12, 16)
    haze = lambda v, nn: lerp(colour("#ffcf7a"), colour("#a8482a"), np.clip(np.hypot(v[:, :1] / 1.05, (v[:, 1:2] - 1.45) / 1.35) * 1.2, 0, 1)); m.add(g, "lamp", haze, **q8)
    for i in range(7): m.add(prism([(-.105, 0), (.105, 0), (.105, .34), (0, .42), (-.105, .34)], .01, 0, back=False).move((i - 3) * .21, .06, 2.035), "lamp", "#c8402e" if i % 2 else "#f3c98c", **q8)          # the paper cup, seen from the inside
    for x, y, c in ((-.36, 1.30, "#e48bb0"), (.02, 1.36, "#8fc9c0"), (.40, 1.30, "#c79be0")): m.add(tube([(x + cos(t) * .15, y + sin(t) * .15, 2.045) for t in np.linspace(0, TAU, 15)], .030, 6, caps=False), "lamp", c, **q8); m.add(disc(.135, 14).rot(90, 0, 0).move(x, y, 2.032), "lamp", "#8a3d22", **q8)
    m.add(lathe([(0, .0), (.17, .0), (.12, .03), (.05, .10), (.05, .38), (.16, .43), (.46, .45), (.47, .48), (0, .49)], 20).move(.10, .065, 2.38), "lamp", "#7c3b52", **q8); m.add(ball((.30, .07, .16), 14, 5).move(.10, .56, 2.38), "lamp", "#8fae5a", **q8)
    m.add(rod((.10, 2.1, 2.36), (.10, 1.66, 2.36), .012, .012), "lamp", "#5a2a20", **q8); m.add(ball((.17, .10, .12), 14, 7).move(.10, 1.62, 2.36), "lamp", "#fff3c8", **q8)
    m.add(grid(lambda u, v: np.stack([(u - .5) * 1.3, 0 * u + .065, lerp(2.10, DZ + .10, v)], -1), 1, 1).face(0, 1, 0), "planks", "#b9824a")
    # a ramp of planks, so that everybody can get in, also on wheels
    L = 1.55
    for i in range(9): z0 = DZ + .06 + i * L / 9; y0 = .075 - i * .018; m.add(block(1.34, .05, L / 9 - .012, .010).rot(6, 0, 0).move(0, y0 - .02, z0 + L / 18), "wood", mixc("#a8743f", "#c49a62", R()), vary=.08)
    for s_ in (-1, 1): m.add(tube([(s_ * .72, .10, DZ + .10), (s_ * .73, .06, DZ + .9), (s_ * .74, .0, DZ + L + .02)], .045, 7), "paint", TEAL)
    m.spot("mat", 0, .05, DZ + 1.35, 0)

    # --- What the catchers have left outside ----------------------------------------------------------------------------------
    with m.at(1.25, 0, 3.02): barrel(m, .27, .62, water=False)                                        # nets of all sizes
    m.circle(1.25, 3.02, .27, 0, .62)
    for k, (dx, dz, l, c, r) in enumerate(((-.08, .05, 1.35, "#fbf6ea", .20), (.10, .02, 1.55, "#bfe6ff", .24), (.0, -.09, 1.15, "#ffd98a", .17))):
        a_, b_ = np.array([1.25 + dx * .4, .45, 3.02 + dz * .4]), np.array([1.25 + dx * 3.1, l, 3.02 + dz * 2.6]); d = unit(b_ - a_); m.add(tube([a_, b_], .016, 6), "wood", "#b98d58")
        out = unit(np.cross(d, [cos(k * 1.3 - .6), 0, -sin(k * 1.3 - .6)])); side = np.cross(out, d); F = np.stack([d, side, out], 1)          # the hoop lies in line with its handle, and the bag hangs from it
        with m.at(*(b_ + d * r)):
            m.add(tube([tuple(F @ np.array([cos(t) * r, sin(t) * r, 0])) for t in np.linspace(0, TAU, 19)], .013, 5, caps=False), "metal", "#8f959c")
            bag = lambda u, v: (np.stack([np.cos(u * TAU) * r * (1 - v ** 1.7), np.sin(u * TAU) * r * (1 - v ** 1.7), -.44 * v], -1) @ F.T) + np.stack([0 * u, -.30 * v ** 2, 0 * u], -1)
            for q_ in range(10): m.add(tube([bag(np.array(q_ / 10 + .02 * v), np.array(v)) for v in np.linspace(0, .97, 7)], .0065, 3, caps=False), "plain", c, shade=False)
            for v in (.2, .4, .6, .8): m.add(tube([bag(np.array(u), np.array(v)) for u in np.linspace(0, 1, 13)], .006, 3, caps=False), "plain", c, shade=False)
    # wellingtons in a row: two and two, and one that is alone
    for i, (x, c) in enumerate(((-1.02, "#e8473d"), (-1.17, "#e8473d"), (-1.37, "#3f86c8"), (-1.52, "#3f86c8"), (-1.74, "#f0b429"))):
        with m.at(x, .03, 3.02 - abs(x + 1.02) * .28, ry=R(-12, 12) + 14, k=.92): m.add(tube([(0, .02, 0), (0, .12, 0), (0, .27, 0)], [.062, .058, .066], 9), "plain", c, gloss=.75); m.add(ball((.056, .050, .098), 10, 6).move(0, .045, .055), "plain", c, gloss=.75); m.add(lathe([(.060, .262), (.074, .266), (.074, .285), (.060, .288)], 10), "plain", mixc(c, "#ffffff", .55), gloss=.5); m.add(block(.115, .022, .235, .006).move(0, .0, .045), "plain", "#3a3230")
    # the sign on its post: a muffin and a star, the same on both sides
    with m.at(-2.05, 0, 4.55, ry=14):
        m.add(tube([(0, -.3, 0), (.02, .8, .01), (-.02, 1.9, 0), (.01, 2.35, 0)], [.075, .065, .058, .05], 8, smooth=8), "wood", OAK); m.add(ball((.06, .05, .06), 8, 5).move(.01, 2.38, 0), "metal", GOLD, gloss=.8); m.circle(0, 0, .09, 0, 2.3)
        m.add(tube([(0, 2.10, 0), (.35, 2.16, 0), (.72, 2.14, 0), (.80, 2.07, 0)], .018, 6, smooth=9), "metal", IRON); m.joint("sign", "root", (.42, 2.06, 0))
        for x in (.26, .58): m.add(tube([(x, 2.14, 0), (x, 2.04, 0)], .007, 4), "metal", IRON)
        with m.at(.42, 2.06, 0, joint="sign"):
            for x in (-.16, .16): m.add(tube([(x, 0, 0), (x, -.10, 0)], .006, 4), "metal", IRON)
            m.add(prism(rrect(.72, .74, .26, 5) + [0, -.46], .05, .010), "paint", TEAL)
            for sg in (1, -1):
                with m.at(0, -.46, 0, ry=0 if sg > 0 else 180):
                    m.add(prism(rrect(.60, .62, .21, 5), .012, .003, back=False).move(0, 0, .030), "paint", CREAM, shade=False)
                    with m.at(0, -.20, .044, k=1.22):
                        m.add(prism([(-.10, 0), (.10, 0), (.135, .13), (-.135, .13)], .012, 0, back=False), "paint", RED, shade=False); [m.add(prism([(x * .85 - .011, .0), (x * .85 + .011, .0), (x * 1.2 + .014, .13), (x * 1.2 - .014, .13)], .016, 0, back=False), "paint", CREAM, shade=False) for x in (-.062, 0, .062)]
                        m.add(prism([(cos(t) * (.165 + .014 * cos(6 * t)), .15 + sin(t) * .135 * (1 if sin(t) > 0 else .35)) for t in np.linspace(0, TAU, 30, endpoint=False)], .022, .004, back=False), "plain", PINK, gloss=.4, shade=False); m.add(ball((.036, .036, .018), 10, 6).move(0, .295, .010), "plain", "#d8142c", gloss=.9, shade=False)
    # grass and flowers that have grown up against it
    for i in range(16):
        q = (i + R(-.3, .3)) / 16 * TAU; r = 2.98 + R(0, .2)
        if abs(sin(q) * r) < 1.95 and cos(q) > 0: continue
        turf(m, sin(q) * r, cos(q) * r, .17, 8, .26)
    for d, h, c in ((62, 1.5, ("#d8577c", "#e88aa6")), (68, 1.15, ("#efd9a0", "#f4e8c8")), (-66, 1.45, ("#b690ff", "#d8c4ff")), (150, 1.5, ("#d8577c", "#e88aa6")), (-150, 1.3, ("#efd9a0",))):
        with m.at(sin(radians(d)) * 3.02, 0, cos(radians(d)) * 3.02): hollyhock(m, h, c, 8)

    # --- What stops one ---------------------------------------------------------------------------------------------------------
    k = 14
    for i in range(k):
        q = (i + .5) / k * TAU; w = 2.60 * tan(pi / k) + .10
        if abs(sin(q) * 2.4) < .62 and cos(q) > 0: continue
        m.solid(sin(q) * 2.40, cos(q) * 2.40, w, .34, 0, 2.7, yaw=q)
    for s_ in (-1, 1): m.solid(s_ * (DW + .14), 2.72, .12, .36, 0, 2.0)
    m.solid(0, 2.45, .62, .12, 0, 2.2); m.solid(0, DZ - .02, DW, .06, 0, 1.9, id="door")
    m.circle(0, 0, 3.3, 2.7, 3.9); m.circle(0, 0, 2.3, 3.8, 4.7); m.circle(0, 0, 1.3, 4.6, 5.5); m.circle(0, 5e-3, .5, 5.5, 6.5)
    m.spot("door", 0, .06, DZ + .75, pi); m.spot("outside", 0, .0, DZ + 2.1, 0)
    m.build(near=.35, far=2.6)

def cookie():
    """A stepping stone. It is a biscuit with bits of chocolate in it, or else it looks very much like one."""
    m = Build("cookie", 3); g = lathe([(0, -.10), (.36, -.10), (.42, -.03), (.415, .035), (.37, .062), (.2, .072), (0, .075)], 22, wob=.018); g.v[:, 1] += .010 * noise(g.v.astype(np.float32) * [1, 0, 1], 7., 2.) * (g.v[:, 1] > 0); m.add(g, "stone", "#d3a066")
    for i in range(9): q, r = i * 2.4 + R(-.2, .2), .36 * sqrt((i + .5) / 9.6); m.add(ball((.050 * R(.8, 1.25), .024, .044), 8, 4, bottom=pi / 2).rot(0, R(0, 180), 0).move(sin(q) * r, .066, cos(q) * r), "plain", "#4a2c1c", gloss=.35)
    m.circle(0, 0, .40, -.2, .07); m.build(near=.12, far=.6)

ALL = dict(hq=hq, cookie=cookie)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
