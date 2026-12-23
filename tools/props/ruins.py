"""The dark forest: a gate of very old stones, a ruin, stones with a moon in them and lanterns that are a little afraid."""
from bits import *
STONE, IRON, VIOLET = "#8a8692", "#33323c", "#8a78b8"
TONES = ("#9d96a0", "#6f6c7c", "#8f867e")
def moss_tint(lo="#6f6c78", hi="#a8a2a6", amount=.0):
    def fn(v, n, c=None): f = np.asarray(v, np.float32); a = mixc(lo, hi, smooth(-.6, .6, noise(f, .9, 5) + .4 * noise(f, 2.7, 2))); g = smooth(.42, .80, n[:, 1] + .40 * noise(f, 1.3, 3) + amount + .25 * smooth(.6, 0, v[:, 1])); return a * (1 - g[:, None]) + mixc("#4f7038", "#86a04c", smooth(-.5, .5, noise(f, 2.3, 9))) * g[:, None]
    return fn
def carve(m, paths, lamp, r=.030, color="#9a94a8", z=0., **o):
    """Raised lines in the stone that can begin to shine: lists of (x, y[, z]) points."""
    for P in paths: P = np.array([(*q, z) if len(q) == 2 else q for q in P], float); m.add(tube(P, [r * .7, r, r, r * .7], 5, smooth=max(6, 3 * len(P))), "lamp", color, accent=lamp / 15, **o)
def spiral(x, y, r, turns=2.2, a0=0., s=1): return [(x + s * cos(a0 + a) * r * (1 - a / (TAU * turns) * .88), y + sin(a0 + a) * r * (1 - a / (TAU * turns) * .88)) for a in np.linspace(0, TAU * turns, int(11 * turns))]

