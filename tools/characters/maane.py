"""The moon in the dream: round and sleepy, with a potato of a nose, cheeks to pinch, dents in its forehead and a nightcap that is
much too small for it. It shines by itself (the `pattern` in src/actors/small.js), and it sleeps as long as anybody else does."""
from sculpt import *

m = Model("maane")
BIG = ((-9,) * 3, (9,) * 3)
C = (0, .56, 0)
m.joint("base", None, (0, 0, 0)).joint("body", "base", (0, .20, 0)).joint("chest", "body", (0, .40, 0)).joint("head", "chest", C)
CAP = [(.060, 1.030, -.010), (.120, 1.170, -.030), (.215, 1.265, -.030), (.345, 1.290, .000), (.470, 1.225, .040), (.545, 1.090, .070)]
RAD = [.235, .172, .118, .080, .055, .036]
for i in range(4): m.joint(f"cap{i}", "head" if i == 0 else f"cap{i - 1}", CAP[(0, 2, 3, 4)[i]])
m.pair("browL", "head", (.165, .745, .42))

LIGHT, SHADE, PINK = "#ffdf90", "#eda94c", "#ff927e"
ball0 = ball(C, .5)
head = ball0.join(ball((.235, .455, .330), (.165, .140, .160)), .09).join(ball((-.235, .455, .330), (.165, .140, .160)), .09).join(ball((0, .275, .330), (.120, .085, .110)), .08)
def front(x, y, lift=0.):
    z = np.linspace(.75, .0, 900, dtype=np.float32); p = np.stack([np.full_like(z, x), np.full_like(z, y), z], -1); return float(z[np.argmax(head(p) < 0)]) + lift

skin = m.part("moon", LIGHT, 9000, 170, trans=.5, soft=.03, gloss=.12)
skin.add(head, "head")
# Where others have hollows for their eyes, it has them as well
for s in (1, -1): skin.cut(ball((s * .168, .628, .560), (.112, .098, .115)), .05)
nose = ball((0, .520, .520), (.088, .080, .100)).join(ball((0, .600, .465), (.052, .110, .070)), .05)
skin.add(nose, "head", k=.035)
rng = np.random.default_rng(11)
dents = [(.27, .93, .33, .070), (-.24, .94, .33, .052), (.45, .76, .24, .055), (-.46, .70, .22, .070), (-.10, 1.04, .22, .034), (.36, .24, .28, .050), (-.33, .20, .24, .066), (-.43, .33, .30, .034)]
for k in range(26):
    d = rng.normal(size=3); d /= np.linalg.norm(d)
    if d[2] > .25: continue
    dents.append((*(np.array(C) + d * .5), rng.uniform(.045, .115)))
for x, y, z, r in dents:
    q = np.array((x, y, z)) - C; q = q / np.linalg.norm(q); p = np.array(C) + q * .5
    skin.add(ball(tuple(p - q * r * .92), r * 1.30), "head", k=.05).cut(ball(tuple(p + q * r * .80), r), .026)
for x, y, z, r in dents:
    q = np.array((x, y, z)) - C; q = q / np.linalg.norm(q); p = np.array(C) + q * .490; skin.paint(ball(tuple(p), r * .62), SHADE, .035)
for s in (1, -1): skin.paint(ball((s * .285, .440, .460), (.098, .078, .110)), PINK, .06)
skin.paint(ball((0, .505, .615), (.062, .050, .060)), "#ffb98e", .05)

cap = m.part("cap", "#6f4fd0", 3600, 140, kind="knit", trans=.08, soft=.035)
P = np.array(CAP, np.float32); n = 22
def along(u):
    u = u * (len(P) - 1); i = min(int(u), len(P) - 2); t = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), RAD[i] + (RAD[i + 1] - RAD[i]) * t
U = np.linspace(0, 1, 160); K = np.stack([along(u)[0] for u in U])
far = lambda v: U[np.argmin(((v[:, None] - K[None]) ** 2).sum(-1), 1)]
reach = Slide(("cap0", 0.), ("cap1", 1.9), ("cap2", 3.1), ("cap3", 4.3))
class Along(Slide):
    def __init__(s): pass
    def weights(s, v):
        w = np.zeros((len(v), 3), np.float32); w[:, 1] = far(v) * (len(P) - 1); return reach.weights(w)
out = Along()
for i in range(n - 1):
    (a, ra), (b, rb) = along(i / (n - 1)), along((i + 1) / (n - 1)); cap.add(limb(tuple(a), tuple(b), ra, rb), out, k=.004)
cap.cut(ball(C, .505), .01)
for k in range(30): # dots, sewn on
    u = rng.uniform(.02, .93); q, r = along(u); a = rng.uniform(0, 2 * np.pi); t = along(min(u + .02, 1))[0] - q; t /= np.linalg.norm(t); e = np.cross(t, (0, 0, 1)); e /= np.linalg.norm(e); f = np.cross(t, e)
    cap.paint(ball(tuple(q + (e * np.cos(a) + f * np.sin(a)) * r), .020 + .012 * (1 - u)), "#ffd98a", .004)
brim = m.part("brim", "#fff3e0", 1900, 110, fur=.024, trans=.5, soft=.02)
R = rot(4, 0, -9); brim.add(ring((.052, 1.003, -.008), .240, .044).turned(R, (.052, 1.003, -.008)), "head")
pom = m.part("pompom", "#fff3e0", 1100, 90, fur=.032, trans=.5, soft=.03); pom.add(ball((.556, 1.040, .078), .066), "cap3")

face = m.part("face", "#ffe39c", 1500, 150, kind="face", trans=.4, gloss=.1)
z = front(0, .345); face.add(ball((0, .352, z - .070), (.158, .092, .100)), "head")
brow = m.part("brows", "#c98a34", 700, 76, kind="hair", fur=.010, trans=.2)
z = front(.17, .76); brow.both(tube([(.095, .748, front(.095, .748) + .012), (.170, .775, z + .016), (.250, .742, front(.250, .742) + .010)], [.015, .021, .012]), "browL")
for s in (1, -1): m.eye("head", (s * .166, .632, front(.166, .632) - .034), .098, iris="#5aa7e0", iris2="#c9f0ff", ring="#27507a", white="#ffffff", lid="#f7d48a", size=.9, pupil=.55, aim=(s * 6, -2), squash=(1.05, 1, .9))
m.build("public/models/maane.mdl")
