"""The 31st of December: something to jump down from, and a tower of marzipan rings."""
from bits import *
from xmas import CREAM, GOLD, RED
OAK = "#9a7048"

def chair():
    """A painted kitchen chair, seat .45 m, with a heart in its back: tint it. One stands on it and jumps into the new year."""
    m = Build("chair"); P = dict(kind="accent", color="#f4efe8", gloss=.35); S0, W, D = .45, .20, .19
    for s in (-1, 1):
        m.add(tube([(s * (W + .015), 0, D + .02), (s * W, S0 * .55, D), (s * (W - .004), S0 - .02, D - .004)], [.017, .022, .021], 8), **P)
        m.add(tube([(s * (W + .015), 0, -D - .05), (s * W, S0 * .6, -D - .004), (s * W, S0 + .10, -D - .004), (s * (W - .006), .86, -D - .075)], [.017, .022, .021, .016], 8, smooth=12), **P)
        m.add(ball((.021, .025, .021), 8, 6).move(s * (W - .006), .872, -D - .077), **P)
        for y, k in ((.14, 1), (.27, .995)): m.add(rod((s * (W + .010) * k, y, D + .012), (s * (W + .010) * k, y, -D - .034), .022, .022), **P)
    m.add(rod((-W - .004, .20, D + .010), (W + .004, .20, D + .010), .024, .024), **P); m.add(rod((-W - .004, .16, -D - .032), (W + .004, .16, -D - .032), .022, .022), **P)
    for a, b in (((-W, S0 - .045, D), (W, S0 - .045, D)), ((-W, S0 - .045, -D), (W, S0 - .045, -D)), ((-W, S0 - .045, D), (-W, S0 - .045, -D)), ((W, S0 - .045, D), (W, S0 - .045, -D))): m.add(beam(a, b, .055, .022, .004), **P)
    m.add(prism(rrect(W * 2 + .075, D * 2 + .085, .055, 5), .032, .010).rot(-90, 0, 0).move(0, S0 - .016, .004), **P)
    # The back leans, its boards are bowed towards whoever sits there
    lean = lambda y: -D - .004 - .075 * smooth(S0 + .10, .86, y)
    bow = lambda q: q + np.c_[0 * q[:, 0], 0 * q[:, 0], np.array([lean(y) for y in q[:, 1]]) - .022 * (1 - (q[:, 0] / W) ** 2)]
    H = heart(.092, 18) + [0, .735]; m.add(prism(rrect(W * 2 - .008, .135, .035, 4) + [0, .735], .018, .004, holes=[H]).bend(bow), **P)
    m.add(prism(rrect(W * 2 - .008, .060, .020, 3) + [0, .595], .016, .004).bend(bow), **P)
    m.solid(0, -.01, W + .03, D + .05, 0, S0); m.spot("top", 0, S0, .02, 0); m.build(near=.08, far=.5)

RINGS, STEP = 12, .040

