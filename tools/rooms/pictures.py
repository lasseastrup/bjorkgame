"""Everything that is painted flat in the rooms, on one sheet: public/tex/room_art.webp (1024 x 1024).

Children's crayon drawings of the monsters, the pages of the big old book, folk art for doors and
the counter, 24 little pictures for 24 little drawers, a clock face, fine portraits for Prut.
No letters anywhere. Run it to paint; import it for RECT (name -> x0, y0, x1, y1 in pixels)."""
import os, sys
import numpy as np
from math import pi, sin, cos, radians
from PIL import Image, ImageDraw, ImageFilter, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "tex", "room_art.webp"))
N = 1024
RECT = {}
def _row(y, h, items, x=0):
    for name, w in items: RECT[name] = (x, y, x + w, y + h); x += w
_row(0, 204, [(k, 204) for k in ("muffin", "mos", "sol", "boble", "prut")]); _row(204, 204, [(k, 204) for k in ("fnug", "horn", "georg", "hill", "party")])
_row(408, 256, [("pageL", 224), ("pageR", 224), ("rose", 160), ("tulip", 160), ("map", 256)])
_row(664, 192, [("lord1", 148), ("lord2", 148), ("lord3", 148), ("clock", 192), ("sign", 192), ("marks", 96), ("moonpic", 100)])
_row(856, 84, [(f"i{k}", 84) for k in range(12)]); _row(940, 84, [(f"i{k}", 84) for k in range(12, 24)])
Z = 3 # painted larger, then reduced
R = np.random.default_rng(5)
def rnd(a=0., b=1.): return float(R.uniform(a, b))
def hexa(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
_g = Image.effect_noise((512, 512), 90).filter(ImageFilter.GaussianBlur(1.1)); _g = np.asarray(_g, np.float32); _g = (_g - _g.min()) / (_g.max() - _g.min())
def grain(w, h): a = np.tile(_g, (h // 512 + 1, w // 512 + 1))[:h, :w]; return a

class Paper:
    """A sheet to draw on in picture coordinates 0..100 across; y goes down."""
    def __init__(s, name, bg="#efe6cf"):
        s.name = name; x0, y0, x1, y1 = RECT[name]; s.w, s.h = (x1 - x0) * Z, (y1 - y0) * Z; s.k = s.w / 100; s.H = s.h / s.k; s.im = Image.new("RGB", (s.w, s.h), hexa(bg))
    def P(s, pts): return [(float(x) * s.k, float(y) * s.k) for x, y in pts]
    def lay(s, mask, c, a=1.): s.im.paste(Image.new("RGB", s.im.size, hexa(c)), (0, 0), mask if a >= 1 else mask.point(lambda v: int(v * a)))
    # paint
    def poly(s, pts, c, a=1., soft=0): m = Image.new("L", s.im.size, 0); ImageDraw.Draw(m).polygon(s.P(pts), fill=255); s.lay(m.filter(ImageFilter.GaussianBlur(soft * s.k)) if soft else m, c, a); return s
    def line(s, pts, c, w=1., a=1., soft=0):
        m = Image.new("L", s.im.size, 0); d = ImageDraw.Draw(m); q = s.P(pts); d.line(q, fill=255, width=max(1, int(w * s.k)), joint="curve"); r = w * s.k / 2
        for p in (q[0], q[-1]): d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=255)
        s.lay(m.filter(ImageFilter.GaussianBlur(soft * s.k)) if soft else m, c, a); return s
    def oval(s, x, y, rx, ry, c, a=1., turn=0, soft=0): return s.poly(oval(x, y, rx, ry, turn), c, a, soft)
    # crayons
    def wax(s, mask, c, a=.92, bite=.42):
        m = np.asarray(mask, np.float32) / 255; g = grain(s.w, s.h); m = m * np.clip((g - bite) * 5 + .75, 0, 1) * a; s.lay(Image.fromarray((m * 255).astype(np.uint8)), c)
    def draw(s, pts, c, w=2.2, times=1, shake=.7):
        for _ in range(times):
            q = np.array(pts, float); q = smoothline(q) if len(q) > 2 else q; q = q + np.stack([wob(len(q), shake), wob(len(q), shake)], 1); m = Image.new("L", s.im.size, 0); d = ImageDraw.Draw(m)
            for i in range(len(q) - 1): ww = w * (1 + .25 * sin(i * .7 + rnd(0, 1))); d.line(s.P(q[i:i + 2]), fill=255, width=max(1, int(ww * s.k))); x, y = q[i + 1] * s.k; r = ww * s.k / 2; d.ellipse([x - r, y - r, x + r, y + r], fill=255)
            s.wax(m, c)
        return s
    def fill(s, pts, c, angle=35, gap=2.6, w=2.8, over=1.2):
        """Scribbled in, over the line here and there."""
        p = np.array(pts, float); a = radians(angle); e, f = np.array([cos(a), sin(a)]), np.array([-sin(a), cos(a)]); u, v = p @ e, p @ f; m = Image.new("L", s.im.size, 0); d = ImageDraw.Draw(m); last = None; k = 0
        for y in np.arange(v.min() + gap * .4, v.max(), gap):
            x = []; n = len(p)
            for i in range(n):
                j = (i + 1) % n
                if (v[i] - y) * (v[j] - y) < 0: x.append(u[i] + (u[j] - u[i]) * (y - v[i]) / (v[j] - v[i]))
            x.sort()
            for q in range(0, len(x) - 1, 2):
                A, B = x[q] - rnd(-over * .5, over), x[q + 1] + rnd(-over * .5, over); A, B = (A, B) if k % 2 else (B, A); pa, pb = e * A + f * (y + rnd(-.4, .4)), e * B + f * (y + rnd(-.4, .4)); d.line(s.P([pa, pb]), fill=255, width=int(w * s.k))
                if last is not None and q == 0 and len(x) == 2: d.line(s.P([last, pa]), fill=255, width=int(w * s.k))
                last = pb
            k += 1
        s.wax(m, c, .9, .47); return s
    def done(s):
        x0, y0, x1, y1 = RECT[s.name]; SHEET.paste(s.im.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
def wob(n, a): k = max(2, n // 5); q = R.uniform(-a, a, k + 2); return np.interp(np.linspace(0, k + 1, n), np.arange(k + 2), q)
def smoothline(p, n=9):
    P = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-1]])
def oval(x, y, rx, ry, turn=0, n=40, a0=0, a1=360):
    t = np.radians(np.linspace(a0, a1, n)); a = radians(turn); X, Y = np.cos(t) * rx, np.sin(t) * ry; return np.stack([x + X * cos(a) - Y * sin(a), y + X * sin(a) + Y * cos(a)], 1)
def loop(q): q = np.array(q, float); return np.vstack([q, q[:1]])
def star(x, y, r, k=5, inner=.45, turn=-90): t = np.radians(turn + np.arange(2 * k) * 180 / k); q = np.where(np.arange(2 * k) % 2, r * inner, r); return np.stack([x + np.cos(t) * q, y + np.sin(t) * q], 1)
def heart(x, y, r): t = np.linspace(0, 2 * pi, 30, endpoint=False); return np.stack([x + 16 * np.sin(t) ** 3 * r / 16, y - (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) * r / 16], 1)

INK = "#3b3346"
def eye(p, x, y, r, look=(0, 0), iris="#5b3fa0"):
    if r < 4: p.oval(x, y, r, r, "#f6f1e4"); p.draw(oval(x, y, r, r), INK, .7, 1, .1); p.oval(x + look[0], y + look[1], r * .48, r * .48, "#231d2c"); p.oval(x - r * .2, y - r * .25, r * .2, r * .2, "#ffffff"); return
    p.oval(x, y, r, r, "#f6f1e4"); p.draw(oval(x, y, r, r), INK, 1.5, 1, .4); p.fill(oval(x + look[0], y + look[1], r * .5, r * .5), iris, 20, 1.4, 1.8, .2); p.oval(x + look[0], y + look[1], r * .27, r * .27, "#231d2c"); p.oval(x + look[0] - r * .15, y + look[1] - r * .2, r * .13, r * .13, "#ffffff")
def smile(p, x, y, w, h=None, c=INK, lw=1.6): h = h or w * .45; p.draw([(x - w, y), (x - w * .5, y + h * .8), (x, y + h), (x + w * .5, y + h * .8), (x + w, y)], c, lw, 1, .4)
def sun(p, x, y, r=9):
    p.fill(oval(x, y, r, r), "#f3b21f", 30)
    for a in range(0, 360, 36): t = radians(a + rnd(-6, 6)); p.draw([(x + cos(t) * r * 1.35, y + sin(t) * r * 1.35), (x + cos(t) * r * rnd(1.9, 2.3), y + sin(t) * r * rnd(1.9, 2.3))], "#ef9d1b", 2, 1, .4)
def grass(p, y, c="#5f9a3c"):
    q = []; x = -2
    while x < 104: q += [(x, y + rnd(-1, 1)), (x + 1.8, y - rnd(3, 7)), (x + 3.4, y + rnd(-1, 1))]; x += 3.6
    p.draw(np.array(q), c, 1.8, 1, .3); p.fill([(-2, y + 1), (102, y + 1), (102, p.H + 2), (-2, p.H + 2)], c, 8, 3.2, 3)
def flower(p, x, y, c, h=12, r=2.6):
    p.draw([(x, y), (x + rnd(-1, 1), y - h * .5), (x, y - h)], "#4b8636", 1.5, 1, .3)
    for a in range(5): t = a * 1.257 + .3; p.fill(oval(x + cos(t) * r, y - h + sin(t) * r, r * .8, r * .8), c, 40, 1.4, 1.7, .2)
    p.fill(oval(x, y - h, r * .7, r * .7), "#f3b21f", 0, 1.2, 1.5, .1)
def person(p, x, y, h, coat="#e2b22c", hair="#6b4326", hat=None):
    r = h * .19; p.draw([(x - h * .08, y - h * .3), (x - h * .1, y)], INK, 1.8, 1, .3); p.draw([(x + h * .08, y - h * .3), (x + h * .1, y)], INK, 1.8, 1, .3); body = [(x - h * .1, y - h * .62), (x + h * .1, y - h * .62), (x + h * .2, y - h * .26), (x - h * .2, y - h * .26)]
    p.fill(body, coat, 80, 1.9, 2.2, .4); p.draw(loop(body), coat, 1.5, 1, .3); c = y - h * .76; p.oval(x, c, r, r, "#efc39c"); p.draw(oval(x, c, r, r), "#a5653f", 1.2, 1, .3); p.fill(oval(x, c, r * 1.05, r * 1.05, 0, 20, 185, 355), hair, 20, 1.5, 1.9, .3)
    p.oval(x - r * .38, c + r * .1, .8, 1, INK); p.oval(x + r * .38, c + r * .1, .8, 1, INK); smile(p, x, c + r * .38, r * .45, c="#a83a34", lw=1.1)
    if hat: p.fill([(x - r * 1.5, c - r * .7), (x + r * 1.5, c - r * .7), (x + r * 1.5, c - r * .5), (x - r * 1.5, c - r * .5)], hat, 0, 1.2, 1.6, .2); p.fill(oval(x, c - r * .75, r * 1., r * .95, 0, 20, 180, 360), hat, 15, 1.4, 1.8, .2)
def fluff(x, y, rx, ry, n=16, k=.1): t = np.linspace(0, 2 * pi, 160); q = 1 + k * np.abs(np.sin(t * n / 2)); return np.stack([x + np.cos(t) * rx * q, y + np.sin(t) * ry * q], 1)

def crayons():
    p = Paper("muffin"); b = fluff(50, 45, 25, 25, 15); p.fill(b, "#ee5f9f", 35); p.draw(b, "#c93b80", 2.2); cup = [(28, 62), (72, 62), (64, 86), (36, 86)]; p.fill(cup, "#f3e3c2", 85, 2.6, 2.8); 
    for i in range(6): x = 31 + i * 7.6; p.draw([(x, 62), (x + (50 - x) * .25, 86)], "#d2473f", 2.8, 1, .4)
    p.draw(loop(cup), "#b23a3a", 1.8); p.draw([(28, 62), (33, 66), (38, 62), (43, 66), (48, 62), (53, 66), (58, 62), (63, 66), (72, 62)], "#ffffff", 2.4, 1, .3); p.draw([(50, 20), (53, 12), (48, 7)], "#c93b80", 1.8); p.fill(oval(48, 6, 3.4, 3.4), "#f6c52b", 0, 1.3, 1.8, .2); eye(p, 50, 42, 12.5, (1.5, 1.5)); smile(p, 50, 57, 6)
    for x, y in ((14, 30), (86, 26), (18, 70), (84, 68)): p.fill(heart(x, y, 5), "#e8443f", 40, 1.4, 1.8, .2)
    p.draw([(38, 86), (36, 93)], INK, 2); p.draw([(62, 86), (64, 93)], INK, 2); p.done()

    p = Paper("mos"); grass(p, 84); b = [(20, 88), (20, 60), (27, 40), (42, 29), (60, 28), (74, 40), (81, 60), (81, 88)]; b = smoothline(np.array(b)); p.fill(b, "#6fa23a", 65, 2.4, 2.9); p.draw(b, "#3f7029", 2.4)
    for x, y, r in ((38, 28, 7), (55, 22, 10), (69, 32, 6)): p.draw([(x, y + r * 1.3), (x, y)], "#efe3c8", 3.4, 1, .2); p.fill(oval(x, y, r, r * .85, 0, 20, 180, 360), "#d63c33", 10, 1.5, 2, .2); p.oval(x - r * .4, y - r * .4, 1.2, 1.1, "#fff6e4"); p.oval(x + r * .35, y - r * .45, 1.3, 1.2, "#fff6e4")
    eye(p, 40, 52, 7.5, (1, .5), "#8a5a22"); eye(p, 61, 52, 7.5, (-1, .5), "#8a5a22"); p.draw([(33, 68), (42, 75), (51, 77), (60, 75), (69, 68)], INK, 2.2); p.poly([(53, 76.5), (59, 75), (57, 81)], "#fff8e8"); p.draw(loop([(53, 76.5), (59, 75), (57, 81)]), INK, 1, 1, .1); flower(p, 10, 88, "#6b8fe0"); flower(p, 90, 88, "#e2628e", 15); sun(p, 13, 14, 6); p.done()

    p = Paper("sol", "#eef0dc")
    for a in range(0, 360, 20): t = radians(a); q = [(50 + cos(t - .15) * 24, 46 + sin(t - .15) * 24), (50 + cos(t) * 41, 46 + sin(t) * 41), (50 + cos(t + .15) * 24, 46 + sin(t + .15) * 24)]; p.fill(q, "#f08a1d" if a % 40 else "#f6c22a", a, 1.7, 2.1, .3)
    p.oval(50, 46, 25, 24, "#f6d873"); p.fill(oval(50, 46, 25, 24), "#f3b41f", 30, 2.8, 2.6); p.draw(oval(50, 46, 25, 24), "#d9831a", 2); eye(p, 41, 42, 6, (.6, .3), "#3f7f3a"); eye(p, 59, 42, 6, (-.6, .3), "#3f7f3a"); p.fill([(46, 50), (54, 50), (50, 55)], "#a04c2c", 0, 1.2, 1.6, .1); smile(p, 45, 56, 5, 3.4); smile(p, 55, 56, 5, 3.4)
    for x in (33, 67): p.draw([(x, 52), (x + (x - 50) * .8, 50)], INK, 1, 1, .3); p.draw([(x, 55), (x + (x - 50) * .8, 57)], INK, 1, 1, .3)
    grass(p, 90, "#7fae3f"); p.done()

    p = Paper("boble", "#dfe9e4"); p.draw(oval(50, 48, 36, 36), "#4aa7c9", 2, 2, .9); b = smoothline(np.array([(32, 40), (40, 30), (58, 29), (68, 40), (64, 54), (56, 66), (62, 78), (50, 72), (42, 62), (34, 54), (32, 40)])); p.fill(b, "#35b7a8", 50, 2.3, 2.7); p.draw(b, "#1f8a86", 2)
    for sx in (-1, 1):
        for k, a in enumerate((-35, -8, 18)): t = radians(a); x, y = 50 + sx * 17, 40; e = (x + sx * cos(t) * 12, y + sin(t) * 12); p.draw([(x, y), e], "#ee6f8f", 2.4, 1, .3); p.fill(oval(*e, 2, 2), "#ee6f8f", 0, 1.2, 1.5, .1)
    eye(p, 43, 42, 4.6, (0, 0), "#26566e"); eye(p, 58, 42, 4.6, (0, 0), "#26566e"); smile(p, 50.5, 50, 6, 3)
    for x, y, r in ((12, 20, 5), (88, 16, 6), (90, 78, 4), (10, 80, 6), (22, 90, 3), (80, 92, 4)): p.draw(oval(x, y, r, r), "#4aa7c9", 1.4, 1, .3)
    p.draw(oval(50, 48, 30, 30, 0, 10, 200, 250), "#ffffff", 2.6, 1, .3); p.done()

    p = Paper("prut"); b = oval(50, 52, 27, 27); p.fill(b, "#ec7d2b", 40); p.draw(b, "#b5511b", 2.4)
    for sx in (-1, 1): w = [(50 + sx * 25, 48), (50 + sx * 38, 36), (50 + sx * 42, 44), (50 + sx * 37, 52), (50 + sx * 26, 55)]; p.fill(w, "#f3c04a", 20, 1.6, 2, .3); p.draw(loop(w), "#b5511b", 1.4)
    eye(p, 41, 45, 5.6); eye(p, 60, 45, 6.4); p.draw(oval(60, 45, 9, 9), "#c99b2e", 1.8); p.draw([(68, 50), (72, 62), (69, 72)], "#c99b2e", 1.1); p.fill([(39, 63), (50, 67), (39, 73)], "#b8303a", 80, 1.4, 1.9, .2); p.fill([(61, 63), (50, 67), (61, 73)], "#b8303a", 80, 1.4, 1.9, .2); p.oval(50, 68, 2.4, 2.4, "#7d1f2a"); smile(p, 50, 55, 7, 4); p.fill([(37, 24), (63, 24), (63, 28), (37, 28)], INK, 0, 1.4, 1.8, .2); p.fill([(41, 9), (59, 9), (59, 25), (41, 25)], INK, 80, 1.8, 2.2, .2)
    for x, y, r in ((82, 84, 8), (90, 76, 6), (74, 88, 6)): p.draw(oval(x, y, r, r * .8), "#8aa84a", 2, 2, .7)
    p.draw([(41, 78), (39, 90)], INK, 2); p.draw([(58, 78), (60, 90)], INK, 2); p.done()

    p = Paper("fnug", "#7fa6cc"); b = fluff(50, 54, 34, 33, 21, .12); p.poly(b, "#eef3f6"); p.fill(b, "#ffffff", 25, 3, 3); p.draw(b, "#c7d8e6", 2.6); p.oval(50, 52, 10, 9, "#f0c9b8"); p.oval(46, 51, 1.7, 2, "#2b2a3a"); p.oval(54, 51, 1.7, 2, "#2b2a3a"); smile(p, 50, 55, 3, 1.6, lw=1.2); p.oval(43, 55, 2, 1.4, "#ee8f97", .8); p.oval(57, 55, 2, 1.4, "#ee8f97", .8)
    for _ in range(26):
        x, y = rnd(3, 97), rnd(3, 97)
        if (x - 50) ** 2 + (y - 54) ** 2 > 42 ** 2:
            for a in (0, 60, 120): t = radians(a); r = rnd(1.6, 3); p.draw([(x - cos(t) * r, y - sin(t) * r), (x + cos(t) * r, y + sin(t) * r)], "#ffffff", .9, 1, .1)
    p.draw([(34, 88), (33, 94), (40, 94)], "#4c5d86", 2.2); p.draw([(66, 88), (67, 94), (60, 94)], "#4c5d86", 2.2); p.done()

    def dragon(p, x, y, k, face=1):
        q = lambda pts: [(x + a * k * face, y + b * k) for a, b in pts]; V, D = "#6a3fa6", "#3f2470"
        for sx in (-1, 1): w = q([(sx * 12, -14), (sx * 26, -38), (sx * 44, -44), (sx * 40, -28), (sx * 46, -18), (sx * 33, -14), (sx * 32, -2), (sx * 20, -4)]); p.fill(w, "#4a4fb8", 50, 2, 2.3, .4); p.draw(loop(w), D, 1.8); [p.fill(star(*q([(sx * a, b)])[0], 2.3 * k), "#f6d44a", 0, 1, 1.3, .1) for a, b in ((28, -28), (36, -34), (30, -14))]
        b = smoothline(np.array(q([(-17, 16), (-19, 0), (-13, -14), (0, -18), (13, -14), (19, 0), (17, 16)]))); p.fill(b, V, 70, 2.2, 2.6); p.draw(b, D, 2); h = oval(x, y - 25 * k, 15 * k, 12.5 * k); p.fill(h, V, 20, 2.1, 2.6); p.draw(h, D, 2)
        for sx in (-1, 1): e = q([(sx * 5, -36), (sx * 12, -47), (sx * 14, -31)]); p.fill(e, V, 30, 1.6, 2, .2); p.draw(loop(e), D, 1.6); c = q([(sx * 2, -37), (sx * 4, -46), (sx * 6.5, -36)]); p.fill(c, "#e8d6a4", 0, 1.3, 1.7, .1); p.oval(x + sx * 5.6 * k, y - 26 * k, 3.4 * k, 4 * k, "#f4df5e"); p.oval(x + sx * 5.6 * k, y - 26 * k, 1.3 * k, 3 * k, "#231d2c")
        smile(p, x, y - 19 * k, 5 * k, 3 * k); p.fill([(x - 12 * k, y - 13 * k), (x + 12 * k, y - 13 * k), (x + 12 * k, y - 10 * k), (x - 12 * k, y - 10 * k)], "#c23b3b", 0, 1.2, 1.7, .1); p.fill(oval(x, y - 8 * k, 2.6 * k, 2.6 * k), "#e8b63a", 0, 1.1, 1.4, .1); t = smoothline(np.array(q([(16, 12), (30, 12), (36, 2), (31, -2)]))); p.draw(t, V, 4 * k); p.fill(oval(x - 9 * k, y + 17 * k, 5 * k, 3 * k), D, 0, 1.4, 1.8, .2); p.fill(oval(x + 9 * k, y + 17 * k, 5 * k, 3 * k), D, 0, 1.4, 1.8, .2)
    p = Paper("horn", "#39406e"); p.fill(oval(78, 18, 10, 10), "#f5e29a", 30, 1.8, 2.3); p.oval(82, 15, 8, 9, "#39406e")
    for _ in range(16): x, y = rnd(4, 96), rnd(3, 40); p.fill(star(x, y, rnd(1.4, 2.8)), "#f6e08a", 0, 1, 1.3, .1)
    dragon(p, 50, 70, 1.05); p.done()
    p = Paper("georg", "#e4d8b6"); grass(p, 88, "#7d9a4f"); dragon(p, 60, 52, .82); person(p, 20, 90, 38, "#56607c", "#7a5a3a", "#33313c"); p.draw([(26, 70), (31, 63), (33, 56)], "#efc39c", 2.2, 1, .3); p.fill(heart(22, 34, 6), "#d9453f", 40, 1.6, 2, .2); sun(p, 9, 10, 6)
    for x in (44, 52, 70, 78): p.draw([(x, 74), (x + rnd(-1, 1), 79)], "#8a93b8", 1.3, 1, .3)
    x0, y0, k = 62, 89, 1.0 # signed, as one does at the age of six
    for q in ([(5.2, -5.6), (3, -7), (.6, -5), (.3, -2), (2, 0), (4.6, -.4), (5.2, -2.8), (3.2, -2.8)], [(6.8, -2), (10, -2.4), (9, -4), (7.2, -3.4), (6.9, -1.4), (8.4, 0), (10.2, -.6)], [(13, -4), (11.4, -2.2), (12.4, -.1), (14.4, -.6), (14.6, -3), (13, -4)], [(16.2, -4), (16.4, 0)], [(16.3, -2.4), (17.4, -3.9), (19, -3.7)], [(23, -3.4), (21, -4), (20, -2), (21.2, -.2), (23, -1.2), (23.2, -4), (23, 1.6), (21.2, 2.9), (19.8, 2)]): p.draw([(x0 + a * k, y0 + b * k) for a, b in q], "#a83a34", 1.15, 1, .12)
    m = Image.new("L", p.im.size, 0); d = ImageDraw.Draw(m)  # old and folded once
    for a, b in (((50, 0), (50.6, p.H)), ((0, 49), (100, 50))): d.line(p.P([a, b]), fill=70, width=int(.9 * p.k))
    p.lay(m.filter(ImageFilter.GaussianBlur(2)), "#6d5c3a"); p.done()

    p = Paper("hill", "#cfe0e6"); h = smoothline(np.array([(-4, 96), (6, 66), (26, 46), (50, 40), (74, 46), (94, 66), (104, 96)])); p.fill(h, "#69a543", 15, 2.8, 3); p.draw(h, "#437a2c", 2.4)
    for x in (32, 68): p.draw([(x - 8, 66), (x - 4, 71), (x + 4, 71), (x + 8, 66)], "#2f5a22", 2.2, 1, .3)
    p.draw([(47, 74), (45, 79), (51, 81), (55, 78)], "#2f5a22", 1.9, 1, .3); p.draw([(36, 88), (45, 92), (56, 92), (64, 88)], "#2f5a22", 2.2, 1, .3); p.fill([(38, 26), (62, 26), (62, 41), (38, 41)], "#f3ead2", 0, 2, 2.4, .3); p.draw(loop([(38, 26), (62, 26), (62, 41), (38, 41)]), "#7a4a2b", 1.6); p.fill([(33, 27), (50, 11), (67, 27)], "#c9973e", 60, 1.9, 2.3, .4); p.fill([(47, 32), (53, 32), (53, 41), (47, 41)], "#3f74a8", 85, 1.6, 1.9, .1); p.fill([(41, 30), (45, 30), (45, 35), (41, 35)], "#f6cf4a", 0, 1.3, 1.7, .1); p.fill([(56, 30), (60, 30), (60, 35), (56, 35)], "#f6cf4a", 0, 1.3, 1.7, .1); p.draw([(78, 48), (78, 14)], "#8a8a92", 1.5); p.fill([(79, 14), (94, 14), (94, 24), (79, 24)], "#d2323a", 0, 1.5, 1.9, .2); p.draw([(84, 14), (84, 24)], "#ffffff", 1.6, 1, .1); p.draw([(79, 19), (94, 19)], "#ffffff", 1.6, 1, .1)
    for i, z in enumerate(((60, 36, 2.6), (70, 28, 3.4), (82, 34, 0))): pass
    sun(p, 13, 13, 7); p.done()

    p = Paper("party"); grass(p, 82, "#77a645"); person(p, 50, 88, 38, "#e8b52c", "#6b4326")
    def mini(x, y, r, c, d, eyes=2): b = fluff(x, y, r, r, 11, .08); p.fill(b, c, 35, 1.9, 2.3, .3); p.draw(b, d, 1.5); [eye(p, x + (i - (eyes - 1) / 2) * r * .8, y - r * .15, r * (.42 if eyes == 1 else .27), iris="#3a3550") for i in range(eyes)]; smile(p, x, y + r * .42, r * .35, lw=1.2)
    mini(29, 72, 9, "#ee5f9f", "#c93b80", 1); mini(72, 73, 9.5, "#6fa23a", "#3f7029"); mini(14, 60, 8, "#f3b41f", "#d9831a"); mini(87, 60, 8, "#ec7d2b", "#b5511b"); mini(27, 40, 7.5, "#35b7a8", "#1f8a86"); mini(75, 38, 10, "#e9eef2", "#a9bccd"); mini(51, 30, 9.5, "#6a3fa6", "#3f2470")
    r0 = 46
    for i, c in enumerate(("#d93a36", "#ee8a22", "#f3c62c", "#6aa83c", "#3b86c8", "#7a4ab0")): p.draw(oval(50, 56, r0 - i * 2.4, (r0 - i * 2.4) * 1.08, 0, 26, 200, 340), c, 2.2, 1, .3)
    p.done()

def book():
    for side in ("pageL", "pageR"):
        p = Paper(side, "#e6d5a8"); rx = np.linspace(0, 1, p.w); g = 1 - .38 * np.exp(-((1 - rx) if side == "pageL" else rx) * 9); a = np.asarray(p.im, np.float32) * g[None, :, None] * (.95 + .08 * grain(p.w, p.h)[..., None]); p.im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        inner = 6; x0, x1 = (inner, 90) if side == "pageL" else (10, 94); G, C = "#b98a2c", "#8d2f2b"
        for d, w in ((0, 1.1), (2.4, .5)): p.line([(x0 + d, inner + d), (x1 - d, inner + d), (x1 - d, p.H - inner - d), (x0 + d, p.H - inner - d), (x0 + d, inner + d)], G, w)
        for x, y in ((x0, inner), (x1, inner), (x0, p.H - inner), (x1, p.H - inner)): p.poly(star(x, y, 4.6, 4, .4, 0), C); p.oval(x, y, 1.5, 1.5, "#e8c257")
        if side == "pageL": # the hill with the house, and a rainbow rising out of it
            q = (x0 + 7, 14, x1 - 7, 68); p.poly([(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3])], "#24365e"); cx = (q[0] + q[2]) / 2
            for i, c in enumerate(("#c93b36", "#e2832a", "#e8bf3a", "#5f9a43", "#3c80b8", "#7a4aa6")): p.line(oval(cx, 60, 30 - i * 2.6, 36 - i * 2.8, 0, 40, 180, 360), c, 2.6)
            for _ in range(30): x, y = rnd(q[0] + 2, q[2] - 2), rnd(q[1] + 2, 44); p.poly(star(x, y, rnd(.5, 1.3), 4, .35), "#f3e3a4", rnd(.5, 1))
            p.poly([(q[0], q[3]), (q[0], 60)] + [tuple(v) for v in oval(cx, 66, 40, 15, 0, 30, 195, 345)] + [(q[2], 60), (q[2], q[3])], "#3f6b3a"); p.poly([(cx - 6, 52), (cx + 6, 52), (cx + 6, 44), (cx - 6, 44)], "#eadfc0"); p.poly([(cx - 8, 45), (cx, 36), (cx + 8, 45)], "#a9772f"); p.poly([(cx - 1.5, 52), (cx + 1.5, 52), (cx + 1.5, 47), (cx - 1.5, 47)], "#f6c64a"); p.line([(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3]), (q[0], q[1])], G, 1.4); y0 = 76
        else:
            y0 = 14
        # writing that nobody can read any more: strokes with a big first letter made of a flower
        y = y0; k = 0
        while y < (p.H - 14 if side == "pageL" else 58):
            x = x0 + 8 + (15 if k < 3 and side == "pageR" else 0)
            while x < x1 - 9:
                w = min(rnd(3, 9), x1 - 8 - x); t = np.linspace(0, 1, int(w * 2) + 2); p.line(np.stack([x + t * w, y + np.sin(t * w * 2.4 + rnd(0, 6)) * .75], 1), "#5c452a", .75, .85); x += w + 2.2
            y += 5; k += 1
        if side == "pageR":
            fx, fy = x0 + 13, 20
            for a in range(8): t = a * pi / 4; p.oval(fx + cos(t) * 4.2, fy + sin(t) * 4.2, 2.6, 2, "#c2483e", 1, a * 45)
            p.oval(fx, fy, 2.6, 2.6, "#e8bf3a"); p.line([(fx, fy + 6), (fx - 3, fy + 12), (fx - 1, fy + 17)], "#4d7f3c", 1)
            # seven little monsters in a ring, waiting for their colours
            cx, cy = (x0 + x1) / 2, 84
            for i, c in enumerate(("#e0568f", "#6a9a3c", "#e6ae2c", "#33a69a", "#df7a2e", "#c9d8e2", "#6a3fa6")): t = radians(i * 360 / 7 - 90); x, y = cx + cos(t) * 21, cy + sin(t) * 17; p.poly(fluff(x, y, 6.4, 6.4, 9, .1), c); p.oval(x - 2, y - 1, 1.3, 1.6, "#fff7e6"); p.oval(x + 2, y - 1, 1.3, 1.6, "#fff7e6"); p.oval(x - 1.8, y - .8, .7, .9, "#2a2230"); p.oval(x + 1.8, y - .8, .7, .9, "#2a2230")
            p.poly(star(cx, cy, 9, 8, .5), "#e8bf3a"); p.poly(star(cx, cy, 5, 8, .5, 0), "#c2483e")
        p.done()