def gate():
    """Two leaning stones, a lintel with five lamps, and two slabs with one sleeping face between them.
    Front +z; 2.9 m wide and 3.5 m high inside. Lamps 0-4: the lintel; 5: the carving."""
    m = Build("gate", 8); fn = moss_tint(); m.joint("doorL", "root", (-.74, 0, -.62)).joint("doorR", "root", (.74, 0, -.62))
    p = m.clay(STONE, 6200, 120, "stone", tint=lambda v, n, c: fn(v, n))
    for s in (-1, 1): p.add(S.box((s * 2.18, 1.70, 0), (.66, 2.35, .50), .22).turned(S.rot(R(-1, 1), s * R(2, 6), s * 3.0), (s * 2.18, 0, 0)), k=.05); p.add(S.box((s * 2.95, .55, .30), (.42, .85, .42), .2).turned(S.rot(6, 20 * s, -s * 9), (s * 2.95, 0, .3)), k=.03); p.add(S.box((s * 3.35, .15, -.25), (.42, .50, .40), .18).turned(S.rot(0, 40, s * 14), (s * 3.35, 0, 0)), k=.03)
    p.add(S.box((0, 4.18, 0), (3.02, .52, .60), .24).turned(S.rot(0, 1.5, 1.6), (0, 4.18, 0)), k=.02); p.add(S.box((.25, 4.78, -.08), (1.55, .20, .42), .16).turned(S.rot(0, -5, -1.5), (0, 4.8, 0)), k=.04)
    p.ops = [(a, sh.bump(lambda q: noise(q, .8, 4) + .45 * noise(q, 2.1, 9) + .2 * noise(q, 4.6, 2), .075), j, k, c, f) for a, sh, j, k, c, f in p.ops]
    LX = [(i - 2) * .92 for i in range(5)]; LY = [4.24 + .06 * cos(i * 1.7) - abs(i - 2) * .035 for i in range(5)]
    for x, y in zip(LX, LY): p.cut(S.ball((x, y, .66), (.29, .29, .16)), k=.03)
    for i, (x, y) in enumerate(zip(LX, LY)):
        m.add(ball((.215, .215, .13), 18, 10).move(x, y, .60), "lamp", "#6d6a80", accent=i / 15, gloss=.75, shade=False); m.add(tube([(x + sin(a) * .265, y + cos(a) * .265, .60) for a in np.linspace(0, TAU, 21)], .040, 6, caps=False), "stone", "#a9a2ac")
        for k in range(8): a = k / 8 * TAU + .2; m.add(ball((.030, .030, .018), 6, 4).move(x + sin(a) * .375, y + cos(a) * .375, .585), "lamp", "#a9a2ac", accent=5 / 15, shade=False) if i % 2 == 0 and y + cos(a) * .375 < 4.6 else None
        m.spot(f"lamp{i}", x, y, .78)
    # Carving on the uprights
    for s in (-1, 1):
        with m.at(s * 2.10, 0, .545, rz=0, ry=s * 4): carve(m, [spiral(-.02, 2.62, .36, 2.4, .3, s), spiral(.02, 1.72, .27, 2., 2.6, -s), [(0, 2.26), (s * .06, 2.12), (0, 1.99)], [(-.30, 1.15), (-.10, 1.02), (.10, 1.15), (.30, 1.02)], [(-.30, .95), (-.10, .82), (.10, .95), (.30, .82)]], 5)
    # The doors: half a face each, horns, closed eyes and a very small smile
    for s, j in ((-1, "doorL"), (1, "doorR")):
        with m.at(0, 0, -.62, joint=j):
            d = m.clay("#7f7b8c", 1100, 78, "stone", tint=lambda v, n, c: fn(v, n) * [.92, .92, 1.0], joint=j); d.add(S.box((s * .755, 1.78, 0), (.745, 1.92, .15), .07), k=.02); d.ops = [(a, sh.bump(lambda q: noise(q, 1.1, 14 + s) + .4 * noise(q, 3.1, 6), .030), jj, k, c, f) for a, sh, jj, k, c, f in d.ops]
            q = d.add(S.limb((s * .30, 1.55, .13), (s * .02, 1.38, .15), .10, .10), k=.10) ; F = .185
            carve(m, [[(s * .30, 2.05), (s * .52, 1.92), (s * .76, 1.95), (s * .92, 2.12)], [(s * .24, 2.42), (s * .55, 2.52), (s * .90, 2.40)], [(s * .52, 1.90), (s * .50, 1.78)], [(s * .72, 1.92), (s * .75, 1.80)], [(s * .03, 1.28), (s * .16, 1.16), (s * .34, 1.18), (s * .46, 1.32)], [(s * .46, 2.72), (s * .60, 3.05), (s * .92, 3.28), (s * 1.12, 3.12), (s * 1.02, 2.98)], [(s * .62, 1.42), (s * 1.10, 1.52)], [(s * .62, 1.26), (s * 1.12, 1.22)]], 5, .032, z=F)
            carve(m, [[(s * .08, 2.75), (s * .02, 2.75)], [(s * .02, 3.02), (s * .16, 2.86), (s * .02, 2.70)]], 5, .026, z=F)
            for x, y in ((.45, .72), (.85, .55), (1.15, .82), (.25, .45)): m.add(prism(star(5, .085, .035, .3), .03, 0, back=False).move(s * x, y, .175), "lamp", "#9a94a8", accent=5 / 15, shade=False)
    # Stones at the foot, ivy from above, ferns and pale mushrooms
    for x, z, w, h, d in ((-3.5, .75, .8, .5, .7), (3.4, .85, .7, .45, .6), (-2.0, .95, .55, .3, .5), (2.3, 1.0, .5, .3, .45), (-4.1, -.2, .7, .4, .6), (4.0, .1, .9, .55, .7), (1.62, .78, .32, .2, .3)): m.add(rock(w, h, d, 3, .11, .5).rot(R(-8, 8), R(0, 360), R(-8, 8)).move(x, h * .28, z), "mossy", pick(TONES), vary=.08)
    P = []; field = p.field
    for x0, n, L in ((-2.7, 26, 1.6), (-1.5, 10, .55), (1.3, 9, .5), (2.75, 30, 2.1), (2.2, 14, 1.0)):
        for i in range(n): P.append((x0 + rng.normal(0, .20), 4.72 - R(0, 1) ** 1.3 * L, .75))
    P = np.array(P, np.float32)
    for _ in range(24): P[:, 2] -= np.clip(field(P), -.05, .10)
    ok = np.abs(field(P)) < .06; P = P[ok]; ivy(m, P, np.tile([0, .1, 1.], (len(P), 1)), (.10, .18), ("#2f4f38", "#5f8a4c"))
    for i in range(16): x = R(-2.7, 2.9); q = np.array([[x, 6., R(-.35, .35)]], np.float32); [q.__setitem__((0, 1), q[0, 1] - max(.0, min(.2, float(field(q)[0])))) for _ in range(40)]; turf(m, float(q[0, 0]), float(q[0, 2]), .10, 5, .22) if False else m.add(leaves(np.tile(q, (6, 1)), [(R(-.5, .5), 1, R(-.5, .5)) for _ in range(6)], [(R(-1, 1), .3, R(-1, 1)) for _ in range(6)], rng.uniform(.16, .34, 6), "blade", droop=.3), "leaf", "#6f8f4c", trans=.2, flex=.03, shade=False, group="near")
    for x, z, h in ((-1.55, .8, .22), (-1.72, .92, .15), (2.75, 1.05, .20), (-3.0, 1.15, .26)):
        m.add(lathe([(.022, -.02), (.016, h * .8)], 6).move(x, 0, z), "shroom", "#d8d4e0"); m.add(lathe([(.02, h * .74), (h * .40, h * .70), (h * .34, h * .92), (0, h * 1.05)], 10).move(x, 0, z), "lamp", "#b8a8e0", accent=6 / 15, trans=.3)
    for s in (-1, 1): m.solid(s * 2.18, 0, .72, .55, 0, 4.6, noTop=True); m.circle(s * 3.1, .15, .55, 0, 1.4, noTop=True); m.solid(s * .755, -.62, .75, .17, 0, 3.6, noTop=True, id="doorL" if s < 0 else "doorR")
    m.spot("front", 0, 0, 3.2, pi).spot("through", 0, 0, -2.6, pi); m.build(near=.4, far=2.8)

