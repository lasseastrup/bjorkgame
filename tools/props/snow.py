"""Himmelbjerget: the cairn on top, an arch of ice, things for sliding, a spring and a horn that answers."""
from bits import *
CREAM, OAK, IRON, STONE, GOLD, RED = "#dcd6c8", "#7a5b3e", "#3a3a42", "#8d8a88", "#d0a040", "#b83a30"
SNOWY = "#eef2f8"
def snowcap(m, x, y, z, w, h, d, **o): m.add(ball((w / 2, h, d / 2), 12, 5, bottom=pi / 2 + .15).move(x, y, z), "snow", SNOWY, **o)
def drift(m, x, z, w, d, h=.2): p = ball((w / 2, h, d / 2), 16, 5, bottom=pi / 2).move(x, -.02, z); p.v[:, 1] *= 1 + .25 * np.sin(p.v[:, 0] * 3 + z); m.add(p, "snow", SNOWY)

def cairn():
    """The top of the world, 2.1 m, with a tin box for the summit book and a flag. Joint flag."""
    m = Build("cairn", 11); y = -.15; k = 0
    for r, n, h in ((.98, 9, .46), (.84, 8, .42), (.66, 6, .38), (.50, 5, .34), (.36, 4, .28), (.22, 2, .24)):
        for i in range(n): a = (i + .5 * (k % 2)) / n * TAU; w = TAU * r / n * 1.12; m.add(rock(w, h * R(.95, 1.15), .52 * R(.9, 1.15), 3, .12, .5).rot(R(-8, 8), degrees(a), R(-8, 8)).move(sin(a) * (r - .14), y + h / 2, cos(a) * (r - .14)), "stone", mixc(STONE, pick(("#aaa29a", "#6d7078", "#968a80")), R(.1, .8)), vary=.07)
        m.add(ball((r * .72, h * .5, r * .72), 8, 4).move(0, y + h / 2, 0), "stone", "#5a5654"); y += h * .92; k += 1
    m.add(rock(.42, .30, .36, 3, .1, .45).move(.02, y + .08, 0), "stone", "#a8a098"); snowcap(m, .02, y + .18, 0, .40, .09, .34)
    for a, r, h, w in ((.4, .84, .30, .5), (2.2, .72, .68, .42), (3.9, .60, 1.02, .4), (5.2, .82, .30, .55), (1.2, .52, 1.06, .32), (4.6, .40, 1.36, .28)): snowcap(m, sin(a) * r, h, cos(a) * r, w, .10, w * .8)
    # A foot of boulders for the steep side of the summit, then snow in the hollows
    for r, n, y0, h in ((1.12, 9, -.62, .72), (1.36, 10, -1.22, .80), (1.62, 11, -1.90, .92)):
        for i in range(n): a = (i + R(-.2, .2)) / n * TAU + y0; w = TAU * r / n * 1.16; m.add(rock(w, h * R(.92, 1.15), .72 * R(.9, 1.15), 3, .13, .5).rot(R(-10, 10), degrees(a), R(-10, 10)).move(sin(a) * (r - .22), y0 + h / 2, cos(a) * (r - .22)), "stone", mixc("#8a8580", pick(("#a39c96", "#6d7078", "#968a80")), R(.1, .8)), vary=.07); R() < .45 and snowcap(m, sin(a) * (r - .16), y0 + h * .98, cos(a) * (r - .16), w * .62, .13, w * .50)
    drift(m, .25, .85, 1.3, .8, .20); drift(m, -.75, -.55, 1.3, 1.1, .26); drift(m, .9, -.45, 1.0, 1.0, .20)
    m.joint("flag", "root", (.10, 2.62, -.05)); m.add(tube([(.10, 1.5, -.05), (.10, 2.72, -.05)], .014, 6), "wood", "#c8b090"); g = grid(lambda u, v: np.stack([.115 + u * .42, 2.70 - v * .32, 0 * u - .05], -1), 8, 4, size=(1, 1)); m.add(g, "dannebrog", "#ffffff", joint="flag", trans=.5, flex=lambda v: .07 * (v[:, 0] - .1) / .42, shade=False)
    with m.at(.05, .98, .56, rx=-6): m.add(block(.30, .20, .16, .02), "metal", "#5f8a94", gloss=.3); m.add(block(.32, .04, .18, .014).move(0, .11, 0), "metal", "#4f7a84", gloss=.3); m.add(prism(heart(.09, 14), .008, 0, back=False).move(0, .0, .084), "paint", RED)
    m.circle(0, 0, .95, -.3, .75, surface="stone"); m.circle(0, 0, .60, 0, 1.9); [m.circle(0, 0, r, y0, y1, surface="stone") for r, y0, y1 in ((1.20, -1.1, .08), (1.44, -1.8, -.44), (1.70, -2.6, -1.0))]; m.spot("top", 0, 2.3, 0).spot("book", 0, 1.0, .8); m.build(near=.3, far=1.8)