def folk():
    def leaf(p, x, y, l, w, a, c, hi):
        t = np.linspace(0, 1, 12); s = np.sin(t * pi) ** .8 * w; q = np.concatenate([np.stack([t * l, -s], 1), np.stack([t[::-1] * l, s[::-1]], 1)]); r = radians(a); q = np.stack([x + q[:, 0] * cos(r) - q[:, 1] * sin(r), y + q[:, 0] * sin(r) + q[:, 1] * cos(r)], 1); p.poly(q, c); p.line([(x, y), (x + cos(r) * l * .85, y + sin(r) * l * .85)], hi, .8, .8)
    def rose(p, x, y, r, c, d, l):
        for a in range(6): t = a * pi / 3 + .3; p.oval(x + cos(t) * r * .55, y + sin(t) * r * .55, r * .55, r * .55, d); p.oval(x + cos(t) * r * .5, y + sin(t) * r * .5, r * .46, r * .46, c)
        p.oval(x, y, r * .55, r * .55, d); p.line(oval(x, y, r * .36, r * .36, 0, 20, 20, 300), l, r * .12); p.line(oval(x, y, r * .8, r * .8, 0, 14, 200, 260), l, r * .12, .8)
    for name, bg in (("rose", "#2f5f86"), ("tulip", "#2f6b62")):
        p = Paper(name, bg); p.im = Image.fromarray(np.clip(np.asarray(p.im, np.float32) * (.92 + .16 * grain(p.w, p.h)[..., None]), 0, 255).astype(np.uint8)); H = p.H; G, L = "#7da24e", "#b9cf7a"
        for d, w, c in ((4, 1.4, "#dcb04a"), (7.5, .7, "#e9dcb4")): p.line([(d, d), (100 - d, d), (100 - d, H - d), (d, H - d), (d, d)], c, w)
        p.line(smoothline(np.array([(50, H - 24), (47, H * .66), (53, H * .45), (50, H * .3)])), G, 2.2)
        for sx in (-1, 1): p.line(smoothline(np.array([(50, H - 40), (50 + sx * 16, H * .66), (50 + sx * 27, H * .55), (50 + sx * 26, H * .44)])), G, 1.8); p.line(smoothline(np.array([(50, H * .58), (50 + sx * 14, H * .42), (50 + sx * 24, H * .32), (50 + sx * 24, H * .22)])), G, 1.6)
        for sx in (-1, 1):
            for x, y, l, a in ((8, H - 50, 20, 20), (4, H * .52, 17, -30), (22, H * .74, 15, 50), (26, H * .38, 13, 15)): leaf(p, 50 + sx * x, y, l, l * .22, a if sx > 0 else 180 - a, G, L)
        if name == "rose": rose(p, 50, H * .27, 15, "#d8584e", "#a5322f", "#f5d6bb"); [rose(p, 50 + s * 27, H * .42, 10, "#e9b04a", "#b87a22", "#fbeac0") for s in (-1, 1)]; [rose(p, 50 + s * 25, H * .19, 7, "#efe3c8", "#b9a98a", "#ffffff") for s in (-1, 1)]
        else:
            def tulip(x, y, r, c, d): p.poly([(x - r, y - r), (x - r * .45, y - r * .35), (x, y - r * 1.25), (x + r * .45, y - r * .35), (x + r, y - r), (x + r * .85, y + r * .35), (x, y + r), (x - r * .85, y + r * .35)], d); p.poly([(x - r * .4, y - r * .3), (x, y - r * 1.1), (x + r * .4, y - r * .3), (x, y + r * .8)], c)
            tulip(50, H * .26, 15, "#e9b04a", "#cf5a3c"); [tulip(50 + s * 27, H * .43, 10, "#f3d9a0", "#d8584e") for s in (-1, 1)]; [tulip(50 + s * 25, H * .19, 7, "#d8584e", "#efe3c8") for s in (-1, 1)]
        q = [(36, H - 27), (64, H - 27), (60, H - 12), (40, H - 12)]; p.poly(q, "#c8503f"); p.line([(35, H - 27), (65, H - 27)], "#e9c866", 3); p.line([(40, H - 19), (60, H - 19)], "#e9c866", 1.2)
        for sx in (-1, 1): p.poly(heart(50 + sx * 36, H - 17, 5), "#d8584e"); p.poly(heart(50 + sx * 38, 14, 4.5), "#e9b04a")
        p.done()

