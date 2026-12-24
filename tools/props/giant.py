"""Parts of somebody very large who is asleep: a cave that breathes and five round stones on the beach."""
from bits import *

GRASS, EARTH, ROCK = ("#5f8a2e", "#93b548"), ("#7a5a48", "#a07d64"), ("#77706a", "#a39a8c")
TILT = 35.
def nose_cave():
    """Front +z is downhill. Built flat, then laid on the slope: x across, y away from the hillside, z down it."""
    m = Build("nose_cave"); B, G, T, Sh = S.ball, S.limb, S.tube, S.Shape; C = -1.95; ca, sa = cos(radians(TILT)), sin(radians(TILT)); up = lambda n: n[:, 1] * ca - n[:, 2] * sa
    def tint(v, n, c):
        f = v.astype(np.float32); k = noise(f, .55, 3); g = smooth(-.30, .12, up(n) + .30 * k + .10 * (v[:, 1] - 1.6) + .55 * smooth(-3.2, -5.0, v[:, 0])); grass = mixc("#6c983a", "#94b954", smooth(-.6, .6, noise(f, .8, 8) + .35 * k)); rock = mixc("#7d766f", "#aaa193", smooth(-.6, .6, noise(f, .9, 5))); skin = mixc("#7a5646", "#a27a64", smooth(-.5, .6, noise(f, .8, 6)))
        under = smooth(.25, -.45, up(n) + .2 * k); a = rock * (1 - under[:, None]) + skin * under[:, None]; a = a * (1 - g[:, None]) + grass * g[:, None]; ax = 1.0 + (v[:, 2] + 1.6) * .20; d = np.hypot(v[:, 0], v[:, 1] - ax) / 1.30; hole = smooth(1.24, 1.06, d) * smooth(3.7, 2.5, v[:, 2]) * (v[:, 2] > -4); deep = smooth(1.9, -1.2, v[:, 2]); inside = mixc("#6a463a", "#120908", deep); return a * (1 - hole[:, None]) + inside * hole[:, None]
    with m.at(rx=TILT):
        p = m.clay("#8a8478", 5200, 112, "earth", tint=tint, ao=1.)
        p.add(G((C, -.2, -6.6), (C, 1.66, .9), 1.0, 1.50), k=.8).add(B((C, 1.75, 1.75), (1.60, 1.50, 1.45)), k=.9)
        for s in (-1, 1): x = C + s * 1.95; p.add(B((x + s * .20, 1.30, .55), (1.95, 1.90, 1.80)), k=.7).add(B((x + s * 1.9, -.1, -1.2), (2.3, 1.1, 2.9)), k=1.2)
        p.add(B((C, -.9, -.8), (6.0, 1.75, 4.9)), k=1.1).add(B((.1, 1.55, -1.1), (1.7, 1.55, 1.6)), k=.8); floor = Sh(lambda q: .16 - q[..., 1], (-9, 0, -9), (9, 9, 9))
        p.ops = [(a, sh.bump(lambda q: noise(q, .5, 4) + .35 * noise(q, 1.4, 9), .13), j, k, c, f) for a, sh, j, k, c, f in p.ops]
        p.cut(T([(0, 2.05, 3.6), (0, 1.45, 1.0), (.0, 1.15, -.4), (-.15, 1.0, -1.5)], [1.62, 1.32, 1.08, .55]).within(floor, .1), k=.14).cut(T([(2 * C, 1.75, 3.4), (2 * C, 1.40, 1.95)], [1.25, 1.10]).within(floor, .1), k=.2)
        # The other mouth has been stopped up for as long as anyone remembers
        X = 2 * C; m.add(rock(2.95, 2.8, 1.7, 5, .07, .22, 3).rot(-14, 0, 14).move(X, 1.32, 1.62), "mossy", "#958c80"); m.add(rock(.85, .7, .7, 3, .10, .45, 5).move(X - .85, .25, 2.0), "mossy", "#9a9184"); m.add(rock(.62, .5, .6, 3, .10, .45, 8).move(X + .72, .2, 2.05), "mossy", "#7f7a74")
        # A rough arch of stones round the open one
        for a, w in ((-100, .80), (-22, .70), (12, .86), (44, .66), (96, .90)): q = radians(a); m.add(rock(w, .62 * R(.9, 1.15), .72, 3, .10, .5).rot(R(-14, 14), R(-14, 14), -a).move(sin(q) * 1.80, 1.50 + cos(q) * 1.74, 1.66 + .20 * cos(q)), "mossy", mixc("#8d877d", pick(("#a59c8c", "#6f7680", "#94866f")), R(.1, .7)), vary=.06)
        # Roots that hang down over the mouth. Or hairs.
        for i in range(7): a = lerp(-1.0, 1.0, i / 6) + R(-.10, .10); q = np.array([sin(a) * 1.20, 1.55 + cos(a) * 1.18, 1.95 + .28 * cos(a) + R(-.10, .10)]); L = R(.30, .75) * (1.1 - .5 * abs(a)); d = np.array([0, -ca, sa]); m.add(tube([q - d * .3 + [0, .1, -.1], q, q + d * L * .5 + [R(-.07, .07), 0, .05], q + d * L + [R(-.14, .14), 0, R(-.04, .06)]], [.048, .040, .026, .006], 5, smooth=7), "bark", mixc("#5a4230", "#8a6a4c", R()), shade=False, trans=.1)
        for P, r in (([(1.1, 3.0, -.2), (1.75, 2.75, 1.1), (2.18, 1.6, 1.85), (1.95, .6, 2.2), (2.3, -.3, 2.9)], .13), ([(.1, 3.1, .3), (-.45, 3.2, 1.5), (-1.25, 2.6, 2.7), (-1.42, 1.4, 3.0), (-1.2, .3, 2.7), (-1.45, -.3, 3.3)], .12), ([(.9, 3.15, .2), (1.32, 2.95, 1.5), (1.78, 1.9, 1.95), (1.62, .8, 2.2), (1.75, -.2, 2.7)], .075), ([(X + .3, 3.1, .3), (X - .5, 2.75, 1.5), (X - 1.2, 1.6, 1.9), (X - 1.2, .5, 2.1), (X - 1.6, -.3, 2.8)], .11)): m.add(tube(hug(p.field, P, r * .30, 18), [r * .7, r, r * .9, r * .75, r * .4], 7), "bark", "#6d523c")
        for x, y, z, w, h, d in ((1.75, .20, 2.35, .95, .8, .85), (2.45, .1, 1.9, .8, .75, .8), (-1.25, .12, 2.9, .8, .6, .7), (.95, .02, 3.0, .6, .35, .5), (-2.6, .1, 3.3, 1.0, .6, .8), (X - 1.75, .15, 2.0, 1.1, .9, .9), (3.5, .2, .6, .9, .9, .8), (X - 2.6, .1, .8, 1.0, .9, 1.)): m.add(rock(w, h, d, 3, .11, .5).rot(R(-8, 8), R(0, 360), R(-8, 8)).move(x, y, z), "mossy", mixc("#8d877d", pick(("#a59c8c", "#6f7680", "#94866f")), R(.1, .7)))
        # Grass and flowers all over it
        q = p.field; pts = np.array([(C + rng.normal(0, 2.1), 0, R(-6.0, 3.2)) for _ in range(900)], np.float32); ys = np.arange(3.8, .1, -.05, np.float32); g = np.repeat(pts[:, None], len(ys), 1); g[..., 1] = ys; f = q(g) < 0; hit = f.any(1); pts[:, 1] = ys[f.argmax(1)]; pts = pts[hit & (pts[:, 1] > .35) & ~((np.hypot(pts[:, 0], pts[:, 1] - 1.5) < 1.75) & (pts[:, 2] > .9))]; e = .03; nn = np.stack([q(pts + np.eye(3, dtype=np.float32)[i] * e) - q(pts - np.eye(3, dtype=np.float32)[i] * e) for i in range(3)], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); ok = up(nn) > .45; pts = pts[ok]
        U = np.array([0, ca, -sa])
        for a in pts[:420]: k = 3; A = rng.uniform(0, TAU, k); D = U + np.c_[np.cos(A), 0 * A, np.sin(A)] * .45; L = leaves(np.tile(a, (k, 1)) - U * .02, D, np.c_[np.cos(A), np.full(k, .3), np.sin(A)], rng.uniform(.16, .34, k), "blade", droop=.25); L.c = mixc("#4c7428", "#7d9f42", rng.random(1)[0] * np.ones(len(L.v))); L.n = L.n * .2 + U; L.n /= np.linalg.norm(L.n, axis=1, keepdims=True); m.add(L, "leaf", trans=.10, flex=.03, shade=False, ao=.4, group="near")
        fl = pts[420:470]; m.add(flowers(fl + U * .13, np.tile(U, (len(fl), 1)) + rng.normal(0, .25, (len(fl), 3)), rng.uniform(.035, .06, len(fl)), ("#efe6f4", "#f2d25a", "#e79ab0")), "leaf", trans=.4, flex=.03, shade=False, group="near")
        for x, z, k in ((2.15, 2.75, 1.), (2.38, 2.6, .7), (1.98, 3.05, .55), (X - 1.0, 2.9, .9), (X - .75, 3.05, .6)):
            with m.at(x, .1, z, rx=-TILT, k=k * 1.5): m.add(lathe([(.05, -.15), (.035, .05), (.032, .14)], 8), "shroom", "#e9ddc8"); m.add(lathe([(.03, .13), (.12, .12), (.13, .145), (.10, .20), (.05, .235), (0, .245)], 12), "shroom", "#c65a3a")
        m.spot("mouth", 0, 1.5, 2.1, 0).spot("inside", 0, .25, 1.2, 0).spot("tip", C, 1.75, 3.1, 0)
    W = lambda x, y, z: (x, y * ca - z * sa, y * sa + z * ca)
    for x, y, z, r, h in ((1.55, .8, .9, .95, 3.2), (C, 1, 1.6, 1.25, 3.6), (2 * C, 1, 1.1, 1.45, 3.4), (0, 1, -.6, 1.2, 3.4), (C, .5, -2, 1.9, 4), (2.3, 0, 2.2, .7, 1.2)): a = W(x, y, z); m.circle(a[0], a[2], r, a[1] - 2.5, a[1] + h * .5)
    a = W(0, 0, 3.6); m.spot("stand", *a, pi); m.build(ground=None, near=.4, far=3.2)