def snow_gate():
    """An arch of ice, 3 m wide inside and 3.6 m high, standing across z. Lamps 0, 1 hang in it."""
    m = Build("snow_gate", 5); ICE = ("#9fd4ea", "#c4e6f2", "#84bfe0"); W, Y = 1.95, 1.75
    for s in (-1, 1):
        y = -.2
        for h, w in ((.72, 1.12), (.66, 1.0), (.60, .94)): m.add(rock(w, h * 1.04, w * .98, 3, .06, .74).rot(R(-3, 3), R(-8, 8), R(-3, 3)).move(s * W + R(-.03, .03), y + h / 2, R(-.04, .04)), "ice", pick(ICE), gloss=.6); y += h * .97
        drift(m, s * (W + .3), .45, 2.0, 1.5, .40); drift(m, s * (W + .2), -.5, 1.8, 1.3, .34)
        for q in range(4): m.add(lathe([(.10, -.1), (.085, .35 + q * .12), (0, .62 + q * .20)], 6, wob=.1).rot(R(-14, 14), 0, -s * R(6, 22)).move(s * (W + .45 + q * .10), 0, .35 - q * .3), "ice", pick(ICE), gloss=.6)
    n = 9
    for i in range(n):
        a = pi * (i + .5) / n; r = W; q = (cos(a) * r, Y + sin(a) * r * .92); key = i == n // 2; m.add(rock(.80 if not key else .96, .74 if not key else 1.0, .86 if not key else .98, 3, .05, .76).rot(R(-3, 3), 0, degrees(a) - 90).move(q[0], q[1] + (.06 if key else 0), 0), "ice", pick(ICE), gloss=.6)
        if .3 < a < pi - .3: c = ball((.48, .16, .44), 12, 5, bottom=pi / 2 + .2).rot(0, 0, degrees(a) - 90).move(cos(a) * (r + .33), Y + sin(a) * (r * .92 + .33) + (.12 if key else 0), 0); m.add(c, "snow", SNOWY)
    for i in range(17): a = lerp(.12, pi - .12, i / 16) + R(-.05, .05); L = R(.18, .55) * (.6 + .5 * sin(a)); m.add(lathe([(0, -L), (.012, -L * .8), (.030, -L * .35), (.045, 0)], 6).move(cos(a) * (W - .36), Y + sin(a) * (W * .92 - .34) + .02, R(-.28, .28)), "ice", "#cfeaf4", gloss=.8, shade=False)
    for z, ry in ((.50, 0), (-.50, 180)):   # a star of snow on the keystone
        with m.at(0, Y + W * .92 + .08, z, ry=ry):
            for k in range(3): m.add(block(.56, .055, .04, 0).rot(0, 0, k * 60), "snow", "#ffffff", shade=False)
            for k in range(6): q = radians(k * 60); [m.add(block(.14, .04, .036, 0).rot(0, 0, k * 60 + t * 55).move(cos(q) * .19 + cos(q + radians(t * 55)) * .06, sin(q) * .19 + sin(q + radians(t * 55)) * .06, 0), "snow", "#ffffff", shade=False) for t in (-1, 1)]
    for s, k in ((-1, 0), (1, 1)):
        with m.at(s * (W - .62), Y + .62, .0): rope(m, [(0, .30, 0), (0, .0, 0)], .010, 5); lantern(m, .95, lamp=k)
        m.circle(s * W, 0, .55, -.3, 3.4, noTop=True)
    m.spot("middle", 0, 0, 0).spot("top", 0, 3.9, 0); m.build(near=.35, far=2.4)