def fine():
    p = Paper("map", "#7fb0bd"); H = p.H; t = np.linspace(0, 2 * pi, 90); r = 34 + 4 * np.sin(3 * t + .5) + 3 * np.sin(5 * t + 2) + 1.6 * np.sin(9 * t); isl = np.stack([50 + np.cos(t) * r * 1.12, H / 2 + np.sin(t) * r * 1.02], 1); p.poly(isl + [0, 1.6], "#4d7f92", .6); p.poly(isl, "#e4cf98"); p.poly((isl - [50, H / 2]) * .93 + [50, H / 2], "#8fb35a")
    p.poly((oval(24, 52, 14, 15)), "#4f7f3a"); p.poly(oval(48, 17, 17, 9), "#4b4668"); p.poly(oval(66, 72, 17, 10), "#e6b93c"); p.poly(oval(76, 24, 11, 9), "#6f7d4a")
    for x, y, h in ((26, 26, 17), (34, 23, 13), (19, 32, 11)): p.poly([(x - h * .7, y + 4), (x, y - h + 4), (x + h * .7, y + 4)], "#8fa0b4"); p.poly([(x - h * .24, y - h * .62 + 4), (x, y - h + 4), (x + h * .24, y - h * .62 + 4)], "#f1f5f6")
    for _ in range(14): x, y = rnd(14, 34), rnd(42, 63); p.poly([(x - 2, y), (x, y - 5), (x + 2, y)], "#35602c")
    for _ in range(9): x, y = rnd(36, 60), rnd(12, 22); p.poly([(x - 1.6, y), (x, y - 5), (x + 1.6, y)], "#2f2a4c")
    for _ in range(16): p.oval(rnd(54, 79), rnd(65, 78), 1.1, 1.1, "#a65f1e")
    p.poly(oval(50, 47, 11, 8), "#a8c967"); p.poly([(46, 47), (54, 47), (54, 42), (46, 42)], "#f0e4c4"); p.poly([(44.5, 42.5), (50, 36), (55.5, 42.5)], "#b5772f"); p.line([(57, 52), (66, 58), (72, 52), (80, 50)], "#c9a468", 1.3); p.line([(43, 52), (36, 56), (30, 54)], "#c9a468", 1.3); p.line([(50, 54), (54, 62), (60, 66)], "#c9a468", 1.3); p.line([(50, 38), (49, 28), (48, 22)], "#c9a468", 1.3)
    for x, y in ((7, 10), (90, 60), (12, 84), (92, 12)): p.line([(x - 4, y), (x - 2, y - 1.4), (x, y), (x + 2, y - 1.4), (x + 4, y)], "#d6ecec", .9)
    p.poly(star(90, 86, 7, 4, .3), "#c8503f"); p.poly(star(90, 86, 4.4, 4, .3, 0), "#e9c866"); a = np.asarray(p.im, np.float32); y, x = np.mgrid[0:p.h, 0:p.w]; e = np.minimum(np.minimum(x, p.w - x), np.minimum(y, p.h - y)) / p.k; p.im = Image.fromarray(np.clip(a * (.72 + .28 * np.clip(e / 7, 0, 1))[..., None] * (.93 + .12 * grain(p.w, p.h)[..., None]), 0, 255).astype(np.uint8)); p.done()
    # Prut's ancestors, painted in oil
    for name, bg, coat in (("lord1", "#3d2f24", "#7a2430"), ("lord2", "#24363a", "#3a5a78"), ("lord3", "#33283c", "#54683a")):
        p = Paper(name, bg); H = p.H; p.oval(50, H * .42, 44, 50, mixh(bg, "#c79a5c", .34), 1, 0, 14); p.poly(smoothline(np.array([(4, H + 4), (12, H * .78), (32, H * .66), (68, H * .66), (88, H * .78), (96, H + 4)])), coat); p.oval(50, H * .42, 30, 31, "#b5571d"); p.oval(48, H * .405, 27, 28, "#e07c2c"); p.oval(42, H * .35, 13, 11, "#f2a250", .7, -20, 3)
        for sx in (-1, 1): p.oval(50 + sx * 11, H * .4, 6, 6.6, "#f5ecd8"); p.oval(50 + sx * 11 + 1, H * .41, 3, 3.4, "#3a2a1c"); p.oval(50 + sx * 11, H * .395, 1.1, 1.1, "#ffffff"); p.line([(50 + sx * 5, H * .335), (50 + sx * 11, H * .325), (50 + sx * 17, H * .35)], "#8a3f16", 2)
        if name == "lord1": p.line(oval(61, H * .4, 9.5, 10), "#e3bf5a", 1.6); p.poly([(30, H * .2), (70, H * .2), (66, -1), (34, -1)], "#241c22"); p.poly([(22, H * .215), (78, H * .215), (78, H * .185), (22, H * .185)], "#241c22"); p.poly([(33, H * .73), (50, H * .69), (67, H * .73), (67, H * .67), (50, H * .69), (33, H * .67)], "#e3bf5a"); p.line([(33, H * .485), (38, H * .515), (45, H * .52), (50, H * .505), (55, H * .52), (62, H * .515), (67, H * .485)], "#6b2f10", 3)
        if name == "lord2":
            for x, y in ((24, 26), (34, 15), (50, 10), (66, 15), (76, 26), (20, 42), (80, 42), (21, 58), (79, 58)): p.oval(x, y, 9, 9, "#d9d3c4"); p.oval(x - 2, y - 2, 5, 5, "#f2ede0", .8)
            p.line([(43, H * .52), (50, H * .535), (57, H * .52)], "#7a2f14", 1.6); p.poly([(36, H * .66), (64, H * .66), (58, H * .82), (50, H * .78), (42, H * .82)], "#efe8d6")
        if name == "lord3":
            p.oval(50, H * .17, 34, 9, "#5b3a78"); p.oval(50, H * .13, 21, 11, "#6f4a90"); p.oval(74, H * .1, 5, 13, "#f0e6d0", 1, 30); p.oval(50, H * .5, 4, 4.4, "#6b2f10"); p.oval(38, H * .47, 5, 3, "#d0502c", .6, 0, 1.5); p.oval(62, H * .47, 5, 3, "#d0502c", .6, 0, 1.5)
            for i in range(9): p.oval(50 + (i - 4) * 5, H * .675 + abs(i - 4) * .9, 2.2, 2.2, "#f0e9d8")
        a = np.asarray(p.im, np.float32); p.im = Image.fromarray(np.clip(a * (.86 + .24 * grain(p.w, p.h)[..., None]), 0, 255).astype(np.uint8)); p.done()
    p = Paper("clock", "#e9dfc2"); p.oval(50, 50, 48, 48, "#f3ead0"); p.line(oval(50, 50, 46, 46), "#a8782c", 3); p.line(oval(50, 50, 33, 33), "#c9a85a", .8)
    for i in range(12):
        t = radians(i * 30 - 90); x, y = 50 + cos(t) * 39, 50 + sin(t) * 39
        if i % 3 == 0: p.poly(heart(x, y, 5), "#b8352f")
        else: p.oval(x, y, 2.1, 2.1, "#2f5f86")
    for a in range(8): t = a * pi / 4; p.oval(50 + cos(t) * 13, 50 + sin(t) * 13, 8, 4, "#7da24e" if a % 2 else "#d8584e", .75, a * 45)
    p.oval(50, 50, 6, 6, "#dcb04a"); p.done()
    p = Paper("sign", "#2f6b62"); p.line(oval(50, 50, 45, 45), "#dcb04a", 2.6); p.poly(oval(50, 61, 17, 14.5), "#efe3c8")
    for x, y, a in ((24, 45, -25), (39, 29, -8), (61, 29, 8), (76, 45, 25)): p.oval(x, y, 7.6, 10.4, "#efe3c8", 1, a)
    p.poly(heart(50, 62, 8), "#d8584e"); p.done()
    # Pencil marks on the door frame: how tall everybody was, with a little picture for each year
    p = Paper("marks", "#e3d6b6"); H = p.H; k = 0
    for y in np.linspace(14, H - 14, 8): p.line([(6, y + rnd(-1, 1)), (48, y + rnd(-1, 1))], "#5b5a66", 2.2, .85); x = 74; [lambda: p.poly(star(x, y, 13), "#e0a42c"), lambda: p.poly(heart(x, y, 11), "#c9443c"), lambda: (p.oval(x, y, 11, 11, "#4f8fc0")), lambda: p.poly(fluff(x, y, 9, 9, 7, .3), "#d86a9a"), lambda: (p.oval(x, y, 11, 7, "#e0822c"), p.poly([(x + 8, y), (x + 17, y - 7), (x + 17, y + 7)], "#e0822c")), lambda: p.poly([(x - 10, y + 9), (x, y - 12), (x + 10, y + 9)], "#5f9a43"), lambda: (p.oval(x, y, 11, 11, "#e8c23a"), p.oval(x + 6, y - 3, 10, 10, "#e3d6b6")), lambda: (p.oval(x, y - 2, 12, 9, "#c9443c"), p.poly([(x - 4, y), (x + 4, y), (x + 4, y + 13), (x - 4, y + 13)], "#efe3c8"))][k % 8](); k += 1
    p.done()
    p = Paper("moonpic", "#26305c"); H = p.H; p.oval(56, H * .34, 25, 25, "#f3e2a2"); p.oval(67, H * .30, 21, 22, "#26305c"); [p.poly(star(rnd(6, 94), rnd(6, H - 40), rnd(1.5, 4), 4, .3), "#f6ecc0") for _ in range(22)]; p.poly(smoothline(np.array([(-5, H + 5), (-5, H * .82), (25, H * .74), (55, H * .8), (80, H * .7), (105, H * .8), (105, H + 5)])), "#141b38"); p.done()