def kransekage():
    """Twelve rings of marzipan on a small table with a white cloth, joints r0 (the lowest) .. r11: eaten from below, so that the tower stays a tower. Joint flag rides on the top one."""
    m = Build("kransekage"); T = .60; rad = lambda i: lerp(.168, .030, (i / (RINGS - 1)) ** .92); y = lambda i: T + .032 + STEP * (i + .5)
    # Table and cloth
    m.add(lathe([(.035, 0), (.030, .10), (.040, .30), (.030, .50), (.055, T - .03)], 12), "paint", "#4b88b4", gloss=.3)
    for a in range(3): q = a * TAU / 3 + .3; m.add(tube([(sin(q) * .03, .16, cos(q) * .03), (sin(q) * .16, .09, cos(q) * .16), (sin(q) * .25, .012, cos(q) * .25)], [.026, .022, .020], 7, smooth=7), "paint", "#4b88b4", gloss=.3)
    n = 60; a = np.linspace(0, TAU, n + 1); ring = lambda r, h, w: np.c_[np.sin(a) * (r + w * np.sin(a * 10)), np.full(n + 1, h), np.cos(a) * (r + w * np.sin(a * 10))]
    P = [ring(1e-3, T, 0), ring(.20, T, 0), ring(.345, T, 0), ring(.362, T - .010, .002), ring(.374, T - .07, .010), ring(.392, T - .15, .021), ring(.400, T - .175, .024)]
    cloth = grid(lambda u, v: np.array(P)[np.clip(np.round(v * 6).astype(int), 0, 6), np.clip(np.round(u * n).astype(int), 0, n)], n, 6, size=(2.4, .6)); cloth.c = np.where((cloth.v[:, 1] < T - .160)[:, None], colour(RED), colour("#f6f2ea")); m.add(cloth, "cloth", "#f6f2ea", trans=.1)
    m.add(lathe([(0, T + .002), (.10, T + .002), (.205, T + .012), (.222, T + .026), (.216, T + .029), (.17, T + .022), (0, T + .020)], 28, crease=50), "paint", "#eef3f6", gloss=.8); m.add(lathe([(.2135, T + .0275), (.2225, T + .0290), (.2225, T + .0245)], 28), "metal", GOLD, gloss=.9, shade=False)
    for i in range(RINGS): m.joint(f"r{i}", "root", (0, y(i), 0))
    m.joint("flag", "root", (0, y(RINGS - 1) + STEP * .5, 0))
    for i in range(RINGS):
        r, j = rad(i), f"r{i}"; k = max(14, int(34 * (r / .168) ** .7)); b = np.linspace(0, TAU, k + 1); crust = tube(np.c_[np.sin(b) * r, np.full(k + 1, y(i)) + .0014 * np.sin(b * 7 + i), np.cos(b) * r], STEP * .56, 9, caps=False, up=(0, 1, 0))
        up = np.clip((crust.v[:, 1] - y(i)) / (STEP * .5), -1, 1); crust.c = mixc("#c98a3e", "#e9bd72", smooth(-.6, .7, up + .25 * noise(crust.v.astype(np.float32) * 40, 1., i))); m.add(crust, "plain", "#e0a85a", joint=j, gloss=.2)
        # Icing in one long zigzag round every ring
        z = max(7, int(17 * r / .168 + 3)); t = np.linspace(0, TAU, z * 8 + 1); w = np.arcsin(np.sin(t * z) * .97) / 1.33; phi = .62 + .62 * w; R0 = STEP * .60
        m.add(tube(np.c_[np.sin(t) * (r + R0 * np.cos(phi)), y(i) + R0 * np.sin(phi), np.cos(t) * (r + R0 * np.cos(phi))], .0042, 4, caps=False), "plain", "#fffdf8", joint=j, gloss=.5, shade=False)
    # Paper flags all the way up, and a larger one at the top
    def flag(x, y0, z, h, s, yaw, lean, joint):
        with m.at(x, y0, z, ry=yaw, rx=lean, joint=joint):
            m.add(tube([(0, 0, 0), (0, h, 0)], .0016 * s / .05, 4), "wood", "#e8d8b8", shade=False)
            g = grid(lambda u, v: np.stack([u * s * 1.32, h - s * (1 - v), .10 * s * np.sin(u * 4.5)], -1), 6, 1, size=(1, 1)); g.n = g.n * .25 + [0, 1, 0]; g.n /= np.linalg.norm(g.n, axis=1)[:, None]   # thin paper: as light on the back
            m.add(g, "dannebrog", "#ffffff", trans=.6, shade=False)
    for i in range(0, RINGS - 1): 
        for q in range(2 if i < 8 else 1): a0 = i * 2.4 + q * pi; flag(sin(a0) * (rad(i) + .012), y(i) + STEP * .30, cos(a0) * (rad(i) + .012), .075, .034, degrees(a0) - 60, 0, f"r{i}")
    flag(0, 0 + y(RINGS - 1) + STEP * .3, 0, .20, .075, 25, 0, "flag"); m.add(ball(.007, 8, 6).move(0, y(RINGS - 1) + STEP * .3 + .203, 0), "metal", GOLD, gloss=.9, joint="flag", shade=False)
    # Two glasses of elderflower and a cracker for everybody
    for x, z in ((.27, .10), (.22, .20)): m.add(lathe([(0, T + .002), (.028, T + .003), (.005, T + .008), (.005, T + .070), (.026, T + .095), (.030, T + .150)], 14, crease=60).move(x, 0, z), "glass", "#e4f6f8", group="glass", trans=.08, shade=False); m.add(lathe([(0, T + .074), (.022, T + .094), (.026, T + .128), (0, T + .128)], 12).move(x, 0, z), "plain", "#f0e08a", gloss=.8, trans=.5, shade=False)
    for i, (x, z, ry, c) in enumerate(((-.26, .12, 35, "#c8302c"), (-.20, .23, 70, "#2f7fc0"), (.02, .285, 95, "#e8b030"), (-.29, -.04, 10, "#4aa85a"))):
        with m.at(x, T + .022, z, ry=ry):
            m.add(tube([(-.048, 0, 0), (.048, 0, 0)], .018, 10), "plain", c, gloss=.6)
            for s in (-1, 1): m.add(lathe([(.017, 0), (.006, .014), (.020, .044), (.019, .046), (.005, .016)], 10, crease=30).rot(0, 0, -90 * s).move(s * .046, 0, 0), "plain", c, gloss=.6); m.add(tube([(s * .036, 0, 0), (s * .044, 0, 0)], .0195, 10), "metal", GOLD, gloss=.9, shade=False)
    m.circle(0, 0, .30, 0, T); m.spot("cake", 0, T + .1, 0).spot("stand", 0, 0, .72, pi); m.build(near=.05, far=.35)