def sled():
    """A wooden Davos sledge, 1.15 m, runners along z, front +z. Joint rope."""
    m = Build("sled"); m.joint("rope", "root", (0, .30, .52))
    for s in (-1, 1):
        x = s * .19; m.add(tube([(x, .012, -.58), (x, .012, .30), (x, .06, .46), (x, .20, .585), (x, .34, .56)], .019, 6, smooth=14, squash=1.5), "wood", "#c39a66"); m.add(tube([(x, -.006, -.58), (x, -.006, .30), (x, .038, .468), (x, .19, .606)], .011, 4, smooth=12), "metal", "#8c9298", gloss=.6)
        m.add(beam((x, .255, -.52), (x, .255, .50), .035, .034, .007), "wood", "#c39a66"); m.add(tube([(x, .255, .50), (x, .30, .55), (x, .335, .565)], .017, 5), "wood", "#c39a66")
        for z in (-.38, .02, .36): m.add(beam((x * 1.02, .02, z), (x * .96, .25, z), .028, .032, .006, up=(0, 0, 1)), "wood", "#a87e4c")
    for i in range(5): m.add(block(.066, .016, 1.06, .005).move((i - 2) * .082, .285, -.01), "wood" if i != 2 else "paint", "#d2ad78" if i != 2 else RED, vary=.05)
    for z in (-.38, .02, .36): m.add(beam((-.20, .238, z), (.20, .238, z), .024, .030, .006), "wood", "#a87e4c")
    m.add(tube([(-.20, .335, .56), (.20, .335, .56)], .015, 6), "wood", "#a87e4c"); rope(m, [(-.17, .335, .56), (-.12, .10, .82), (.0, .02, .98), (.13, .08, .84), (.17, .335, .56)], .010, 5, 16, color="#c8453a", joint="rope")
    m.add(ball((.17, .035, .22), 12, 5).move(0, .315, -.25), "cloth", "#5a84a8"); m.solid(0, 0, .24, .58, 0, .30); m.spot("seat", 0, .32, -.2); m.build()

def ski_sign():
    """Two arrow boards with pictures, a pair of skis stuck in the snow."""
    m = Build("ski_sign"); m.add(beam((0, -.3, 0), (.02, 2.1, 0), .11, .11, .018, seg=3, wob=.006, up=(1, 0, 0)), "wood", OAK); snowcap(m, .02, 2.09, 0, .19, .08, .19); drift(m, 0, 0, 1.1, .9, .20)
    for y, s, c, k, rz in ((1.72, 1, "#4b88b4", "ski", 4), (1.30, -1, RED, "mountain", -3)):
        with m.at(.01, y, .085, rz=rz):
            w = .46; P = [(-w * .75, -.15), (w * .62, -.15), (w, 0), (w * .62, .15), (-w * .75, .15), (-w * .62, 0)]; P = np.array(P) * [s, 1]; m.add(prism(P, .035, .008), "paint", c); m.add(prism(np.array(inset(P if area2(P) > 0 else P[::-1], .022)), .006, 0, [inset(P if area2(P) > 0 else P[::-1], .036)], back=False).move(0, 0, .020), "paint", CREAM)
            with m.at(-s * .02, 0, .020): m.add(prism(ngon(18, .115), .008, 0, back=False), "paint", CREAM); icon(m, k, .17, .006, .006)
            snowcap(m, s * .02, .148, 0, .62, .045, .07)
    for s, x, z, c in ((-1, .55, -.08, "#d8a23a"), (1, .74, -.02, "#d8a23a")):
        a = np.array([x, -.05, z]); b = a + [s * .05 - .04, 1.62, -.12]; m.add(tube([a, a + (b - a) * .5 + [0, 0, .012], b, b + [0, .10, .06], b + [0, .14, .13]], [.034, .036, .034, .024, .008], 4, smooth=12, squash=.35, up=(0, 0, 1)), "paint", c, gloss=.35); q = a + (b - a) * .48; m.add(block(.075, .13, .06, .012).move(*(q + [0, 0, .035])), "plain", "#33323a")
    for x in (.42, .90): m.add(tube([(x, -.05, .10), (x + .03, 1.18, .02)], .010, 5), "metal", "#a8aeb6"); m.add(lathe([(.012, 0), (.018, .02), (.018, .11), (.010, .13)], 6).move(x + .028, 1.10, .024), "plain", RED); m.add(tube([(x + .002 + sin(a) * .055, .10, .095 + cos(a) * .055) for a in np.linspace(0, TAU, 11)], .006, 3, caps=False), "plain", "#33323a")
    drift(m, .68, .0, .9, .6, .14); m.circle(0, 0, .12, 0, 2.1); m.spot("front", 0, 0, 1.0, pi); m.build()

