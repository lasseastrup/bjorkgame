"""The two pictures in the headquarters: public/tex/hq_art.webp (one sheet, see AT).

    node tools/rooms/photographs.mjs /tmp/shots catcher     takes the photograph inside the game itself
    python3 tools/rooms/hqart.py /tmp/shots                 develops it, and draws the plan beside it

The plan is drawn with chalk, and a little with jam: somebody goes alone, two go together, and the rest go in one big
group, and all the ways lead to the same monster. And then there is cake."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import photographs as dark
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "tex", "hq_art.webp"))
AT = {"catcher": (0, 0, 400, 512), "board": (400, 0, 702, 512)}; SHEET = (1104, 512)  # src/world/hqroom.js knows the same numbers
Z = 2; W, H = AT["board"][2] * Z, AT["board"][3] * Z; U = W / 100                      # the board is 100 wide and about 73 high
R = np.random.default_rng(77)
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
WHITE, YELLOW, PINK, BLUE, GREEN, ORANGE = "#f4efe2", "#ffd95c", "#ff9cc4", "#8fd3f0", "#a5e08a", "#ffab66"

def noise(cell, w=W, h=H):
    a = R.random((h // cell + 3, w // cell + 3)).astype(np.float32); im = Image.fromarray((a * 255).astype(np.uint8)).resize(((w // cell + 3) * cell, (h // cell + 3) * cell), Image.BICUBIC); return np.asarray(im, np.float32)[:h, :w] / 255
def smooth(p, n=14):
    p = np.array(p, float); return dark.curve(p, n) if len(p) > 2 else np.linspace(p[0], p[-1], n)
def ring(x, y, rx, ry, a=0., b=2 * np.pi, n=26, turn=0.):
    t = np.linspace(a, b, n) + .12; c, s = np.cos(turn), np.sin(turn); u, v = np.cos(t) * rx, np.sin(t) * ry; return np.stack([x + u * c - v * s, y + u * s + v * c], 1)

class Board:
    def __init__(s):
        slate = hexa("#2c4844"); s.a = np.ones((H, W, 3), np.float32) * slate * (.86 + .2 * noise(150)[..., None] + .08 * noise(9)[..., None])
        s.grain = np.clip((.55 * noise(3) + .45 * noise(2) - .27) * 3.3, 0, 1)
        for _ in range(16):                                    # what was here yesterday has been wiped away with a sleeve
            x, y, l, t = R.uniform(0, W), R.uniform(0, H), R.uniform(160, 420), R.uniform(-.5, .5); m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).line([(x, y), (x + np.cos(t) * l, y + np.sin(t) * l)], fill=255, width=int(R.uniform(40, 90)))
            s.lay(np.asarray(m.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255 * (.4 + .6 * noise(24)), WHITE, .05)
    def lay(s, m, c, a): m = (m * a)[..., None]; s.a = s.a * (1 - m) + hexa(c) * m
    def chalk(s, m, c, a=.95):
        m = np.asarray(m, np.float32) / 255; s.lay(np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255, c, .13); s.lay(m * s.grain, c, a)
    def line(s, pts, c=WHITE, w=.85, shake=.16, close=False):
        q = smooth(list(pts) + ([pts[0]] if close else [])); q = q + np.cumsum(R.normal(0, shake * .35, q.shape), 0) * .5; m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
        for i, (x, y) in enumerate(q[:-1]):
            r = w * U * .5 * (1 + .22 * np.sin(i * .8 + R.uniform(0, 1))); d.line([(x * U, y * U), tuple(q[i + 1] * U)], fill=255, width=max(2, int(r * 2))); d.ellipse([x * U - r, y * U - r, x * U + r, y * U + r], fill=255)
        s.chalk(m, c); return s
    def fill(s, pts, c, a=.62, angle=.7, gap=1.05, w=.8):      # filled in with the side of the chalk, stroke by stroke
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(x * U, y * U) for x, y in pts], fill=255); k = Image.new("L", (W, H), 0); d = ImageDraw.Draw(k); e, f = np.array([np.cos(angle), np.sin(angle)]), np.array([-np.sin(angle), np.cos(angle)])
        for v in np.arange(-110, 160, gap): p, q = e * -120 + f * (v + R.uniform(-.15, .15)), e * 200 + f * (v + R.uniform(-.4, .4)); d.line([tuple(p * U), tuple(q * U)], fill=int(R.uniform(170, 255)), width=int(w * U))
        s.chalk(Image.fromarray((np.asarray(m, np.float32) * np.asarray(k, np.float32) / 255).astype(np.uint8)), c, a); return s
    def dots(s, pts, c=WHITE, step=2.6, w=1.0):                # the way they go, and an arrow where it ends
        q = smooth(pts, 40); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); n = int(l[-1] / step)
        P = np.stack([np.interp(np.arange(n) * step, l, q[:, i]) for i in (0, 1)], 1)
        for i in range(0, n - 1): u = P[i + 1] - P[i]; s.line([P[i], P[i] + u * .5], c, w, .03)
        e = q[-1]; t = np.arctan2(*(q[-1] - q[-14])[::-1]); s.line([e - 3.4 * np.array([np.cos(t - .55), np.sin(t - .55)]), e], c, w, .03); s.line([e - 3.4 * np.array([np.cos(t + .55), np.sin(t + .55)]), e], c, w, .03); return s

    def child(s, x, y, c, k=1., hair=WHITE, net=False, wheels=False, hat=False, cheer=False):
        """A round head, a coat like a bell and two legs."""
        P = lambda q: [(x + a * k, y + b * k) for a, b in q]; r = 1.9 * k
        coat = P([(-.9, 2.0), (.9, 2.0), (2.2, 6.4), (-2.2, 6.4)]); s.fill(coat, c, .8, gap=.8 * k); s.line(coat, c, .5, .05, True)
        s.line(ring(x, y, r, r * .92), WHITE, .55, .05); s.line(ring(x, y - .25 * k, r * 1.05, r * 1.0, np.pi, 2 * np.pi, 12), hair, .95, .1)
        for i in (-.65, .65): s.line(P([(i, -.1), (i, .12)]), WHITE, .5, .0)
        s.line(P([(-.7, .75), (0, 1.12), (.7, .75)]), WHITE, .4, .0)
        if wheels: s.line(ring(x + .2 * k, y + 7.0 * k, 1.9 * k, 1.9 * k), WHITE, .55, .05); s.line(P([(-1.6, 7.0), (2.0, 7.0)]), WHITE, .35, .02); s.line(P([(.2, 5.2), (.2, 8.8)]), WHITE, .35, .02); s.line(P([(-2.2, 5.6), (-2.6, -1.4)]), WHITE, .35, .02); s.fill(P([(-2.6, -1.6), (-5.0, -.7), (-2.6, .3)]), PINK, .9, gap=.7)
        else:
            for i in (-.8, .8): s.line(P([(i, 6.5), (i * 1.05, 8.3), (i * 1.05 + .75, 8.35)]), WHITE, .55, .04)
        up = -1.1 if cheer else 4.3
        s.line(P([(-1.1, 2.7), (-2.9, up)]), c, .6, .04); s.line(P([(1.1, 2.7), (3.0, up if not net else 1.6)]), c, .6, .04)
        if net: s.line(P([(2.4, 4.6), (4.3, -2.6)]), ORANGE, .5, .03); s.line(ring(x + 5.0 * k, y - 4.4 * k, 1.9 * k, 1.5 * k), WHITE, .5, .04); [s.line(P([(3.4 + i * 1.0, -4.9 + .3 * abs(i - 1.5)), (5.6 + i * .25, -8.2 + .0 * i)]), WHITE, .28, .02) for i in range(4)]; s.line(P([(3.5, -6.0), (6.5, -6.0)]), WHITE, .25, .02)
        if hat: s.fill(P([(-2.9, -.9), (2.9, -.9), (1.6, -2.6), (-1.6, -2.6)]), YELLOW, .9, gap=.6 * k)

    def jam(s, x, y, r):
        """Strawberry, by the look of it. Somebody has tried to wipe it off with two fingers."""
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u, v = (xx / U - x) / r, (yy / U - y) / r; t = np.arctan2(v, u); d = np.hypot(u, v * 1.06) / (1 + .13 * np.sin(3 * t + .6) + .08 * np.sin(5 * t + 2) + .05 * np.sin(9 * t))
        for k, a in ((0., .9), (.42, .75)): h = v - k + .06 * u; tail = np.clip((u + .1) / .2, 0, 1) * np.clip((3.1 - 1.1 * k - u) / 1.6, 0, 1); d = np.minimum(d, np.where(tail > 0, np.abs(h) / .16 + (1 - tail) * .8, 9))
        for dx, dy, q in ((-1.6, .9, .16), (-1.25, 1.35, .10), (1.3, 1.25, .13)): d = np.minimum(d, np.hypot(u - dx, v - dy) / q)
        m = np.clip((1.02 - d) / .06, 0, 1); body = hexa("#a3101f") * (.75 + .55 * np.clip(1 - d, 0, 1)[..., None]) + .10 * noise(18)[..., None]; s.a = s.a * (1 - m[..., None] * .96) + body * m[..., None] * .96
        g = np.clip(1 - np.hypot((u + .34) / .34, (v + .42) / .17), 0, 1) ** .6 * .85 + np.clip(1 - np.hypot((u - .2) / .10, (v + .45) / .08), 0, 1) * .7; s.a = np.clip(s.a + (g * m)[..., None], 0, 1)
        for _ in range(8): q = R.uniform(-.7, .7, 2); w = np.clip(1 - np.hypot((u - q[0]) / .05, (v - q[1]) / .035), 0, 1); s.a += (w * m)[..., None] * (hexa("#ffd98a") - s.a) * .9

def plan():
    b = Board()
    # The headquarters
    b.line([(3.5, 68), (4, 60), (9, 55.5), (17, 54.5), (25, 58), (28, 68)], GREEN, .8); b.fill([(8, 55), (20, 55), (22.5, 43), (5.5, 43)], WHITE, .5, 1.45, 2.3, 1.2)
    b.line([(8, 55.2), (20, 55.2), (22.6, 43), (5.4, 43)], WHITE, .7, .1, True); b.fill(ring(14, 41.4, 10, 3.3), PINK, .85); b.fill(ring(14, 37.8, 7, 3.0), PINK, .85); b.line(ring(14, 41.4, 10.2, 3.5, -.2, np.pi + .2), PINK, .8); b.line(ring(14, 37.8, 7.2, 3.1, np.pi, 2 * np.pi), PINK, .8)
    b.fill(ring(14, 33.4, 1.8, 1.7), "#ff6a6a", .95, gap=.6); [b.line([(14 + np.sin(t) * 3.0, 33.4 - np.cos(t) * 3.0), (14 + np.sin(t) * 4.6, 33.4 - np.cos(t) * 4.6)], YELLOW, .55, .03) for t in (-1.2, -.6, 0, .6, 1.2)]
    b.fill([(11.8, 55), (16.2, 55), (16.2, 49.5), (14, 47.8), (11.8, 49.5)], ORANGE, .9, gap=.7)
    # One goes alone, two go together, and the rest are a crowd
    b.child(31, 10, "#b7a2f2", 1.0, YELLOW); b.dots([(37, 13), (46, 8.5), (56, 10), (64.5, 16.5)], "#b7a2f2")
    b.child(29.5, 31, YELLOW, 1.0, ORANGE, net=True); b.child(37.5, 32, BLUE, .95, YELLOW); b.dots([(43.5, 34), (50, 30), (56, 32.5), (62, 30.5)], YELLOW)
    for x, y, c, k, o in ((34, 53.5, "#ff7f73", 1.0, dict(wheels=True)), (41.5, 51.5, GREEN, .95, dict(cheer=True)), (47.6, 52, ORANGE, .95, dict(cheer=True)), (53.2, 55.5, PINK, .75, {}), (57.8, 56.2, "#7fd8c4", .75, dict(hat=True)), (62.3, 56.0, YELLOW, .72, dict(cheer=True))): b.child(x, y, c, k, WHITE if k > .8 else ORANGE, **o)
    b.dots([(58, 49.5), (63, 46.5), (68, 46)], "#ff7f73")
    # The monster. Nobody has seen it yet, so it is best to draw it with everything
    X, Y = 80, 29; body = [(X + (12.2 + 1.5 * (i % 2)) * np.cos(t), Y + (14.2 + 1.7 * (i % 2)) * np.sin(t)) for i, t in enumerate(np.linspace(0, 2 * np.pi, 40, endpoint=False))]
    b.fill(body, "#74d6cf", .72, .9, 1.25, 1.1); [b.line([p, q], "#74d6cf", .9, .06) for p, q in zip(body, body[1:] + body[:1])]
    for s_ in (-1, 1):
        b.line([(X + s_ * 6, Y - 13), (X + s_ * 8, Y - 19), (X + s_ * 12.5, Y - 21)], YELLOW, 1.4); b.line([(X + s_ * 12, Y + 1), (X + s_ * 16, Y - 5), (X + s_ * 15.5, Y - 11)], "#74d6cf", 1.5); [b.line([(X + s_ * 15.5, Y - 11), (X + s_ * 15.5 + d, Y - 14.4 + abs(d) * .4)], WHITE, .6, .02) for d in (-2, 0, 2)]
        b.fill(ring(X + s_ * 4.6, Y - 5, 3.5, 3.7), WHITE, .95, gap=.7); b.fill(ring(X + s_ * 4.2, Y - 4.2, 1.2, 1.4), "#22302e", 1., gap=.4); b.line([(X + s_ * 5, Y + 14), (X + s_ * 5.4, Y + 18.5), (X + s_ * 8.4, Y + 19)], "#74d6cf", 1.4)
    b.fill(ring(X, Y + 5.5, 7.4, 4.4), "#3a1f2b", 1., gap=.55); b.line(ring(X, Y + 5.5, 7.6, 4.6), PINK, .8)
    for i in range(5): x = X - 5 + i * 2.5; b.fill([(x - 1.05, Y + 1.9 + .35 * abs(i - 2)), (x + 1.05, Y + 1.9 + .35 * abs(i - 2)), (x, Y + 5.0)], WHITE, 1., gap=.5)
    # And then: cake
    b.dots([(83, 50.5), (83.5, 53.5), (82.5, 56.2)], WHITE, 1.9); cx, cy = 80.5, 66
    b.fill([(cx - 7, cy + 3), (cx + 7, cy + 3), (cx + 7, cy - 3), (cx - 7, cy - 3)], ORANGE, .85); b.fill([(cx - 7.3, cy - 3), (cx + 7.3, cy - 3), (cx + 7.3, cy - 5), (cx - 7.3, cy - 5)], PINK, .95); b.line([(cx - 7.4, cy - 2.6), (cx - 5, cy - 1.4), (cx - 3, cy - 2.6), (cx - .6, cy - 1.2), (cx + 1.8, cy - 2.6), (cx + 4.4, cy - 1.4), (cx + 7.4, cy - 2.6)], PINK, .9); b.line([(cx - 9.4, cy + 3.3), (cx + 9.4, cy + 3.3)], WHITE, .8)
    b.fill(ring(cx, cy - 6.4, 1.5, 1.4), "#ff6a6a", 1., gap=.5)
    h = [(cx + 13.5 + .20 * 16 * np.sin(t) ** 3, cy - 1.5 - .20 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))) for t in np.linspace(0, 2 * np.pi, 30)]; b.fill(h, "#ff7f9f", .9, gap=.7); b.line(h, "#ff7f9f", .7, .04)
    b.jam(60.5, 67.6, 3.1)
    return Image.fromarray((np.clip(b.a, 0, 1) * 255).astype(np.uint8)).resize(AT["board"][2:], Image.LANCZOS)

if __name__ == "__main__":
    sheet = Image.new("RGB", SHEET, "#8a6a4c"); dark.SIZE["catcher"] = AT["catcher"][2:]
    sheet.paste(dark.develop("catcher", os.path.join(sys.argv[1], "catcher.jpg")), AT["catcher"][:2]); sheet.paste(plan(), AT["board"][:2]); sheet.save(OUT, "WEBP", quality=86, method=6); print(OUT, sheet.size, os.path.getsize(OUT) // 1024, "KB")
