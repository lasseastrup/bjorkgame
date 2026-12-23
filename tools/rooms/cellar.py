"""The secret monster cellar: a round cavern under the hill, 28 m across and 13 m high.

Seven homes stand along the back wall like chapels, one for every monster, between roots that
rise to the crown like the ribs of a cathedral. Seen from +z, like the shop."""
import sys
from caves import *
import kit
seed(23)
s = Set("room_cellar", ["glow", "heart", "moon", "hall", "open", "stage", "muffin", "prut", "sol", "horn", "mos", "boble", "fnug", "fnugwarm", "lamp", "tower"])
GLOW = dict(hall=0, heart=1, magic=2, candle=3, muffin=4, prut=5, sol=6, horn=7, mos=8, boble=9, fnug=10, worm=11, crystal=12, shroom=13, fire=14, warm=15, lantern=16, lamp=23, fairy=24, tower=29)
MOSAIC = (0., .5, 4.3); STAGE = (0., -6.45, 2.15, .34); BALC = 2.55; TOWER = (7.2, 5.6)
HALO = []
def halo(x, y, z, g, size=.3, seed=0.): HALO.append([round(float(v), 3) for v in (x, y, z)] + [GLOW[g] if isinstance(g, str) else int(g), round(seed, 3), size])
def solid(x, z, r=None, hx=None, hz=None, yaw=0, y0=-1, y1=1): s.solid(x, z, r, hx, hz, yaw, y0, y1)

# --- Water: from the pool under the waterfall, past the bridge, out through the wall ---------------------
POOL = (9.05, -4.62, 1.86); STREAM = curve([(7.75, 0, -3.35), (6.75, 0, -1.75), (6.25, 0, .15), (6.85, 0, 1.95), (8.75, 0, 3.05), (11.0, 0, 4.05), (13.6, 0, 4.95)], .3); SW = .50
def stream_distance(x, z):
    p = np.stack([np.ravel(x), np.ravel(z)], 1); a, b = STREAM[:-1][:, [0, 2]], STREAM[1:][:, [0, 2]]; d = b - a; t = np.clip(((p[:, None] - a[None]) * d[None]).sum(-1) / (d * d).sum(-1)[None], 0, 1); q = p[:, None] - a[None] - t[..., None] * d[None]; return np.sqrt((q * q).sum(-1)).min(1).reshape(np.shape(x))
def ground(x, z):
    d = stream_distance(x, z); pd = np.hypot(x - POOL[0], z - POOL[1]); return -.34 * smooth(SW + .16, SW - .22, d) + .035 * np.exp(-((d - SW - .22) / .16) ** 2) - .30 * smooth(POOL[2] + .05, POOL[2] - .1, pd)

# --- Shell ----------------------------------------------------------------------------------------------
def wall(th0, th1, ys, step, chunk, bone=None, hole=False):
    th = np.linspace(th0, th1, max(2, int(round((th1 - th0) / step)) + 1)); T, Y = np.meshgrid(th, ys); P = cave(T, Y); m = sheet(P, c=ROCK, kind="cavern", two=False, uv=np.stack([Y, np.radians(T) * R0], -1), deg=80)
    if hole: c = m.v[m.f]; near = (np.hypot(c[..., 0] - WINDOW[0], c[..., 1] - WINDOW[1]) < WINDOW[2] + .06) & (c[..., 2] < 0); k = ~near.any(1); m.f, m.fl = m.f[k], m.fl[k]
    rockcolour(m); return s.add(m, chunk, bone=bone)
CUT = 7.7; low = np.concatenate([[-.45, -.12], np.linspace(.2, CUT, 20)]); wall(-114, 114, low, 1.45, "shell", hole=True); wall(114, 246, np.concatenate([[-.3], np.linspace(.3, CUT, 11)]), 3.6, "shell")
# The lid: one piece round every rib, so that it can open like a flower
order = sorted(PIL); mids = [(order[i] + (order[(i + 1) % len(order)] - order[i]) % 360 / 2) for i in range(len(order))]; high = 13 * np.sin(np.linspace(np.arcsin((CUT / 13) ** (1 / .92)), pi / 2, 10)) ** .92
for i, a in enumerate(order):
    a0 = mids[i - 1] - (360 if i == 0 else 0); a1 = mids[i]; p = cave(a, CUT); s.bone(f"lid{i}", p + [0, .1, 0]); wall(a0, a1, high, 5., "roof", f"lid{i}")