def spring_basin():
    """Cold water out of a stone face that has fallen asleep with its mouth open. Front +z, basin r 1.05."""
    m = Build("spring_basin", 6)
    # Rock wall with the face
    def tint(v, n, c): f = v.astype(np.float32); a = mixc("#7f7a76", "#b0a89c", smooth(-.6, .6, noise(f, 1.4, 5))); g = smooth(.35, .75, n[:, 1] + .35 * noise(f, 1.6, 3)); wet = smooth(.35, .05, np.abs(v[:, 0]) + .05 * noise(f, 5, 1)) * smooth(1.0, .7, v[:, 1]) * (v[:, 2] > .0); a = a * (1 - g[:, None]) + mixc("#5f8a30", "#9ab94c", smooth(-.5, .5, noise(f, 2.3, 9))) * g[:, None]; return a * (1 - .45 * wet)[:, None]
    p = m.clay("#9a948c", 3600, 100, "mossy", tint=tint); p.add(S.ball((0, .75, -.75), (1.35, 1.25, .75)), k=.3).add(S.ball((-1.15, .35, -.6), (.75, .75, .6)), k=.3).add(S.ball((1.2, .30, -.55), (.80, .70, .65)), k=.3)
    p.ops = [(a, sh.bump(lambda q: noise(q, 1.1, 4) + .4 * noise(q, 2.9, 9), .07), j, k, c, f) for a, sh, j, k, c, f in p.ops]
    p.add(S.ball((0, 1.02, -.03), (.62, .60, .22)), k=.18); p.add(S.limb((0, 1.28, .12), (0, 1.02, .24), .075, .13), k=.07)     # face, nose
    for s in (-1, 1): p.add(S.ball((s * .27, 1.22, .13), (.15, .10, .07)), k=.04).add(S.limb((s * .12, 1.41, .14), (s * .42, 1.37, .07), .055, .04), k=.05).add(S.ball((s * .36, .92, .10), (.17, .14, .12)), k=.08); p.cut(S.tube([(s * .16, 1.185, .215), (s * .27, 1.155, .205), (s * .38, 1.185, .16)], [.018, .022, .018]), k=.02)
    p.add(S.tube([(-.24, .78, .17), (0, .86, .25), (.24, .78, .17)], [.055, .07, .055]), k=.05).add(S.tube([(-.20, .66, .18), (0, .60, .27), (.20, .66, .18)], [.055, .075, .055]), k=.05); p.cut(S.ball((0, .725, .26), (.17, .075, .24)), k=.03)
    m.add(ball((.20, .10, .06), 10, 6).move(0, .725, .10), "inner", "#1a1412", shade=False)
    # Basin, with a foot that goes down to the bed of the stream
    foot = lathe([(1.62, -1.15), (1.50, -.60), (1.36, -.10), (1.26, .16), (1.0, .20)], 22, squash=.92).move(0, 0, .60); foot.v += (noise(foot.v.astype(np.float32), 1.5, 5) * .13)[:, None] * [1, .3, 1]; m.add(foot, "mossy", mixc(STONE, "#6f7680", .4))
    for i in range(13):
        a = lerp(-1.95, 1.95, i / 12); m.add(rock(.62, .50 * R(.9, 1.15), .42, 3, .10, .55).rot(R(-5, 5), degrees(a), R(-6, 6)).move(sin(a) * 1.12, .14, .62 + cos(a) * .98), "mossy", mixc(STONE, pick(("#a59c94", "#6f7680", "#948678")), R(.1, .7)), vary=.06)
    m.add(disc(1.10, 24, .27, .92).move(0, 0, .60), "water", "#5fb0c0"); m.add(disc(1.05, 16, .02, .92).move(0, 0, .60), "stone", "#6a7a7c")
    T_ = np.linspace(0, 1, 9); st = np.c_[0 * T_, .70 - .06 * T_ - .37 * T_ ** 2, .33 + .24 * T_]
    for w, zo, tr in ((.10, 0, .55), (.055, .02, .5)): m.add(grid(lambda u, v, w=w, zo=zo: np.stack([(u - .5) * 2 * w * (1 - .25 * np.sin(v * pi)) + .012 * np.sin(v * 19), .70 - .06 * v - .37 * v * v, .33 + zo + .24 * v + .03 * np.sin(u * pi)], -1), 6, 8), "glass", "#eafaff", group="glass", trans=tr, shade=False)
    m.add(tube([(sin(a) * .13, .285, .58 + cos(a) * .11) for a in np.linspace(0, TAU, 15)], .012, 4, caps=False), "snow", "#ffffff", shade=False); m.add(tube([(sin(a) * .23, .277, .58 + cos(a) * .20) for a in np.linspace(0, TAU, 17)], .007, 3, caps=False), "snow", "#ffffff", shade=False)
    # A wooden cup on a chain, ferns, flowers
    m.add(lathe([(.045, 0), (.062, .10), (.054, .10), (.04, .012), (0, .012)], 12, crease=40).move(.88, .39, 1.12), "wood", "#b98d58"); m.add(tube([(.94, .42, 1.12), (1.0, .46, 1.12), (.945, .48, 1.12)], .009, 5, smooth=6), "wood", "#b98d58")
    for x, z, n, L in ((-1.55, .30, 9, .62), (1.62, .28, 9, .58), (-.85, -.05, 6, .42), (1.0, -.02, 6, .40), (-1.35, 1.0, 6, .4)):
        for i in range(n):
            a = i / n * TAU + R(-.2, .2); d = np.array([sin(a), 0, cos(a)]); q = np.array([x, .12, z]); C_ = curve([q, q + d * L * .45 + [0, L * .75, 0], q + d * L + [0, L * .55, 0]], 8); t = C_[1:]; side_ = np.cross(d, [0, 1, 0]); w = .40 * L * np.sin(np.linspace(.35, pi * .97, 7))
            for s in (-1, 1): m.add(leaves(t, side_ * s + d * .5, np.tile([0, 1., .0], (7, 1)), w, "petal", droop=.1), "leaf", pick(("#5f8f3a", "#76a548", "#4f7f36")), trans=.25, flex=.03, shade=False, group="base" if i % 2 else "near")
    f = np.array([(R(-1.7, 1.7), R(.10, .22), R(1.4, 1.75)) for _ in range(12)]); m.add(flowers(f, np.tile([0, 1, .4], (12, 1)), rng.uniform(.03, .05, 12), ("#efe6f4", "#7a9ad8", "#f2d25a")), "leaf", trans=.4, flex=.02, group="near", shade=False)
    m.solid(0, -.55, 1.75, .62, -1.2, 1.9, noTop=True); m.circle(0, .60, 1.34, -1.2, .16, surface="stone"); [m.circle(sin(a) * 1.12, .62 + cos(a) * .98, .27, -.3, .38) for a in np.linspace(-1.95, 1.95, 9)]; m.spot("water", 0, .30, .75).spot("mouth", 0, .72, .35).spot("stand", 0, 0, 2.15, pi); m.build(near=.3, far=2)