def mixh(a, b, t): a, b = hexa(a), hexa(b); return "#%02x%02x%02x" % tuple(int(x * (1 - t) + y * t) for x, y in zip(a, b))
def icons():
    """What is in the 24 little drawers."""
    B = ["#3f6f94", "#a8483c", "#5f7f45", "#c2902f", "#7a5a94", "#3d7d78"]; W = "#f2e8cf"; Y = "#ecc04a"; Rr = "#d9584c"; Gg = "#8fb35a"; O = "#ec8f34"
    def ic(k, fn): p = Paper(f"i{k}", B[(k * 5 + k // 6) % 6]); p.im = Image.fromarray(np.clip(np.asarray(p.im, np.float32) * (.9 + .2 * grain(p.w, p.h)[..., None]), 0, 255).astype(np.uint8)); fn(p); p.done()
    ic(0, lambda p: (p.poly([(38, 30), (62, 30), (50, 88)], O), [p.poly([(50, 32), (50 + a, 8), (50 + a * .4 + 5, 30)], Gg) for a in (-16, -4, 9)]))
    ic(1, lambda p: (p.line([(30, 70), (70, 30)], W, 13), [p.oval(x, y, 9, 9, W) for x, y in ((24, 66), (34, 76), (66, 24), (76, 34))]))
    ic(2, lambda p: (p.oval(46, 50, 27, 17, "#7fc0d0"), p.poly([(66, 50), (90, 32), (90, 68)], "#7fc0d0"), p.oval(33, 45, 4, 4, "#22303a"), p.line(oval(50, 50, 11, 13, 0, 12, -60, 60), W, 2.5)))
    ic(3, lambda p: p.poly(star(50, 53, 38), Y)); ic(4, lambda p: p.poly(heart(50, 50, 32), Rr))
    ic(5, lambda p: (p.oval(47, 50, 33, 33, Y), p.oval(62, 42, 28, 28, B[(25 + 0) % 6])))
    ic(6, lambda p: (p.line([(26, 82), (74, 20)], W, 3), [p.poly([(50 + a, 50 - a * 1.25), (50 + a - 22, 50 - a * 1.25 - 2), (50 + a - 4, 50 - a * 1.25 + 12)], W, .95) for a in (-12, -4, 4, 12, 20)], [p.poly([(50 + a, 50 - a * 1.25), (50 + a + 18, 50 - a * 1.25 + 12), (50 + a - 4, 50 - a * 1.25 + 13)], "#d8c9a4") for a in (-12, -4, 4, 12)]))
    ic(7, lambda p: (p.poly([(24, 50), (76, 50), (68, 82), (32, 82)], "#9a5b34"), p.oval(50, 47, 32, 18, W), p.oval(50, 34, 21, 14, W), p.oval(50, 21, 7, 7, Rr)))
    ic(8, lambda p: (p.line([(50, 26), (50, 86)], W, 6), p.oval(50, 28, 17, 17, Y), p.oval(50, 28, 8, 8, B[(40 + 1) % 6]), p.line([(50, 78), (66, 78)], W, 6), p.line([(50, 66), (62, 66)], W, 6)))
    ic(9, lambda p: (p.poly([(18, 52), (82, 52), (50, 14)], Rr), p.oval(50, 52, 32, 14, Rr), p.poly([(42, 56), (58, 56), (62, 86), (38, 86)], W), [p.oval(x, y, 5, 5, W) for x, y in ((38, 42), (60, 38), (50, 26))]))
    ic(10, lambda p: [p.oval(50 + cos(a) * 20, 50 + sin(a) * 20, 14, 14, W) for a in np.arange(6) * pi / 3] + [p.oval(50, 50, 12, 12, Y)])
    ic(11, lambda p: (p.oval(36, 72, 12, 9, W, 1, -20), p.oval(72, 64, 12, 9, W, 1, -20), p.line([(47, 70), (47, 24), (83, 16), (83, 62)], W, 5), p.line([(47, 28), (83, 20)], W, 11)))
    ic(12, lambda p: (p.oval(50, 58, 28, 24, "#c98a4e"), p.poly([(18, 50), (50, 8), (82, 50)], "#8a5a34"), p.oval(50, 56, 9, 9, "#2a2230")))
    ic(13, lambda p: (p.poly(oval(50, 62, 20, 17), W), [p.oval(x, y, 8.5, 11.5, W, 1, a) for x, y, a in ((21, 44, -25), (39, 27, -8), (61, 27, 8), (79, 44, 25))]))
    ic(14, lambda p: (p.oval(50, 58, 29, 29, Rr), p.line([(50, 32), (56, 14)], "#7a4a2a", 4), p.oval(66, 20, 12, 6, Gg, 1, -25), p.oval(40, 48, 7, 10, "#f0a090", .8, 20)))
    ic(15, lambda p: (p.oval(50, 50, 34, 34, "#e06a8a"), [p.line(oval(50, 50, 32 - i * 7, 14, i * 37, 30), W, 2.6) for i in range(4)], p.line([(74, 74), (92, 88)], "#e06a8a", 4)))
    ic(16, lambda p: (p.poly([(50, 16), (86, 78), (14, 78)], Gg), p.line([(28, 58), (70, 54)], Rr, 5), p.line([(20, 72), (78, 68)], Y, 5), p.poly(star(50, 15, 12), Y)))
    ic(17, lambda p: (p.oval(50, 54, 30, 22, "#d9a85a"), p.poly(star(50, 54, 15), Rr), p.oval(50, 24, 8, 12, W)))
    ic(18, lambda p: (p.poly([(10, 58), (90, 58), (74, 82), (26, 82)], "#b8643a"), p.line([(48, 58), (48, 12)], W, 4), p.poly([(52, 14), (52, 52), (84, 52)], W), p.poly([(44, 22), (44, 52), (22, 52)], Y)))
    ic(19, lambda p: [p.line(oval(50, 78, 40 - i * 8, 52 - i * 10, 0, 24, 180, 360), c, 8) for i, c in enumerate((Rr, Y, Gg, "#7fc0d0"))])
    ic(20, lambda p: (p.poly([(20, 40), (80, 40), (80, 82), (20, 82)], Rr), p.line([(50, 40), (50, 82)], Y, 8), p.line([(20, 58), (80, 58)], Y, 8), p.oval(38, 30, 12, 8, Y, 1, 25), p.oval(62, 30, 12, 8, Y, 1, -25)))
    ic(21, lambda p: (p.oval(50, 40, 30, 27, "#e06a4a"), p.line([(28, 58), (43, 78)], W, 1.8), p.line([(72, 58), (57, 78)], W, 1.8), p.poly([(41, 76), (59, 76), (56, 90), (44, 90)], "#c98a4e"), p.oval(50, 40, 11, 27, Y)))
    ic(22, lambda p: (p.oval(50, 50, 9, 22, "#2a2230"), [p.oval(50 + s * 20, 38, 18, 16, Y, 1, s * -25) for s in (-1, 1)], [p.oval(50 + s * 17, 64, 13, 12, O, 1, s * 20) for s in (-1, 1)], [p.oval(50 + s * 22, 37, 6, 6, Rr) for s in (-1, 1)]))
    ic(23, lambda p: (p.poly([(22, 80), (22, 36), (38, 54), (50, 24), (62, 54), (78, 36), (78, 80)], Y), [p.oval(x, y, 5, 5, Rr) for x, y in ((22, 34), (50, 22), (78, 34))], p.oval(50, 68, 6, 6, "#7fc0d0")))

if __name__ == "__main__":
    SHEET = Image.new("RGB", (N, N), hexa("#cdbd98")); crayons(); book(); folk(); fine(); icons(); os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for q in (82, 76, 70, 64, 58, 50):
        SHEET.save(OUT, quality=q, method=6)
        if os.path.getsize(OUT) < 146 * 1024: break
    print(f"room_art.webp {os.path.getsize(OUT) / 1024:.0f} KB, quality {q}"); SHEET.save(os.path.join(sys.argv[1], "art.png")) if len(sys.argv) > 1 else None