s.meta["lids"] = [round(float(np.radians(a)), 4) for a in order]
# A ring of stones round the skylight, with small stars
for k in range(14):
    a = 2 * pi * k / 14; z = float(cave(0, WINDOW[1])[2]) + .62; m = box(.70, .42, .5, .07, c=vary("#9a8a80", .08, .02), kind="rock").wobble(.02, 4).turn(0, 0, np.degrees(a) - 90); s.add(m, "shell", (WINDOW[0] + cos(a) * 1.72, WINDOW[1] + sin(a) * 1.72, z))
    if k % 2: s.add(cutout(star(.095), .03, .008, c=GOLD, kind="metal"), "shell", (WINDOW[0] + cos(a) * 1.72, WINDOW[1] + sin(a) * 1.72, z + .27))

# --- Floor -----------------------------------------------------------------------------------------------
rim = np.stack([(lambda p: [p[0], p[2]])(cave(t, 0.) * 1.012) for t in np.arange(-180, 180, 4.)]); q = []
for o in (-SW - .55, -SW - .26, -SW - .04, -SW + .22, 0, SW - .22, SW + .04, SW + .26, SW + .55): n = np.gradient(STREAM[:, [0, 2]], axis=0); n = np.stack([-n[:, 1], n[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); q.append(STREAM[:, [0, 2]] + n * o)
q += [np.stack([np.cos(t) * r + POOL[0], np.sin(t) * r + POOL[1]], 1) for r in (POOL[2] - .12, POOL[2] + .04) for t in [np.linspace(0, 2 * pi, 36, endpoint=False)]]; q = np.concatenate(q); q = q[np.hypot(q[:, 0], q[:, 1]) < 13.4]
def keep(p): d = stream_distance(p[:, 0], p[:, 1]); near = np.zeros(len(p), bool); near[len(p) - len(q):] = True; return near | (d > SW + .8) & (np.abs(np.hypot(p[:, 0] - POOL[0], p[:, 1] - POOL[1]) - POOL[2]) > .22) | (np.hypot(p[:, 0], p[:, 1]) > 13)
fl = patch(rim, .56, lambda p, d: ground(p[:, 0], p[:, 1]) + .02 * noise(np.stack([p[:, 0], 0 * d, p[:, 1]], 1), .8, 3.), ROCK, "stone", extra=q, inner=keep, deg=70, ring=False)
fl.color("#9a8577").paint(np.clip(.5 + fbm(fl.v, .4, 31.), 0, 1) * .8, "#7f6e6c").paint(smooth(-.02, -.2, fl.v[:, 1]) * .8, "#5d7f86"); s.add(fl, "floor")

# --- Ribs: huge old roots -----------------------------------------------------------------------------------
for i, a in enumerate(order):
    front = abs(wrapd(a)) > 120; base = wallpoint(a, .0, .25); up = [wallpoint(a + rnd(-1.2, 1.2), y, o) for y, o in ((0, .20), (1.6, .34), (3.4, .42), (5.3, .5), (CUT, .52))]; up[0][1] = -.2; n = 8 if front else 11
    s.add(root(up, [.98, .60, .50, .46, .42], n, .62 if front else .45, vary(BARK, .06, .015)), "roots"); top = [wallpoint(a, y, .52) for y in (CUT, 9.4, 11.0, 12.1)] + [np.array([up[-1][0] * .10, 12.62, up[-1][2] * .10])]; s.add(root(top, [.42, .34, .26, .20, .15], n - 2, .7, vary(BARK, .06, .015)), "roof", bone=f"lid{i}")
    d = polar(a, 1.); side = np.array([-d[2], 0, d[0]]); foot = np.array([up[0][0], 0, up[0][2]])
    for k, (u, l) in enumerate(((-1.25, 1.5), (-.62, 1.25), (.1, 1.0), (.70, 1.35), (1.32, 1.5))): # toes
        if front and k % 2: continue
        e = -d * cos(u) + side * sin(u); s.add(root([foot + e * .30 + [0, .75, 0], foot + e * .78 + [0, .28, 0], foot + e * (l * .75) + [0, .08, 0] + side * rnd(-.12, .12), foot + e * l * 1.12 + [0, -.04, 0]], [.34, .25, .15, .05], 7, .32, vary(BARK, .08, .02)), "roots")
    if not front:
        for sd in (-1, 1): # branches that carry the arches over the homes
            y0 = rnd(3.6, 4.3); aa = a + sd * 15.8; s.add(root([wallpoint(a, y0, .45), wallpoint(a + sd * 3.4, y0 + .85, .62), wallpoint(a + sd * 8.5, 5.75 + rnd(-.1, .1), .72), wallpoint(aa, 6.05, .62)], [.26, .20, .14, .09], 7, .5, vary(BARK, .08, .02)), "roots")
    solid(foot[0], foot[2], r=.92, y1=8)
for th in np.arange(-180, 180, 12.): # and a wall nobody can walk through
    p = polar(th, 14.75); solid(p[0], p[2], hx=1.75, hz=.5, yaw=-th, y1=9)

# --- Mosaic frame, stage ------------------------------------------------------------------------------------
sx, sz, sr, sh = STAGE
top = turned([(sr, 0), (sr, sh)][::-1][:0] + [(sr * t, sh) for t in np.linspace(1, 0, 7)], 40, c="#b9834a", kind="planks", cap=False, grain="x"); top.uv = top.v[:, [0, 2]].copy(); s.add(top, "hall", (sx, 0, sz))
s.add(turned([(sr + .02, sh - .055), (sr + .055, sh - .045), (sr + .055, sh - .008), (sr - .02, sh + .008)], 40, c="#c9563f", kind="paint", par=.7, gloss=.3, cap=False), "hall", (sx, 0, sz))
for k in range(26): a = 2 * pi * k / 26; s.add(box(.40, sh - .05, .035, .008, c=vary(["#3f7a8a", "#e0b04a"][k % 2], .05), kind="paint", par=.8, gloss=.2, base=True), "hall", (sx + sin(a) * (sr - .02), 0, sz + cos(a) * (sr - .02)), yaw=np.degrees(a))
for k in range(9): # shells as footlights
    a = (k - 4) * .27; x, z = sx + sin(a) * (sr + .16), sz + cos(a) * (sr + .16); s.add(shellfish(.17, "#f2d2b8", 7).turn(-68, 0, 0).move(0, .02, .02), "hall", (x, .0, z), yaw=np.degrees(a) + 180); s.add(bulb(.035, GLOW["lantern"] + min(6, k * 7 // 9), 7, 5), "hall", (x - sin(a) * .06, .11, z - cos(a) * .06)); halo(x, .14, z, GLOW["lantern"] + min(6, k * 7 // 9), .28)
s.lamp("stage", (sx, 2.55, sz + .4), 1.1, .16); s.lamp("stage", (sx - 1.6, 2.2, sz), .5, .1); s.lamp("stage", (sx + 1.6, 2.2, sz), .5, .1); s.lamp("stage", (sx, .25, sz + sr + .55), .22, .1)
s.spot("stage", sx, sh, sz + .35)
# seven paper lanterns above it, one for each monster
LANT = ("#f08ab0", "#f0a04a", "#f5cf4e", "#8f6fd8", "#7fc25a", "#4fc4c4", "#a8d8f5"); ln = garland(wallpoint(-17.5, 5.0, .6) + [0, 0, 2.1], wallpoint(17.5, 5.0, .6) + [0, 0, 2.1], .75, 25); s.add(rope(ln, .011, sides=4, step=.5), "hang")
for k in range(7): p = np.array([np.interp((k + .7) / 7.4 * 24, np.arange(25), ln[:, i]) for i in range(3)]); r = .19 + .03 * (k % 2); c = p - [0, r + .16, 0]; s.add(tube([p, c + [0, r * .8, 0]], .004, 3, "#5a4634", "rope", cap=False), "hang"); s.add(paperlamp(r, GLOW["lantern"] + k), "hang", c); halo(*c, GLOW["lantern"] + k, .62)

# --- Slide, ladder ------------------------------------------------------------------------------------------
tx, tz = TOWER; HR = 1.85; path = []
for t in np.linspace(0, 1, 30): a = np.radians(-360 + 450 * t); path.append((tx + cos(a) * HR, 7.35 - 6.05 * t - .35 * smooth(.85, 1, t), tz + sin(a) * HR))
path += [(tx - 1.5, .50, tz + 1.90), (tx - 2.6, .20, tz + 1.75), (tx - 3.35, .13, tz + 1.55)]; path = curve(path, .34); T, _, _ = kit.frames(path, up=(0, 1, 0))
sec = [(-.46, .30), (-.44, .10), (-.30, -.02), (-.10, -.055), (.10, -.055), (.30, -.02), (.44, .10), (.46, .30)]; back = [(.53, .32), (.51, .02), (.32, -.15), (0, -.20), (-.32, -.15), (-.51, .02), (-.53, .32)]
def sweep(pts, c, kind, **o):
    rows = []
    for i, p in enumerate(path): t = T[i]; x = np.cross([0, 1, 0], t); x /= np.linalg.norm(x); y = np.cross(t, x); bank = .16 * smooth(0, .1, i / len(path)) * smooth(1., .88, i / len(path)); x2 = x * cos(bank) + y * sin(bank); y2 = y * cos(bank) - x * sin(bank); rows.append([p + x2 * a + y2 * b for a, b in pts])
    return sheet(rows, c=c, kind=kind, **o)
sl = sweep(sec, "#d8954a", "wood", gloss=.75, par=.55, two=False); mid = sl.v.copy(); sl = sl if sl.n[:, 1].mean() > 0 else sl.flip(); s.add(sl, "tower"); un = sweep(back, "#7a5638", "bark", two=False); un = un if un.n[:, 1].mean() < 0 else un.flip(); s.add(un, "tower")
for sd in (0, -1): s.add(tube([r for r in np.array([[p[0], p[1], p[2]] for p in sl.v[:0]])] or [path[i] + np.cross([0, 1, 0], T[i]) / np.linalg.norm(np.cross([0, 1, 0], T[i])) * (.495 if sd else -.495) + [0, .30 + (-.08 if sd else .08) * smooth(0, .1, i / len(path)) * smooth(1., .88, i / len(path)), 0] for i in range(len(path))], .045, 6, "#c9563f", "paint", gloss=.35, par=.8), "tower")
s.meta["slide"] = [[round(float(v), 3) for v in p + [0, -.03, 0]] for p in path[::2]] + [[round(float(v), 3) for v in path[-1] + [0, -.03, 0]]]
s.add(root([(tx, -.3, tz), (tx + .1, 2, tz - .05), (tx - .06, 4.5, tz + .06), (tx, 7.2, tz), (tx + .05, 9.2, tz), (tx - .1, 11.3, tz - .3)], [.95, .62, .56, .58, .50, .7], 12, .5, "#80603f", moss=.4), "tower"); solid(tx, tz, r=.75, y1=9)
for k in range(7): # brackets grown out of the trunk
    i = int(6 + k * 6.6); p = path[min(i, len(path) - 8)]; c = np.array([tx, p[1] - .55, tz]); d = p - c; d[1] = 0; d /= np.linalg.norm(d); s.add(root([c + d * .40, c + d * 1.0 + [0, .10, 0], p + [0, -.16, 0]], [.16, .11, .09], 6, .4), "tower")
s.add(turned([(0, 7.16), (1.0, 7.16), (1.06, 7.20), (1.06, 7.26), (1.0, 7.30), (0, 7.30)], 22, c="#b9834a", kind="planks", cap=False).size(1, 1, .9), "tower", (tx + 1.72, 0, tz - .95))
a0 = path[0]; s.spot("slideTop", a0[0], a0[1] - .02, a0[2], 0); e = path[-1]; s.spot("slideEnd", e[0] - .55, 0, e[2] - .35, -150); s.spot("arrive", 3.5, 0, 5.2, -148)
lx, lz = 4.62, 4.30; rung = []
for y in np.arange(.28, 11.4, .34): rung.append(tube([(lx - .24, y, lz + .02 * sin(y * 2)), (lx + .24, y + .01, lz + .02 * sin(y * 2))], .021, 6, vary("#c99a5e", .1), "wood"))
s.add(join(rung), "tower"); [s.add(rope([(lx + x, 0, lz), (lx + x * .97, 4, lz + .03), (lx + x, 8, lz - .02), (lx + x, 11.6, lz)], .017, sides=5, step=.6), "tower") for x in (-.22, .22)]; s.spot("ladder", lx - .25, 0, lz + .62, 180)
s.cone("tower", (6.4, 11.2, 5.2), (-.05, -1, .02), 7.0, 62, .3); s.lamp("tower", (5.6, 1.6, 6.6), .25, .1)
for k in (4, 15, 26, 37): p = path[k] + [0, .0, 0]; d = np.array([p[0] - tx, 0, p[2] - tz]); d /= np.linalg.norm(d); q = p + d * .56 + [0, .12, 0]; s.add(jarlamp(GLOW["tower"]), "tower", q - [0, .02, 0]); halo(q[0], q[1] + .08, q[2], "tower", .34); s.lamp("tower", q + [0, .1, 0], .10, .04)

# --- Balcony with a niche behind which something warm is beating --------------------------------------------
edge = [(x, -9.62 - .10 * abs(x) ** 1.7 + .12 * sin(x * 2.3)) for x in np.linspace(-3.45, 3.45, 19)]; poly = [(x, z) for x, z in edge] + [(q[0], q[2]) for q in (cave(t, BALC) * 1.01 for t in np.linspace(14.5, -14.5, 14))]
bt = patch(poly, .42, lambda p, d: BALC + .015 * noise(np.stack([p[:, 0], 0 * d, p[:, 1]], 1), 1.2, 7.), ROCK, "stone", deg=60, ring=False); bt.color("#8c7a80").paint(np.clip(.5 + fbm(bt.v, .6, 41.), 0, 1) * .7, "#746680"); s.add(bt, "balcony")
rows = []
for y, o in ((BALC, 0.), (BALC - .10, .10), (BALC - .42, .06), (BALC - .62, -.35), (BALC - .70, -1.1), (BALC - .72, -2.6)): rows.append([(x * (1 + o * .02), y + .05 * noise(np.array([[x, y, 0.]]), 1.5, 3.)[0] * (o != 0), z + o + .10 * noise(np.array([[x, y * 2, 1.]]), 1.1, 8.)[0] * (o != 0)) for x, z in edge])
s.add(rockcolour(sheet(np.array(rows)[::-1], c=ROCK, kind="rock", two=False, deg=60), moss=.9), "balcony")
for sg in (-1, 1): m = boulder((.95, 1.45, .85), 420, sd=3 + sg); s.add(m, "balcony", (sg * 2.95, 1.25, -10.75)); solid(sg * 2.95, -10.6, r=.85, y1=BALC - .3)
hz = -11.9; hy = np.linspace(-.1, 2.05, 9); hx_ = np.linspace(-2.5, 2.5, 19); H = [[(x, y, hz - .55 * (1 - (x / 2.6) ** 2) + .35 * exp(-(x * x + (y - 1.0) ** 2 * 1.4) / .9)) for x in hx_] for y in hy]; s.add(sheet(H, c="#c9603a", kind="plain", two=False), "heart"); solid(0, -11.2, hx=2.6, hz=.4, y1=BALC - .4)
for k in range(9): a = -1.25 + k * .31; s.add(root([(2.5 * sin(a), -.05, hz + .15), (1.5 * sin(a) + rnd(-.2, .2), .8, hz + .10), (1.2 * sin(a * 1.4), 1.5, hz + .02), (2.0 * sin(a), 2.2, hz + .2)], [.12, .07, .06, .11], 6, .35, "#4f3a30", moss=0), "balcony")
s.pane("heart", (0, 1.0, hz + .25), (0, .12, 1), (1.7, 0, 0), (0, .85, 0), 4 * 1.7 * .85 / pi * 3.2); s.meta["heart"] = [0, 1.05, hz]
ST = []; stairs = curve([(-3.12, 0, -5.75), (-3.18, 0, -7.4), (-2.95, 0, -8.8), (-2.42, 0, -10.05)], .02); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(stairs, axis=0), axis=1))]); n = 14
for k in range(n): # steps
    u = (k + .5) / n * L[-1]; p = np.array([np.interp(u, L, stairs[:, i]) for i in range(3)]); d = np.array([np.interp(u + .05, L, stairs[:, i]) for i in range(3)]) - p; yaw = np.degrees(np.arctan2(d[0], d[2])); y = BALC * (k + 1) / (n + 0.); h = .26 if k > 1 else y; m = box(1.12, h, L[-1] / n + .10, .035, (3, 1, 1), c=vary("#a08c80", .07, .015), kind="stone", base=True).wobble(.012, 5); s.add(m, "balcony", (p[0], y - h, p[2]), yaw=yaw); ST.append([round(float(v), 3) for v in (p[0], p[2], y)])
s.meta["stairs"] = ST; m = root([stairs[0] + [-.62, -.1, 0], stairs[len(stairs) // 3] + [-.62, .75, 0], stairs[2 * len(stairs) // 3] + [-.60, 1.5, .1], stairs[-1] + [-.55, 2.35, .2]], [.12, .22, .24, .3], 8, .4); s.add(m, "balcony")
rail = [(x, BALC, z - .16) for x, z in edge[5:]]; s.add(root([(x, BALC + .46 + .05 * sin(i * 2.), z) for i, (x, _, z) in enumerate(rail[::2])], [.06, .05, .06], 6, .4, moss=.4), "balcony"); [s.add(root([(x, BALC - .05, z), (x + rnd(-.08, .08), BALC + .25, z + .03), (x + rnd(-.1, .1), BALC + .47, z)], [.05, .035, .04], 5, .25, moss=.3), "balcony") for x, _, z in rail]
for i in range(3, len(edge) - 1): x, z = edge[i]; (i > 4) and solid(x, z - .05, hx=.22, hz=.07, y0=BALC - .2, y1=BALC + .5)
s.meta["balcony"] = [[round(float(v), 3) for v in q] for q in poly]

# --- Light that is always there -----------------------------------------------------------------------------
s.pane("moon", (WINDOW[0], WINDOW[1], -14.6), (0, -.25, 1), (1.4, 0, 0), (0, 1.4, 0), 4 * 1.4 * 1.4 / pi * 3.2); s.pane("open", (0, 11.5, 0), (0, -1, 0), (7, 0, 0), (0, 0, 7), 4 * 49 / pi * 3.2)
THREADS = [] # glow-worms: silk threads with drops of light
for n, a in HOME.items():
    for k in range(16): t = a + rnd(-13, 13); y = 6.2 + rnd(-.5, .7); p = wallpoint(t, min(y, 7.4), rnd(.5, 1.6)); THREADS.append([*p, rnd(.7, 2.0)])
for k in range(110): t = rnd(-180, 180); y = rnd(8.0, 12.6); p = wallpoint(t, y, .1); THREADS.append([*p, rnd(.6, 2.4)])
s.meta["threads"] = [[round(float(v), 2) for v in q] for q in THREADS]
for a in list(HOME.values()) + [130, 165, -130, -165]: p = wallpoint(a, 5.6, 1.5); s.lamp("glow", p, .55, .25)
for x, z in ((0, 2), (-5, -3), (5, -3)): s.lamp("glow", (x, 9.4, z), .9, .4)
s.pane("glow", (POOL[0], .2, POOL[1]), (0, 1, 0), (1.2, 0, 0), (0, 0, 1.2), 1.0)
for k in range(4, len(STREAM) - 4, 7): s.lamp("glow", STREAM[k] + [0, .12, 0], .05, .12)
if __name__ == "__main__":
    q = "-q" in sys.argv; s.probes(np.linspace(-12, 12, 13), np.linspace(-12, 12, 13)); s.meta["halos"] = HALO
    s.bake(spp=4 if q else 16, bounces=3 if q else 4, per=2 if q else 4).write(f"{ROOT}/public/models/room_cellar.mdl")