def echo_horn():
    """A lur of wood and birch bark, 3.6 m, on two crossed poles. Mouthpiece at -z (.92 m up), the bell looks out over +z."""
    m = Build("echo_horn"); m.joint("horn", "root", (0, .95, .1)); C_ = curve([(0, .90, -1.55), (0, .93, -.6), (0, .90, .6), (0, .80, 1.45), (0, .86, 1.95), (0, 1.12, 2.25)], 26); r = np.interp(np.linspace(0, 1, 26), [0, .5, .78, .92, 1], [.026, .058, .095, .15, .245]); t = np.linspace(0, 1, 26)
    with m.at(joint="horn"):
        m.add(tube(C_, r, 14, caps=False), "wood", "#b9874f", gloss=.35); q = tube(C_[9:], r[9:] * .90, 14, caps=False); q.n = -q.n; m.add(q, "wood", "#6d4a2c"); T_ = unit(C_[-1] - C_[-2]); F = frame(T_); a = np.linspace(0, TAU, 23); m.add(tube([C_[-1] + F[:, 1] * cos(x) * .242 + F[:, 2] * sin(x) * .242 for x in a], .020, 6, caps=False), "wood", "#d2a869")
        for i in (3, 7, 11, 15, 18, 21): d = unit(C_[min(i + 1, 25)] - C_[i - 1]) * .055; m.add(tube([C_[i] - d, C_[i] - d * .6, C_[i] + d * .6, C_[i] + d], [r[i], r[i] * 1.12 + .004, r[i] * 1.12 + .004, r[i]], 14, caps=False), "bark", "#e2d6c2")
        for i in (9, 13): m.add(tube([C_[i] + frame(C_[i + 1] - C_[i])[:, 1] * cos(x) * (r[i] + .012) + frame(C_[i + 1] - C_[i])[:, 2] * sin(x) * (r[i] + .012) for x in np.linspace(0, TAU * 3, 34)] + np.linspace(-.03, .03, 34)[:, None] * [0, 0, 1], .007, 4), "rope", "#c8453a")
        m.add(lathe([(.020, 0), (.022, .05), (.038, .085), (.036, .095), (.012, .08)], 12, crease=50).rot(-90, 0, 0).move(0, .90, -1.53), "metal", GOLD, gloss=.8); rope(m, [(0, .84, .55), (.05, .52, .60), (.03, .44, .60)], .008, 5, 6, color="#c8453a"); m.add(ball((.035, .05, .035), 8, 6).move(.03, .40, .60), "cloth", "#c8453a")
    for z, h, w in ((-.45, .93, .30), (.98, .82, .34)):
        for s in (-1, 1): m.add(tube([(s * w, -.15, z), (-s * .10, h + .16, z)], [.038, .030], 7), "wood", OAK)
        rope(m, [(sin(a) * .075, h + .005 + cos(a) * .05, z + .02 * sin(a * 3)) for a in np.linspace(0, TAU * 2, 22)], .010, 4)
    for x, z in ((-.35, -.45), (.38, .95)): m.add(rock(.30, .2, .26, 3, .1, .5).move(x, .04, z), "mossy", STONE)
    m.solid(0, .3, .16, 1.5, 0, 1.0, noTop=True); m.spot("mouth", 0, .92, -1.62, 0, "horn").spot("bell", 0, 1.12, 2.3, 0, "horn").spot("stand", 0, 0, -1.95, 0); m.build()

ALL = dict(cairn=cairn, snow_gate=snow_gate, sled=sled, ski_sign=ski_sign, spring_basin=spring_basin, echo_horn=echo_horn)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
