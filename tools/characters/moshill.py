"""Moshill: an innocent mound of moss. It must pass for Mos when he hides (see mos.py), so it uses his colours."""
from sculpt import *
m = Model("moshill")
m.joint("body", None, (0, .06, 0))
everywhere = lambda f: Shape(f, (-9,) * 3, (9,) * 3)
def near(sh, r=.03):
    """Only evaluate a small shape close to it."""
    f, lo, hi = sh.f, sh.lo - r, sh.hi + r
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=-1).astype(np.float32) + r; i = d <= r
        if i.any(): d[i] = f(p[i])
        return d
    return Shape(g, sh.lo, sh.hi)

# --- Soft folds, one on top of the other, with a ragged hem ---
cushions = lambda p: noise(p, 7.5, 4) * .62 + noise(p, 16, 6) * .38
moss = m.part("moss", "#3f7630", 1560, 92, kind="moss", trans=.22, fur=.044, soft=.04)
moss.add(ball((.02, .235, -.075), (.375, .250, .330)), "body").add(ball((-.015, .400, .030), (.292, .262, .285)), "body", k=.17).add(ball((-.055, .545, .055), (.180, .105, .165)), "body", k=.10)
moss.add(tube([(-.285, .400, .06), (-.170, .440, .230), (.030, .375, .305), (.205, .265, .275), (.335, .150, .150)], [.040, .064, .074, .080, .070]), "body", k=.055)   # one slanting fold, as when he tucks his arms in
moss.add(ball((.250, .330, -.10), (.150, .130, .170)), "body", k=.09)
for a, r, y, e in ((.35, .330, .085, .098), (1.05, .375, .095, .118), (1.75, .365, .080, .104), (2.6, .345, .100, .120), (3.5, .360, .085, .112), (4.35, .350, .095, .108), (5.0, .372, .080, .102), (5.75, .330, .092, .110)):
    moss.add(ball((np.sin(a) * r, y, np.cos(a) * r * .94 - .03), (e * 1.12, y - .004, e * 1.08)), "body", k=.14, fur=.054)
moss.cut(ball((0, -.22, .0), (.9, .235, .9)), .02)
moss.field = lambda p: Part.field(moss, p) - cushions(p) * .016
moss.paint(everywhere(lambda p: .24 - p[..., 1] - .04 * noise(p, 9, 5)), "#33602b", .30)
moss.paint(everywhere(lambda p: .10 - noise(p, 6.5, 3) * .20), "#568a35", .14)
moss.paint(everywhere(lambda p: .11 - noise(p, 7.5, 8) * .20), "#2a5a33", .12)
moss.paint(everywhere(lambda p: p[..., 1] - .055), "#54502e", .06)

# --- What grows on it ---
caps = m.part("caps", "#d93a2c", 560, 84, kind="plain", gloss=.36, trans=.25)
stems = m.part("stems", "#ead9b4", 120, 60, kind="plain", trans=.45)
def mushroom(base, top, R, H, col, dots, stem, seed):
    base, top = np.array(base, float), np.array(top, float); d = (top - base) / np.linalg.norm(top - base)
    ang = rot(rx=np.degrees(np.arctan2(d[2], d[1])), rz=-np.degrees(np.arctan2(d[0], np.hypot(d[1], d[2])))); t = tuple(top)
    cap = ball(t, (R, H, R)).cut(plane((0, 1, 0), t[1] - H * .10), R * .16).cut(ball((t[0], t[1] - H * .62, t[2]), (R * .78, H * .74, R * .78)), R * .10)
    caps.add(near(cap.turned(ang, t)), "body", k=0, color=col); caps.paint(ball((t[0], t[1] - H * .72, t[2]), (R * 1.02, H * .74, R * 1.02)).turned(ang, t), "#f0dfbf", R * .06)
    for i in range(dots):
        a = i * 2.4 + seed; e = .25 + .95 * ((i + .4) / dots); q = ang @ np.array([np.sin(a) * np.sin(e) * R, np.cos(e) * H, np.cos(a) * np.sin(e) * R]) + top; caps.add(near(ball(q, R * (.14 + .05 * np.sin(i * 1.9)))), "body", k=.004, color="#f6ead0")
    stems.add(near(limb(base, tuple(top - d * H * .05), stem, stem * .72)), "body", k=0)
mushroom((-.165, .545, .170), (-.232, .655, .268), .112, .078, "#d2382a", 8, .029, 1)
mushroom((.010, .500, .250), (.022, .560, .352), .060, .045, "#dd4c2c", 4, .019, 4)

fern = m.part("fern", "#4f9a2c", 330, 90, kind="plain", trans=.8)
from scipy.interpolate import CubicSpline
P = np.array([(.030, .600, .00), (.065, .700, .01), (.140, .765, .01), (.235, .760, .00), (.305, .690, .00)]); S = CubicSpline(np.linspace(0, 1, len(P)), P); fern.add(near(tube(P, [.0125, .010, .007, .005])), "body", k=0, color="#6c8f2e")
for i in range(6):
    t = .26 + .72 * i / 5; c, dv = S(t), S(t, 1); dv /= np.linalg.norm(dv); side = np.cross(dv, (0, 1, 0)); side /= np.linalg.norm(side); up = np.cross(side, dv); L = .098 * (np.sin(np.pi * min(1, (1 - i / 5.7) * .80 + .12)) * .95 + .05)
    for s in (1, -1):
        d = side * s * .92 + dv * .42 - up * .22; d /= np.linalg.norm(d); w = np.cross(d, up); w /= np.linalg.norm(w); q = c + d * L * .52; fern.add(near(ball(q, (L * .58, .0085, L * .24 + .004)).turned(np.stack([d, np.cross(w, d), w], 1).astype(np.float32), q)), "body", k=.003, color=("#3f8a2c", "#5fa834", "#8cc63f")[i // 2])

bloom = m.part("blooms", "#f4efe2", 280, 70, kind="plain", trans=.7)
n = np.array((.45, .40, .80)); n /= np.linalg.norm(n); c = np.array((.188, .415, .318)); u = np.cross(n, (0, 1, .2)); u /= np.linalg.norm(u); w = np.cross(n, u); r = .054
for i in range(6):
    a = i / 6 * 2 * np.pi; d = u * np.cos(a) + w * np.sin(a); q = c + d * r * .56 + n * r * .08; bloom.add(near(ball(q, (r * .50, r * .19, r * .36)).turned(np.stack([d, n, np.cross(d, n)], 1).astype(np.float32), q)), "body", k=.002, color="#f3ecdd")
bloom.add(near(ball(c + n * r * .16, r * .33)), "body", k=.002, color="#f2b820")
m.build("public/models/moshill.mdl")