def toe_part(m, k, joint, x=0., z=0., yaw=0., big=False):
    """One toe, k metres tall, nail towards +z."""
    with m.at(x, 0, z, ry=yaw, k=k):
        w = 1.12 if big else .98
        def tint(v, n, c):
            f = (v * k).astype(np.float32); q = noise(f, .9, 3 + x); a = mixc("#9a8a7e", "#c9b5a2", smooth(-.6, .6, q)); moss = smooth(.45, .85, n[:, 1] + .40 * noise(f, 1.3, 7 + x) - .5 * smooth(-.05, .25, v[:, 2])); a = a * (1 - moss[:, None]) + mixc("#5f8a30", "#9ab94c", smooth(-.5, .5, noise(f, 2.3, 9))) * moss[:, None]; wet = smooth(.26, .05, v[:, 1] + .05 * q); return a * (1 - .35 * wet)[:, None]
        p = m.clay("#a89888", 1000, 64, "earth", tint=tint); p.home = joint
        p.add(S.ball((0, .55, .0), (.47 * w, .45, .46)), k=.1).add(S.limb((0, -.25, -.06), (0, .42, -.02), .41 * w, .43 * w), k=.16).add(S.ball((0, .28, .14), (.38 * w, .36, .36)), k=.2)
        p.ops = [(a, sh.bump(lambda q: noise(q, 1.6, 4 + x) * .8, .022), j, kk, c, f) for a, sh, j, kk, c, f in p.ops]
        nail = m.clay("#d2c4ae", 380, 56, "stone", gloss=.25, tint=lambda v, n, c: mixc("#c2b299", "#e2d7c3", smooth(-.5, .5, noise((v * k).astype(np.float32), 1.2, 5)) * .7 + .3 * smooth(.5, .9, v[:, 1]))); nail.home = joint; lo, hi = np.array([-.5, .3, .0], np.float32), np.array([.5, 1.1, .7], np.float32)
        nail.add(S.Shape(lambda q: p.field(q) - .030, lo, hi).within(S.box((0, .72, .34), (.30 * w, .27, .34), .14), .02), k=.005)
        for i in range(5): a = R(0, TAU); m.add(rock(.16, .12, .16, 2, .1, .5).move(sin(a) * .52 * w, .01, cos(a) * .50), "mossy", "#9a9184")
        for i in range(7): a, y = R(.9, 5.4), R(.05, .24); m.add(lathe([(.030, -.01), (.018, .016), (.006, .022)], 6).rot(90, 0, 0).move(0, 0, .440 * w).rot(0, degrees(a), 0).move(0, y, 0), "stone", "#d8d0c4", joint=joint, shade=False)
        for i in range(4): a = R(0, TAU); turf(m, sin(a) * .55 * w, cos(a) * .52, .08, 5, .16, ("#8a9a4a", "#c4c070"))