def ruin():
    """A ring of columns, r 13.5, open towards +z, and a round floor with a star chart. Lamp 6: the chart, 5: runes."""
    m = Build("ruin", 21); fn = moss_tint("#77727e", "#b4adb0"); RAD = 13.4
    def drum(r, h, y, x, z, tilt=0): m.add(lathe([(r * .96, 0), (r, .05), (r, h - .05), (r * .96, h)], 12, crease=25, wob=.012).rot(tilt * R(-1, 1), R(0, 30), tilt * R(-1, 1)).move(x + R(-.03, .03), y, z + R(-.03, .03)), "stone", lambda p, n: fn(p, n) * R(.92, 1.06))
    def column(a, h, cap=True, broken=False):
        x, z = sin(a) * RAD, cos(a) * RAD
        with m.at(x, 0, z, ry=degrees(a)):
            m.add(rock(1.55, .55, 1.55, 3, .04, .86).move(0, .16, 0), "mossy", pick(TONES)); m.add(lathe([(.62, .42), (.66, .50), (.60, .60), (.52, .64)], 14), "stone", STONE); y = .62; r = .50
            while y < h - .05: k = min(R(.75, 1.15), h - y); drum(r, k, y, 0, 0, .8); y += k; r *= .985
            if cap: m.add(lathe([(r, 0), (r + .05, .06), (r + .20, .26), (r + .22, .30)], 14).move(0, y, 0), "stone", STONE); m.add(rock(1.5, .36, 1.5, 3, .03, .90).move(0, y + .46, 0), "stone", pick(TONES))
            if broken: m.add(rock(r * 1.9, .5, r * 1.8, 3, .22, .4).move(.03, y + .02, 0), "stone", pick(TONES))
        m.circle(x, z, .66, 0, h + .3, noTop=h > 1.2); return y + .64
    n = 13; an = [radians(24 + i * (360 - 48) / (n - 1)) for i in range(n)]; hs = [3.1, 1.6, 4.3, 4.3, .9, 2.4, 4.3, 4.3, 4.3, 1.3, 4.3, 4.3, 2.0]; full = [i for i, h in enumerate(hs) if h == 4.3]; tops = [column(a, h, h == 4.3, h != 4.3) for a, h in zip(an, hs)]
    for i in full:
        if i + 1 not in full: continue
        a, b = an[i], an[i + 1]; A, B = np.array([sin(a), 0, cos(a)]) * RAD, np.array([sin(b), 0, cos(b)]) * RAD; mid = (A + B) / 2; w = np.linalg.norm(B - A) / 2 - .0; u = unit(B - A); k = 9; y = tops[i]; c = degrees(atan2(mid[0], mid[2]))
        for q in range(k): t = pi * (q + .5) / k; p = mid + u * cos(t) * w * .98 + [0, y + sin(t) * w * .62 + .1, 0]; m.add(rock(w * pi / k * .92, .78, 1.0 if q != k // 2 else 1.15, 3, .05, .80).rot(0, 0, degrees(atan2(sin(t) * .98, cos(t) * .62)) - 90).rot(0, c, 0) .move(*p), "mossy", pick(TONES), vary=.06)
    # A fallen column and blocks in the grass
    for x, z, ry, L in ((-9.3, 5.2, 34, 4), (7.8, -8.6, -52, 3)):
        with m.at(x, .38, z, ry=ry): [m.add(lathe([(.46, 0), (.50, .05), (.50, .92), (.46, .97)], 12, crease=25).rot(0, 0, -90).rot(0, R(-5, 5), R(-2, 2)).move(i * 1.04 - L / 2, R(-.05, .03), R(-.1, .1)), "stone", lambda p, n: fn(p, n)) for i in range(L)]; m.solid(0, 0, L / 2, .45, -.4, .48, surface="stone")
    for _ in range(17): a = R(.5, TAU - .5); r = R(9.5, 15.5); w = R(.4, 1.0); m.add(rock(w, w * .6, w * .8, 3, .10, .7).rot(R(-14, 14), R(0, 360), R(-14, 14)).move(sin(a) * r, w * .16, cos(a) * r), "mossy", pick(TONES), vary=.08)
    # The floor: two rings of slabs, a disc, and the sky drawn on it
    for r0, r1, y, n in ((4.55, 5.55, .20, 22), (.0, 4.5, .40, 0)):
        if n:
            for i in range(n): a = i / n * TAU; m.add(rock((r0 + r1) / 2 * TAU / n * .97, .55, r1 - r0, 3, .03, .88).rot(R(-1.5, 1.5), degrees(a), R(-1.5, 1.5)).move(sin(a) * (r0 + r1) / 2, y - .25, cos(a) * (r0 + r1) / 2), "mossy", pick(TONES), vary=.08)
    m.add(lathe([(4.52, -.1), (4.52, .34), (4.44, .40), (3.35, .40)], 40, crease=25), "stone", lambda p, n: fn(p, n)); m.add(disc(3.36, 40, .40), "stone", lambda p, n: mixc("#6d6980", "#8b86a0", smooth(-.5, .5, noise(p.astype(np.float32), .8, 2))))
    for r, w in ((3.36, .035), (2.35, .025), (4.1, .022)): m.add(tube([(sin(a) * r, .405, cos(a) * r) for a in np.linspace(0, TAU, 49)], w, 4, caps=False), "lamp", "#b8b0c8", accent=6 / 15, shade=False)
    with m.at(0, .408, 0, rx=-90):
        for i in range(8): a = i * TAU / 8; L = 2.3 if i % 2 == 0 else 1.45; P = np.array([(0, L), (.20, .42), (0, .30), (-.20, .42)]); c, s = cos(a), sin(a); m.add(prism(P @ np.array([[c, -s], [s, c]]), .02, 0, back=False), "lamp", "#a8a0c0" if i % 2 else "#c8c0d8", accent=6 / 15, shade=False)
        m.add(prism(ngon(20, .34), .03, 0, back=False), "lamp", "#d8d0e4", accent=6 / 15, shade=False)
        for i in range(15): a, r = i * 2.39996, 2.55 + .62 * ((i * .618) % 1); m.add(prism(star(5, .11, .045, a), .02, 0, back=False).move(sin(a) * r, cos(a) * r, 0), "lamp", "#d8d0e4", accent=6 / 15, shade=False)
        for i in range(12): a = i / 12 * TAU; phase = (i / 12) * 2 - 1; q = np.linspace(0, TAU, 14, endpoint=False); m.add(prism(np.c_[np.sin(q) * .19, np.cos(q) * .19] + [sin(a) * 3.74, cos(a) * 3.74], .02, 0, back=False), "lamp", mixc("#6f6a88", "#e0d8ea", 1 - abs(phase)), accent=6 / 15, shade=False)
    for a in (radians(24), radians(336), radians(180)):   # two guards and one behind
        x, z = sin(a) * 6.9, cos(a) * 6.9
        with m.at(x, 0, z, ry=degrees(a) + 180): m.add(rock(.95, 1.55, .75, 4, .08, .62).move(0, .62, 0), "mossy", "#7d798a"); carve(m, [spiral(0, .88, .20, 2.)], 5, .022, z=.375); m.circle(0, 0, .48, 0, 1.35, noTop=True)
    P = []; N = []
    for i in full:
        a = an[i]; c = np.array([sin(a), 0, cos(a)]) * RAD
        for _ in range(26): t = a + pi + rng.normal(0, .8); y = 4.9 - R(0, 1) ** 1.5 * 3.6; d = np.array([sin(t), 0, cos(t)]); P.append(c + d * (.53 if y < 4.2 else .80) + [0, y, 0]); N.append(d)
    ivy(m, P, N, (.16, .28), ("#33553c", "#63894e"))
    for i in range(30):
        a = R(.4, TAU - .4); r = pick((R(5.9, 6.6), R(12, 15))); turf(m, sin(a) * r, cos(a) * r, .22, 6, .34, ("#4f7040", "#86a058")) if i < 22 else None
    m.circle(0, 0, 5.6, -.3, .20, surface="stone"); m.circle(0, 0, 4.5, 0, .40, surface="stone"); m.spot("middle", 0, .4, 0).spot("front", 0, 0, 8, pi); m.build(near=.4, far=2.8)

def moonstone():
    """Standing stone, 1.6 m, with a sickle moon. Lamp 0 (or lit per copy) lets it shine."""
    m = Build("moonstone", 3); fn = moss_tint("#6a677a", "#9d98a8"); p = m.clay(STONE, 760, 72, "stone", tint=lambda v, n, c: fn(v, n)); p.add(S.box((0, .68, 0), (.40, .92, .21), .20).turned(S.rot(-2, 0, 3), (0, 0, 0)), k=.03); p.ops = [(a, sh.cut(S.box((.62, 1.72, 0), (.4, .4, .6), .1).turned(S.rot(0, 0, 38), (.62, 1.72, 0)), .08).bump(lambda q: noise(q, 1.4, 4) + .4 * noise(q, 3.6, 9), .045), j, k, c, f) for a, sh, j, k, c, f in p.ops]
    m.add(ball((.215, .215, .03), 20, 6).move(-.01, 1.06, .200), "stone", "#6d6980")
    with m.at(-.01, 1.06, .222, rx=-2): a = np.linspace(radians(40), radians(320), 20); b = np.linspace(radians(303), radians(57), 16); m.add(prism((np.r_[np.c_[np.cos(a) * .46, np.sin(a) * .46], np.c_[np.cos(b) * .37 + .16, np.sin(b) * .37]] + [.06, 0]) * .42, .035, .010, back=False), "lamp", "#d8d2e6", accent=0, shade=False, gloss=.4); [m.add(prism(star(5, r, r * .42, r * 9), .02, 0, back=False).move(x, y, 0), "lamp", "#d8d2e6", accent=0, shade=False) for x, y, r in ((.11, .06, .045), (.05, -.06, .03), (.24, .26, .035), (-.22, -.30, .045), (.16, -.38, .035))]
    carve(m, [spiral(-.02, .44, .13, 1.8)], 0, .016, "#b0a9c0", .205)
    for x, z, w in ((-.42, .12, .34), (.40, .20, .28), (.18, .34, .2), (-.2, -.3, .3)): m.add(rock(w, w * .65, w * .85, 2, .1, .5).move(x, w * .15, z), "mossy", pick(TONES), vary=.08)
    for x, z in ((-.30, .30), (.34, -.12), (.0, .40)): turf(m, x, z, .1, 6, .2, ("#4f7040", "#86a058"))
    for x, z, h in ((-.52, .32, .14), (.50, .38, .11)): m.add(lathe([(.014, -.02), (.010, h * .8)], 5).move(x, 0, z), "shroom", "#d8d4e0"); m.add(lathe([(.012, h * .74), (h * .42, h * .68), (h * .34, h * .92), (0, h * 1.05)], 9).move(x, 0, z), "lamp", "#b8a8e0", accent=0, trans=.3)
    m.circle(0, 0, .42, -.2, 1.5, noTop=True); m.spot("moon", 0, 1.06, .3).spot("stand", 0, 0, 1.1, pi); m.build(near=.2, far=1.4)

def lantern_post():
    """A crooked dead tree that has agreed to hold a lantern. It has eyes, and an owl."""
    m = Build("lantern_post", 5); B = "#5a4c5c"; P = [(0, -.2, 0), (.03, .5, .02), (-.10, 1.15, 0), (.04, 1.75, -.02), (-.02, 2.25, 0), (.20, 2.62, .02), (.50, 2.66, .04), (.66, 2.48, .05), (.60, 2.36, .05)]
    m.add(tube(P, [.17, .125, .105, .09, .075, .06, .045, .032, .016], 9, smooth=30), "bark", B)
    for a in (.4, 1.9, 3.3, 4.7): m.add(tube([(sin(a) * .05, .26, cos(a) * .05), (sin(a) * .17, .06, cos(a) * .17), (sin(a) * .36, -.05, cos(a) * .36)], [.075, .055, .015], 6, smooth=6), "bark", B)
    for q in ([(.0, 1.55, 0), (-.26, 1.82, .05), (-.36, 2.10, .02), (-.52, 2.18, .06)], [(-.02, 2.12, 0), (-.20, 2.42, -.06), (-.16, 2.72, -.02)], [(-.30, 1.92, .03), (-.46, 1.92, .10)], [(.02, .92, 0), (.22, 1.08, .05), (.27, 1.24, .02)]): m.add(tube(q, [.045, .03, .008], 6, smooth=8), "bark", B)
    # Eyes that hope you will stay a little
    for s in (-1, 1): m.add(ball((.050, .062, .030), 10, 7).move(-.055 + s * .058, 1.24, .088), "lamp", "#f0e8c0", accent=1 / 15, shade=False); m.add(ball((.018, .026, .012), 7, 5).move(-.055 + s * .050, 1.235, .116), "plain", "#22202a", shade=False); m.add(tube([(-.055 + s * .015, 1.325, .10), (-.055 + s * .06, 1.35, .10), (-.055 + s * .11, 1.315, .075)], .014, 5), "bark", mixc(B, "#8a7a8a", .4))
    m.add(tube([(-.10, 1.08, .105), (-.05, 1.055, .118), (.0, 1.085, .105)], .011, 5), "inner", "#1a1418")
    with m.at(.60, 2.36, .05): m.joint("lamp", "root", (0, 0, 0)); 
    with m.at(.60, 2.36, .05, joint="lamp"): lantern(m, 1.05, lamp=0, frame="#2c2a36")
    with m.at(-.40, 2.14, .03, ry=15): o = m.clay("#8a7a90", 260, 44); o.add(S.ball((0, .11, 0), (.075, .10, .07)), k=.02).add(S.ball((0, .215, .01), (.070, .058, .062)), k=.02).add(S.limb((-.045, .25, .01), (-.06, .29, .01), .018, .006), k=.01).add(S.limb((.045, .25, .01), (.06, .29, .01), .018, .006), k=.01); o.paint(S.ball((0, .10, .06), (.045, .07, .03)), "#c8bccc", .015); [m.add(ball((.024, .024, .010), 9, 5).move(s * .028, .222, .064), "lamp", "#f2d890", accent=1 / 15, shade=False) or m.add(ball((.010, .010, .006), 6, 4).move(s * .028, .222, .073), "plain", "#22202a", shade=False) for s in (-1, 1)]; m.add(lathe([(.010, 0), (0, .03)], 5).rot(110, 0, 0).move(0, .205, .070), "plain", "#d9a53a")
    for x, z, w in ((.22, .20, .26), (-.26, .12, .2)): m.add(rock(w, w * .6, w * .8, 2, .1, .5).move(x, .04, z), "mossy", pick(TONES))
    turf(m, -.12, .24, .1, 6, .2, ("#4f7040", "#86a058")); m.circle(0, 0, .16, 0, 2.4, noTop=True); m.spot("lamp", .60, 2.08, .05); m.build(near=.2, far=1.5)

ALL = dict(gate=gate, ruin=ruin, moonstone=moonstone, lantern_post=lantern_post)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
