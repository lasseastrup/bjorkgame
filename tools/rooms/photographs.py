"""Mormor's three old photographs: public/tex/old_photos.webp (one sheet, see AT).

    node tools/rooms/photographs.mjs /tmp/shots      takes the pictures inside the game itself
    python3 tools/rooms/photographs.py /tmp/shots    develops them: sepia, tinted by hand, worn at the edges

The boy's shadow has horns, and the hill sleeps. Nobody in the family has ever noticed. Two of the pictures
exist twice, the second time a moment later: the shadow waves, and the hill peeks. The game fades between them."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "tex", "old_photos.webp"))
H = 512
SIZE = {"house": (640, H), "boy": (384, H), "hill": (704, H)}
AT = {"house": (0, 0), "boy": (640, 0), "hill": (1024, 0), "boy2": (640, H), "hill2": (1024, H)}; SHEET = (1728, 2 * H)  # src/world/oldphotos.js knows the same numbers
R = np.random.default_rng(1962)
Z = 2  # developed larger, then reduced

def noise(w, h, cell):
    a = R.random((h // cell + 3, w // cell + 3)).astype(np.float32); im = Image.fromarray((a * 255).astype(np.uint8)).resize(((w // cell + 3) * cell, (h // cell + 3) * cell), Image.BICUBIC)
    return np.asarray(im, np.float32)[:h, :w] / 255
def mask(size, draw, blur):
    m = Image.new("L", size, 0); draw(ImageDraw.Draw(m)); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)), np.float32)[..., None] / 255
def curve(points, n=26):
    """A soft line through the points (Catmull-Rom)."""
    p = np.array(points, float); P = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]; t = (np.arange(n) / n)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-1:]])
def horn(d, points, r0, k):
    """A bent horn that ends in a point."""
    q = curve(points); n = len(q)
    for i, (x, y) in enumerate(q): r = r0 * (1 - i / (n - 1)) ** .8 + .004; d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)

def shadow(w, h, wave):
    """The one who stood behind the photographer. Coordinates: 1 = the width of the picture."""
    k = w
    def draw(d):
        blob = lambda x, y, rx, ry: d.ellipse([(x - rx) * k, (y - ry) * k, (x + rx) * k, (y + ry) * k], fill=255)
        poly = lambda pts: d.polygon([(x * k, y * k) for x, y in curve(pts + pts[:1], 14)], fill=255)
        X, Y = .640, .585
        blob(X, Y, .158, .132); blob(X - .085, Y + .052, .092, .080); blob(X + .085, Y + .052, .092, .080); blob(X, Y + .085, .115, .066)  # a round head with cheeks
        for i in range(5): blob(X - .035 + .018 * i, Y - .128 - .012 * (i % 2), .020, .026)  # a tuft
        for s in (-1, 1):
            poly([(X + s * .105, Y - .085), (X + s * .165, Y - .130), (X + s * .212, Y - .128), (X + s * .190, Y - .070), (X + s * .150, Y - .010)])  # ears
            horn(d, [(X + s * .072, Y - .095), (X + s * .080, Y - .170), (X + s * .122, Y - .222), (X + s * .172, Y - .222), (X + s * .190, Y - .190)], .036, k)
        poly([(X - .09, Y + .10), (X - .165, Y + .24), (X - .205, Y + .44), (X - .20, Y + .66), (X + .215, Y + .66), (X + .215, Y + .44), (X + .165, Y + .24), (X + .09, Y + .10)])  # a soft body
        t = np.radians(-4 if wave else -38); ex, ey = X - .205, Y + .205; px, py = ex + np.sin(t) * .185, ey - np.cos(t) * .185  # and a paw that waves
        for x, y in curve([(X - .115, Y + .245), (ex, ey), ((ex + px) / 2 - .012, (ey + py) / 2), (px, py)], 16): blob(x, y, .048, .048)
        blob(px, py, .062, .056)
        for i in (-.6, 0, .6): blob(px + np.sin(t + i) * .064, py - np.cos(t + i) * .056, .025, .026)
        d.polygon([(a * k, b * k) for a, b in ((X + .12, Y + .22), (X + .262, Y + .085), (X + .252, Y + .175), (X + .300, Y + .205), (X + .238, Y + .36))], fill=255)  # the tip of a folded wing
    return mask((w, h), draw, w * .006)

def develop(name, src, edit=None, tint=.36):
    global R
    R = np.random.default_rng(1962 + len(name))  # the same wear on both prints
    w, h = [v * Z for v in SIZE[name]]; im = Image.open(src).convert("RGB"); k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k) + 1, round(im.height * k) + 1), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2; im = im.crop((x, y, x + w, y + h)); a = np.asarray(im, np.float32) / 255
    if edit: a = edit(a, w, h)
    soft = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1 * Z)), np.float32) / 255; a = a * .45 + soft * .55
    # Black and white film sees blue skies pale and red dark
    g = (a @ np.array([.34, .46, .20], np.float32))[..., None]; g = np.clip((g - .03) / .87, 0, 1); g = g * g * (3 - 2 * g) * .35 + g * .65
    dark, mid, light = [np.array(c, np.float32) / 255 for c in ((58, 40, 30), (168, 128, 92), (246, 232, 204))]
    sepia = np.where(g < .5, dark + (mid - dark) * g * 2, mid + (light - mid) * (g - .5) * 2)
    # Tinted with a brush and thin colours, a little beside the lines
    wash = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2 * Z)), np.float32) / 255; wash = np.roll(wash, (2 * Z, -2 * Z), (0, 1)); y0 = (wash @ np.array([.3, .59, .11], np.float32))[..., None]
    hue = wash - y0; strong = np.clip(np.linalg.norm(hue, axis=2, keepdims=True) * 2.2, 0, 1); o = sepia + hue * tint * (.55 + .9 * strong)
    # Light has eaten the edges, damp has left clouds, and there is grain
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u, v = xx / w * 2 - 1, yy / h * 2 - 1; e = np.clip((np.maximum(np.abs(u), np.abs(v)) - .72) / .28, 0, 1)[..., None]
    o = o * (1 - .10 * e) + light * .17 * e ** 1.5; o *= 1 - .20 * np.clip(u ** 2 + v ** 2 - .7, 0, 1)[..., None]; o += (noise(w, h, 90)[..., None] - .5) * .07 * light; o += (R.normal(0, 1, (h // Z, w // Z)).astype(np.float32).repeat(Z, 0).repeat(Z, 1)[..., None]) * .021
    q = 5 * Z; p = Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).crop((q, q, w - q, h - q)).resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(p, "RGBA")
    for _ in range(9): x, y, l, t = R.uniform(0, w), R.uniform(0, h), R.uniform(8, 60) * Z, R.uniform(-.4, .4) + np.pi / 2 * R.integers(0, 2); d.line([(x, y), (x + np.cos(t) * l, y + np.sin(t) * l)], fill=(255, 246, 224, int(R.uniform(40, 90))), width=1)
    for _ in range(26): x, y, r = R.uniform(0, w), R.uniform(0, h), R.uniform(.5, 1.6) * Z; d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 246, 224, int(R.uniform(50, 130))))
    cx = {"house": (0, 0), "boy": (w, h), "hill": (w, 0), "catcher": (w, h)}[name]; s = 46 * Z; sx, sy = (1 if cx[0] == 0 else -1), (1 if cx[1] == 0 else -1)  # one corner was folded once
    d.line([(cx[0] + sx * s, cx[1]), (cx[0], cx[1] + sy * s * .8)], fill=(255, 248, 230, 150), width=Z); d.line([(cx[0] + sx * (s + 2 * Z), cx[1]), (cx[0], cx[1] + sy * (s * .8 + 2 * Z))], fill=(60, 40, 30, 70), width=Z)
    return p.resize(SIZE[name], Image.LANCZOS)

def horned(a, w, h, wave=False):
    m = shadow(w, h, wave); q = mask((w, h), lambda d: d.polygon([(0, .27 * h), (.335 * w, 0), (.38 * w, 0), (.888 * w, .315 * h), (.888 * w, .855 * h), (.0 * w, .855 * h)], fill=255), 1.5 * Z)
    boy = mask((w, h), lambda d: (d.ellipse([.075 * w, .54 * h, .35 * w, .73 * h], fill=255), d.rectangle([0, .66 * h, .36 * w, h], fill=255)), 4 * Z); m = m * q * (1 - boy)
    return a * (1 - m) + a * np.array([.40, .37, .44], np.float32) * m
EYES = ((.145, .575, .318, .592, .085), (.560, .548, .738, .520, .085))
def asleep(a, w, h, peek=False):
    """Two hollows in the turf that look like closed eyes when the sun is low. When he peeks, one of them opens."""
    def lids(d):
        for x0, y0, x2, y2, sag in EYES[:1] if peek else EYES:
            t = np.linspace(0, 1, 90); q = np.stack([(x0 + (x2 - x0) * t) * w, (y0 + (y2 - y0) * t + sag * np.sin(np.pi * t) ** .8) * h], 1)
            for i, (x, y) in enumerate(q): r = (2.2 + 4.2 * np.sin(np.pi * i / (len(q) - 1))) * Z; d.ellipse([x - r, y - r, x + r, y + r], fill=255)
            for i in range(12, len(q) - 8, 13): x, y = q[i]; t = (i / len(q) - .5) * 1.5; d.line([(x, y), (x + np.sin(t) * 15 * Z, y + np.cos(t) * 15 * Z)], fill=225, width=int(2.6 * Z))
    m = mask((w, h), lids, 1.5 * Z); lit = np.roll(m, (-6 * Z, 0), (0, 1)) * (1 - m); rough = .72 + .28 * noise(w, h, 7 * Z)[..., None]
    a = np.clip(a * (1 - m * .60 * rough) + lit * .07, 0, 1)
    if peek:
        x0, y0, x2, y2, sag = EYES[1]; cx, cy, rx, ry = (x0 + x2) / 2 * w, ((y0 + y2) / 2 + .030) * h, (x2 - x0) * .47 * w, .082 * h; tilt = -.09
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u, v = (xx - cx) / rx, (yy - cy - (xx - cx) * tilt) / ry; soft = lambda e, k=.05: np.clip(e / k + .5, 0, 1)[..., None]
        lid = -.26 + .26 * u * u; inside = soft(1 - np.hypot(u, v), .07) * soft(v - lid, .07); ix, iy = -.06, .20; r = np.hypot((u - ix) * rx, (v - iy) * ry) / ry
        white, iris, black = [np.array(c, np.float32) for c in ((.93, .90, .80), (.80, .70, .16), (.07, .06, .07))]; e = white * (1 - .30 * soft(.35 - (v - lid), .7)); e = e + (iris * (.75 + .45 * soft(v - .1, .9)) - e) * soft(.74 - r); e = e + (black - e) * soft(.76 - r) * soft(r - .66)
        e = e + (black - e) * soft(.40 - r); e = e + (1 - e) * soft(.13 - np.hypot((u - ix + .10) * rx, (v - iy + .30) * ry) / ry)
        rim = soft(1.13 - np.hypot(u, v), .12) * soft(v - lid + .16, .10); a = a * (1 - .62 * rim * (1 - inside)); a = a + (e - a) * inside
    return a

if __name__ == "__main__":
    src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else OUT; sheet = Image.new("RGB", SHEET, "#8a6a4c")
    prints = {"house": None, "boy": horned, "hill": asleep, "boy2": lambda *q: horned(*q, True), "hill2": lambda *q: asleep(*q, True)}
    for name, edit in prints.items(): base = name.rstrip("2"); sheet.paste(develop(base, os.path.join(src, base + ".jpg"), edit), AT[name])
    sheet.save(out, "WEBP", quality=82, method=6); print(out, sheet.size, os.path.getsize(out) // 1024, "KB")