SIZES = ((2.6, 0., 0., -4), (1.95, 2.62, -.18, 0), (1.78, 4.75, -.30, 3), (1.55, 6.62, -.05, 6), (1.3, 8.25, .42, 12))
def toes():
    """The whole foot's worth. The soles look towards +z (the sea), the nails towards -z (inland)."""
    m = Build("toes")
    with m.at(ry=180):
        for i, (k, x, z, yaw) in enumerate(SIZES): x -= 4.0; m.joint(f"tip{i}", "root", (x, 0, z)); toe_part(m, k, f"tip{i}", x, z, yaw, i == 0); m.circle(x, z, k * .50, -1, k * .97, surface="stone"); m.spot(f"toe{i}", x, k, z).spot(f"tickle{i}", x, 0, z + k * .75, pi)
    m.build(near=.3, far=2)
def toe():
    m = Build("toe"); m.joint("tip", "root", (0, 0, 0)); toe_part(m, 1., "tip", big=True); m.circle(0, 0, .5, -.3, .97); m.spot("top", 0, 1, 0).spot("tickle", 0, 0, .8, pi); m.build()

ALL = dict(nose_cave=nose_cave, toes=toes, toe=toe)
if __name__ == "__main__": [ALL[k]() for k in (sys.argv[1:] or ALL)]