def rockets():
    """A bucket of sand with six rockets in it. Spot top: where they start."""
    m = Build("rockets"); iron = "#8fa6b4"; B = .30
    m.add(lathe([(0, .004), (.118, 0), (.126, .010), (.160, B - .03), (.170, B - .02), (.170, B), (.152, B), (.146, B - .05), (0, B - .045)], 26, crease=40), "metal", iron, gloss=.6)
    for y in (.07, .20): m.add(lathe([(.120 + .13 * y + .004, y - .012), (.120 + .13 * y + .011, y), (.120 + .13 * y + .006, y + .012)], 26), "metal", "#7c93a2", gloss=.6)
    m.add(lathe([(0, B - .036), (.09, B - .040), (.150, B - .052)], 18), "plain", "#e2cf9c")
    h = np.linspace(0, pi, 15); m.add(tube(np.c_[np.cos(h) * .172, B - .02 - np.sin(h) * .05, np.sin(h) * .172 + .01], .006, 6), "metal", "#6c8290", gloss=.7)
    for s in (-1, 1): m.add(ball((.016, .020, .010), 8, 6).move(s * .172, B - .02, 0), "metal", "#6c8290", gloss=.7)
    for i, (x, z, H, r, c, d) in enumerate(((0, .01, .74, .034, "#e2453c", "#ffd23c"), (-.085, .03, .62, .028, "#3f8fd0", "#f4efe4"), (.085, .035, .60, .028, "#4fae5c", "#ffd23c"), (-.055, -.075, .68, .026, "#f0b430", "#e2453c"), (.06, -.07, .70, .030, "#a06cd0", "#f4efe4"), (.012, .100, .52, .024, "#f4efe4", "#e2453c"))):
        lean = 7 + 3 * (i % 3); a = degrees(atan2(x, z)) if i else 20
        with m.at(x, .16, z, ry=a, rx=lean if i else 2):
            L = H - .16; T = .15 + 2.2 * (r - .024); m.add(tube([(0, 0, 0), (0, L - .02, 0)], .0065, 6), "wood", "#d6b27a")
            with m.at(r * .72, L - T, 0):
                m.add(lathe([(0, 0), (r * .8, 0), (r, .006), (r, T)], 14, crease=40), "paint", c, gloss=.4)
                for q in (.22, .44, .66): m.add(lathe([(r + .0016, T * q), (r + .0016, T * q + T * .11)], 14), "paint", d, gloss=.4, shade=False)
                m.add(lathe([(r * 1.32, T - .004), (r * 1.34, T + .004), (0, T + r * 2.5)], 14, crease=40), "paint", d, gloss=.5)
                m.add(tube([(0, .004, 0), (.004, -.022, .006), (-.004, -.045, .012)], .0032, 5), "cloth", "#6fae5c", shade=False)
    m.circle(0, 0, .19, 0, B); m.spot("top", 0, .80, 0).spot("stand", 0, 0, .75, pi); m.build(near=.05, far=.35)

ALL = dict(chair=chair, kransekage=kransekage, rockets=rockets)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
