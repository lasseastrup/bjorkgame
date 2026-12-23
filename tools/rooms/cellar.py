"""The secret monster cellar: a round cavern under the hill, 28 m across and 13 m high.

Seven homes (homes.py) stand along the back wall like chapels, one for every monster, between
roots that rise to the crown like the ribs of a cathedral. Seen from +z, like the shop.
  python -B tools/rooms/cellar.py [-q]   (-q: quick light)"""
import sys
from homes import *
import kit
seed(23)
s = Set("room_cellar", ["glow", "heart", "moon", "hall", "open", "stage", "muffin", "prut", "sol", "horn", "mos", "boble", "fnug", "fnugwarm", "lamp", "tower"])
s.DARK, s.STEP = .12, .001
GLOW = dict(hall=0, heart=1, front=2, candle=3, muffin=4, prut=5, sol=6, horn=7, mos=8, boble=9, fnug=10, worm=11, crystal=12, shroom=13, fire=14, warm=15, lantern=16, lamp=23, fairy=24, tower=29, wheel=30)
MOSAIC = (0., .5, 4.3); STAGE = (0., -6.45, 2.15, .34); BALC = 2.55; TOWER = (8.3, 6.3); LAMP = (-4.3, 4.2); TABLE = (-3.05, 6.05)
HALO, XHALO = [], []
def halo(x, y, z, g, size=.3, seed=0., to=None): (HALO if to is None else to).append([round(float(v), 3) for v in (x, y, z)] + [GLOW[g] if isinstance(g, str) else int(g), round(float(seed), 3), round(float(size), 2)])
def solid(x, z, r=None, hx=None, hz=None, yaw=0, y0=-1, y1=1): s.solid(x, z, r, hx, hz, yaw, y0, y1)
protos(s); s.proto("sunflower", sunflower()); s.proto("lily", lily(.16)); s.proto("lilyF", lily(.16, flower="#e8a0c0")); s.proto("ice", crystals(7, .6, .09, ("#a8d8f0", "#c8e8f8")))
for q in ("ice",): s.protos[q].p[:] = 1

# --- Water: from the pool under the waterfall, past the bridge, out through the wall ---------------------
POOL = (9.05, -4.62, 1.86); STREAM = curve([(7.62, 0, -3.18), (6.75, 0, -1.75), (6.25, 0, .15), (6.75, 0, 1.85), (8.75, 0, 2.95), (11.0, 0, 3.75), (13.6, 0, 4.55)], .3); SW = .50
def stream_distance(x, z):
    p = np.stack([np.ravel(x), np.ravel(z)], 1); a, b = STREAM[:-1][:, [0, 2]], STREAM[1:][:, [0, 2]]; d = b - a; t = np.clip(((p[:, None] - a[None]) * d[None]).sum(-1) / (d * d).sum(-1)[None], 0, 1); q = p[:, None] - a[None] - t[..., None] * d[None]; return np.sqrt((q * q).sum(-1)).min(1).reshape(np.shape(x))
def ground(x, z):
    d = stream_distance(x, z); pd = np.hypot(x - POOL[0], z - POOL[1]); return -.34 * smooth(SW + .16, SW - .22, d) + .035 * np.exp(-((d - SW - .22) / .16) ** 2) - .30 * smooth(POOL[2] + .05, POOL[2] - .1, pd)
s.meta["stream"] = [[round(float(p[0]), 2), round(float(p[2]), 2)] for p in (STREAM[::3] if len(STREAM) % 3 == 1 else np.concatenate([STREAM[::3], STREAM[-1:]]))]; s.meta["pool"] = POOL # never the same point twice
def water(m, at=(0, 0, 0), yaw=0, bone=None): return s.add(m, "water", at, yaw=yaw, ghost=True, bone=bone)
def ribbon(path, wide, par, y=None):
    """A band of water along a path; u runs along it, v across."""
    path = np.array(path, float); t = np.gradient(path, axis=0); n = np.stack([-t[:, 2], 0 * t[:, 0], t[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); w = np.broadcast_to(np.asarray(wide, float), (len(path),)); o = np.linspace(-1, 1, 5)
    m = sheet(path[:, None] + n[:, None] * (o[None, :, None] * w[:, None, None] * .5), c="#2f7f8a", kind="plain", par=par / 255, two=False, uv=np.stack(np.broadcast_arrays(L[:, None], o[None] * .5), -1)); return m if m.n[:, 1].mean() > 0 or par == 2 else m.flip()
e = STREAM[1] - STREAM[0]; e /= np.linalg.norm(e); W = np.array([STREAM[0] + e * t + [0, y, 0] for t, y in ((-.46, .239), (-.24, .239), (-.06, .234), (.06, .19), (.15, .08), (.22, -.05), (.32, -.105))] + [p + [0, -.105, 0] for p in STREAM[2:]])
water(ribbon(W, [.80, .80, .80, .82, .88, .98, 1.10] + [1.22] * len(STREAM[2:]), 0)) # over the edge of the pool and away
d = np.array([sin(np.radians(HOME["boble"])), 0, -cos(np.radians(HOME["boble"]))]); side = np.array([-d[2], 0, d[0]]); fall = curve([d * r + [0, y, 0] for r, y in ((13.7, 5.22), (13.0, 5.20), (12.42, 5.02), (12.02, 4.2), (11.80, 2.9), (11.68, 1.5), (11.62, .20))], .34); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fall, axis=0), axis=1))]); v = np.linspace(-1, 1, 7)
for k, (w0, w1, off) in enumerate(((.50, .68, 0.), (.34, .52, .13))): w = np.linspace(w0, w1, len(fall))[:, None]; G = fall[:, None] + side * (v[None, :, None] * w[..., None]) - d * (off * smooth(0, .3, L / L[-1])[:, None, None] + .10 * (1 - v[None, :, None] ** 2)); water(sheet(G, c="#8fd0e0", kind="plain", par=2 / 255, two=True, uv=np.stack(np.broadcast_arrays(L[:, None] + k * 3.3, v[None] * w), -1)))
for x, y, r in ((-.78, 5.05, .55), (.80, 5.12, .5), (0., 4.72, .62), (-.45, 4.3, .4), (.5, 4.35, .42)): p = d * 13.15 + side * x + [0, y, 0]; s.add(boulder((r, r * .72, r * 1.1), 110, moss=1.), "hall", p)
s.meta["fall"] = [round(float(v), 3) for v in fall[-1]]

# --- Shell ----------------------------------------------------------------------------------------------
def wall(th0, th1, ys, step, chunk, bone=None, hole=False):
    th = np.linspace(th0, th1, max(2, int(round((th1 - th0) / step)) + 1)); T, Y = np.meshgrid(th, ys); P = cave(T, Y); m = sheet(P, c=ROCK, kind="cavern", two=False, uv=np.stack([Y, np.radians(T) * R0], -1), deg=80)
    if hole: c = m.v[m.f]; near = (np.hypot(c[..., 0] - WINDOW[0], c[..., 1] - WINDOW[1]) < WINDOW[2] + .06) & (c[..., 2] < 0); k = ~near.any(1); m.f, m.fl = m.f[k], m.fl[k]
    rockcolour(m); return s.add(m, chunk, bone=bone)
CUT = 7.7; low = np.concatenate([[-.45, -.12], np.linspace(.2, CUT, 17)]); wall(-114, 114, low, 1.75, "hall", hole=True); wall(114, 246, np.concatenate([[-.3], np.linspace(.3, CUT, 10)]), 4.1, "hall")
# The lid: one piece round every rib, so that it can open like a flower
order = sorted(PIL); mids = [(order[i] + (order[(i + 1) % len(order)] - order[i]) % 360 / 2) for i in range(len(order))]; high = 13 * np.sin(np.linspace(np.arcsin((CUT / 13) ** (1 / .92)), pi / 2, 9)) ** .92
for i, a in enumerate(order):
    a0 = mids[i - 1] - (360 if i == 0 else 0); a1 = mids[i]; p = cave(a, CUT); s.bone(f"lid{i}", p + [0, .1, 0]); wall(a0, a1, high, 5.4, "roof", f"lid{i}")
s.meta["lids"] = [round(float(np.radians(a)), 4) for a in order]
# The rock runs in to the skylight like a funnel; a ring of stones round it, with small stars
a = np.linspace(0, 2 * pi, 33); z0 = float(cave(0, WINDOW[1])[2])
def rim(r, off, z=None): p = np.array([wallpoint(np.degrees(np.arcsin(cos(t) * r / 14.4)), WINDOW[1] + sin(t) * r, off) for t in a]); return np.stack([np.cos(a) * r, WINDOW[1] + np.sin(a) * r, p[:, 2] if z is None else 0 * a + z], 1)
m = sheet(np.stack([rim(2.75, -.10), rim(2.30, .16), rim(1.92, 0, z0 + .52), rim(1.60, 0, z0 + .46), rim(1.56, 0, z0 - .5)]), c=ROCK, kind="cavern", two=False, deg=80); s.add(rockcolour(m if m.n[len(a) + 4, 2] > 0 else m.flip()), "hall")
for k in range(14):
    a = 2 * pi * k / 14; z = float(cave(0, WINDOW[1])[2]) + .62; m = box(.70, .42, .5, .07, c=vary("#9a8a80", .08, .02), kind="rock").wobble(.02, 4).turn(0, 0, np.degrees(a) - 90); s.add(m, "hall", (WINDOW[0] + cos(a) * 1.72, WINDOW[1] + sin(a) * 1.72, z))
    if k % 2: s.add(cutout(star(.095), .03, .008, c="#d9a83c", kind="paint", gloss=.2), "hall", (WINDOW[0] + cos(a) * 1.72, WINDOW[1] + sin(a) * 1.72, z + .27))

# --- Floor -----------------------------------------------------------------------------------------------
rim = np.stack([(lambda p: [p[0], p[2]])(cave(t, 0.) * 1.012) for t in np.arange(-180, 180, 4.)]); q = []
for o in (-SW - .55, -SW - .26, -SW - .04, -SW + .22, 0, SW - .22, SW + .04, SW + .26, SW + .55): n = np.gradient(STREAM[:, [0, 2]], axis=0); n = np.stack([-n[:, 1], n[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); q.append(STREAM[:, [0, 2]] + n * o)
q += [np.stack([np.cos(t) * r + POOL[0], np.sin(t) * r + POOL[1]], 1) for r in (POOL[2] - .12, POOL[2] + .04) for t in [np.linspace(0, 2 * pi, 36, endpoint=False)]]; q = np.concatenate(q); q = q[np.hypot(q[:, 0], q[:, 1]) < 13.4]
def keep(p): d = stream_distance(p[:, 0], p[:, 1]); near = np.zeros(len(p), bool); near[len(p) - len(q):] = True; return near | (d > SW + .8) & (np.abs(np.hypot(p[:, 0] - POOL[0], p[:, 1] - POOL[1]) - POOL[2]) > .22) | (np.hypot(p[:, 0], p[:, 1]) > 13)
fl = patch(rim, .62, lambda p, d: ground(p[:, 0], p[:, 1]) + .02 * noise(np.stack([p[:, 0], 0 * d, p[:, 1]], 1), .8, 3.) * smooth(4.4, 5.2, np.hypot(p[:, 0] - MOSAIC[0], p[:, 1] - MOSAIC[1])), ROCK, "stone", extra=q, inner=keep, deg=70, ring=False)
fl.color("#9a8577").paint(np.clip(.5 + fbm(fl.v, .4, 31.), 0, 1) * .8, "#7f6e6c").paint(smooth(-.02, -.2, fl.v[:, 1]) * .8, "#5d7f86"); s.add(fl, "floor")

# --- Ribs: huge old roots -----------------------------------------------------------------------------------
for i, a in enumerate(order):
    front = abs(wrapd(a)) > 120; base = wallpoint(a, .0, .25); up = [wallpoint(a + rnd(-1.2, 1.2), y, o) for y, o in ((0, .20), (1.6, .34), (3.4, .42), (5.3, .5), (CUT, .52))]; up[0][1] = -.2; n = 7 if front else 10; part = "front" if front else "hall" # what stands in front is only there when the lens is inside
    s.add(root(up, [.98, .60, .50, .46, .42], n, .75 if front else .55, vary(BARK, .06, .015)), part); top = [wallpoint(a, y, .52) for y in (CUT, 9.4, 11.0, 12.1)] + [np.array([up[-1][0] * .10, 12.62, up[-1][2] * .10])]; s.add(root(top, [.42, .34, .26, .20, .15], n - 2, .8, vary(BARK, .06, .015)), "roof", bone=f"lid{i}")
    d = polar(a, 1.); side = np.array([-d[2], 0, d[0]]); foot = np.array([up[0][0], 0, up[0][2]])
    for k, (u, l) in enumerate(((-1.25, 1.5), (-.62, 1.25), (.1, 1.0), (.70, 1.35), (1.32, 1.5))): # toes
        if front and k % 2: continue
        e = -d * cos(u) + side * sin(u); s.add(root([foot + e * .30 + [0, .75, 0], foot + e * .78 + [0, .28, 0], foot + e * (l * .75) + [0, .08, 0] + side * rnd(-.12, .12), foot + e * l * 1.12 + [0, -.04, 0]], [.34, .25, .15, .05], 6, .36, vary(BARK, .08, .02)), part)
    if not front:
        for sd in (-1, 1): # branches that carry the arches over the homes
            y0 = rnd(3.6, 4.3); aa = a + sd * 15.8; up_ = 1.55 if abs(aa) < 5 else 0. # higher over the skylight
            s.add(root([wallpoint(a, y0 + up_, .45), wallpoint(a + sd * 3.4, y0 + .85 + up_ * 1.1, .62), wallpoint(a + sd * 8.5, 5.75 + up_ + rnd(-.1, .1), .72), wallpoint(aa, 6.05 + up_ * 1.02, .62)], [.26, .20, .14, .09], 6, .55, vary(BARK, .08, .02)), "hall")
    solid(foot[0], foot[2], r=.92, y1=8)
for th in np.arange(-180, 180, 12.): # and a wall nobody can walk through
    p = polar(th, 14.75); solid(p[0], p[2], hx=1.75, hz=.5, yaw=-th, y1=9)
# Whose cellar is this? High over the homes, two big eyes are closed.
for sg in (-1, 1):
    c = sg * 25.; t = np.linspace(-1, 1, 15); lid = lambda u, dy=0., o=.35: wallpoint(c + u * 7.0, 7.15 - .62 * (1 - u * u) + dy, o); s.add(root([lid(u) for u in t[::2]], [.05, .10, .13, .14, .13, .12, .10, .05], 6, .4, "#5e4334", moss=.2), "hall")
    s.add(sheet([[lid(u, -.03 - .08 * (1 - u * u), .30) for u in t], [lid(u, .10, .28) for u in t]], c="#ff9a5a", kind="glow", par=GLOW["heart"] / 255, two=True, flags=GHOST | NOCAST), "hall")
    for k in range(7): u = -.86 + k * .287; p = lid(u, -.05, .42); q = lid(u * 1.18, -.60 + .12 * abs(u), .62); s.add(root([p, (p + q) / 2 + [0, -.06, 0], q], [.045, .035, .015], 5, .3, "#5e4334", moss=0), "hall")

# --- Stage ----------------------------------------------------------------------------------------------------
sx, sz, sr, sh = STAGE
top = turned([(sr * t, sh) for t in np.linspace(1, 0, 6)], 36, c="#b9834a", kind="planks", cap=False, grain="x"); top.uv = top.v[:, [0, 2]].copy(); s.add(top, "hall", (sx, 0, sz))
s.add(turned([(sr + .02, sh - .055), (sr + .055, sh - .045), (sr + .055, sh - .008), (sr - .02, sh + .008)], 36, c="#c9563f", kind="paint", par=.7, gloss=.3, cap=False), "hall", (sx, 0, sz))
for k in range(26): a = 2 * pi * k / 26; s.add(box(.52, sh - .05, .035, .008, c=vary(["#3f7a8a", "#e0b04a"][k % 2], .05), kind="paint", par=.8, gloss=.2, base=True), "hall", (sx + sin(a) * (sr - .02), 0, sz + cos(a) * (sr - .02)), yaw=np.degrees(a))
for k in range(9): # shells as footlights
    a = (k - 4) * .27; g = GLOW["lantern"] + min(6, k * 7 // 9); x, z = sx + sin(a) * (sr + .16), sz + cos(a) * (sr + .16); s.add(shellfish(.17, "#f2d2b8", 5).turn(-68, 0, 0).move(0, .02, .02), "hall", (x, .0, z), yaw=np.degrees(a) + 180); s.add(bulb(.035, g, 6, 4), "hall", (x - sin(a) * .06, .11, z - cos(a) * .06)); halo(x, .14, z, g, .28)
s.lamp("stage", (sx, 2.55, sz + .4), 1.1, .16); s.lamp("stage", (sx - 1.6, 2.2, sz), .5, .1); s.lamp("stage", (sx + 1.6, 2.2, sz), .5, .1); s.lamp("stage", (sx, .25, sz + sr + .55), .22, .1)
s.spot("stage", sx, sh, sz + .35); s.meta["stage"] = STAGE
# seven paper lanterns on a line between two bent roots, one for each monster
for sg in (-1, 1): s.add(root([(sx + sg * 2.62, -.2, sz + .15), (sx + sg * 2.80, 1.1, sz + .05), (sx + sg * 2.72, 2.2, sz), (sx + sg * 2.34, 2.98, sz + .05), (sx + sg * 2.05, 3.05, sz + .08)], [.20, .11, .09, .07, .04], 7, .4, moss=.5), "hall"); solid(sx + sg * 2.70, sz + .1, r=.16, y1=3)
ln = garland((sx - 2.36, 2.94, sz + .05), (sx + 2.36, 2.94, sz + .05), .30, 25); s.add(rope(ln, .011, sides=4, step=.4), "hall")
for k in range(7): p = np.array([np.interp((k + .5) / 7 * 24, np.arange(25), ln[:, i]) for i in range(3)]); r = .175 + .03 * (k % 2); c = p - [0, r + .10, 0]; s.bone(f"lantern{k}", p); m = tube([p - c, [0, r * .8, 0]], .004, 3, "#5a4634", "rope", cap=False) + paperlamp(r, GLOW["lantern"] + k); s.add(m, "hall", c, bone=f"lantern{k}"); halo(*c, GLOW["lantern"] + k, .55)

# --- Slide, ladder ------------------------------------------------------------------------------------------
tx, tz = TOWER; HR = 1.85; path = []
for t in np.linspace(0, 1, 30): a = np.radians(-360 + 450 * t); path.append((tx + cos(a) * HR, 7.35 - 6.05 * t - .35 * smooth(.85, 1, t), tz + sin(a) * HR))
path += [(tx - 1.5, .50, tz + 1.90), (tx - 2.6, .20, tz + 1.75), (tx - 3.35, .13, tz + 1.55)]; path = curve(path, .36); T, _, _ = kit.frames(path, up=(0, 1, 0)); U = np.arange(len(path)) / len(path)
sec = [(-.46, .30), (-.44, .10), (-.30, -.02), (-.10, -.055), (.10, -.055), (.30, -.02), (.44, .10), (.46, .30)]; back = [(.53, .32), (.51, .02), (.32, -.15), (0, -.20), (-.32, -.15), (-.51, .02), (-.53, .32)]
def frame(i): t = T[i]; x = np.cross([0, 1, 0], t); x /= np.linalg.norm(x); y = np.cross(t, x); b = .16 * smooth(0, .1, U[i]) * smooth(1., .88, U[i]); return x * cos(b) + y * sin(b), y * cos(b) - x * sin(b)
def sweep(pts, c, kind, **o): return sheet([[path[i] + frame(i)[0] * a + frame(i)[1] * b for a, b in pts] for i in range(len(path))], c=c, kind=kind, two=False, **o)
sl = sweep(sec, "#d8954a", "wood", gloss=.75, par=.55); s.add(sl if sl.n[:, 1].mean() > 0 else sl.flip(), "hall"); un = sweep(back, "#7a5638", "bark"); s.add(un if un.n[:, 1].mean() < 0 else un.flip(), "hall")
for sd in (-1, 1): s.add(tube([path[i] + frame(i)[0] * .495 * sd + frame(i)[1] * .31 for i in range(len(path))], .045, 5, "#c9563f", "paint", gloss=.35, par=.8), "hall")
s.meta["slide"] = [[round(float(v), 3) for v in p + [0, -.03, 0]] for p in path[::2]] + [[round(float(v), 3) for v in path[-1] + [0, -.03, 0]]]
s.add(root([(tx, -.3, tz), (tx + .1, 2, tz - .05), (tx - .06, 4.5, tz + .06), (tx, 7.2, tz), (tx + .05, 9.2, tz), (tx - .1, 11.3, tz - .3)], [.95, .62, .56, .58, .50, .7], 11, .6, "#80603f", moss=.4), "hall"); solid(tx, tz, r=.75, y1=9)
for k in range(7): # brackets grown out of the trunk
    i = int(6 + k * 6.2); p = path[min(i, len(path) - 8)]; c = np.array([tx, p[1] - .55, tz]); d = p - c; d[1] = 0; d /= np.linalg.norm(d); s.add(root([c + d * .40, c + d * 1.0 + [0, .10, 0], p + [0, -.16, 0]], [.16, .11, .09], 6, .4), "hall")
s.add(turned([(0, 7.16), (1.0, 7.16), (1.06, 7.20), (1.06, 7.26), (1.0, 7.30), (0, 7.30)], 20, c="#b9834a", kind="planks", cap=False).size(1, 1, .9), "hall", (tx + 1.72, 0, tz - .95))
a0 = path[0]; s.spot("slideTop", a0[0], a0[1] - .02, a0[2], 0); e = path[-1]; s.spot("slideEnd", e[0] - .60, 0, e[2] - .40, -140); s.meta["tower"] = [tx, tz]
# The ladder hangs in front of the slide: never between the camera and the first look at the cavern
lx, lz = tx - 1.85, tz + 2.78; rung = [tube([(lx - .24, y, lz + .02 * sin(y * 2)), (lx + .24, y + .01, lz + .02 * sin(y * 2))], .021, 5, vary("#c99a5e", .1), "wood") for y in np.arange(.28, 8.8, .34)]
s.add(join(rung), "hall"); [s.add(rope([(lx + x, 0, lz), (lx + x * .97, 3.5, lz + .03), (lx + x, 7, lz - .02), (lx + x, 9.1, lz)], .017, sides=4, step=.7), "hall") for x in (-.22, .22)]; s.spot("ladder", lx - .1, 0, lz + .50, -95); s.spot("arrive", lx - 1.3, 0, lz + .55, -140)
s.add(join([turned([(.42, -.10), (.60, -.10), (.60, .30), (.42, .30)][::-1], 16, c="#a8743f", kind="wood"), turned([(.43, .10), (0, .10)][::-1], 14, c="#ffd98a", kind="glow", par=GLOW["tower"] / 255, cap=False).flag(TWO | GHOST | NOCAST)]).turn(14, 0, 0), "roof", (lx, 8.92, lz), bone="lid9"); halo(lx, 8.8, lz, "tower", .9); s.cone("tower", (lx, 8.7, lz), (0, -1, 0), 3.2, 24, .3)
s.meta["landing"] = [tx + 1.72, tz - .95, 1.0, 7.30]
s.cone("tower", (tx - .8, 11.2, tz - .4), (-.08, -1, .02), 7.0, 62, .3); s.lamp("tower", (tx - 2.4, 1.7, tz + 1.), .3, .1)
for k in (4, 15, 26, 36): p = path[k]; d = np.array([p[0] - tx, 0, p[2] - tz]); d /= np.linalg.norm(d); q = p + d * .56 + [0, .12, 0]; s.put("jarlampT", q - [0, .02, 0], 0, 1., None, "hall") if "jarlampT" in s.protos else (s.proto("jarlampT", jarlamp(GLOW["tower"])), s.put("jarlampT", q - [0, .02, 0], 0, 1., None, "hall")); halo(q[0], q[1] + .08, q[2], "tower", .34); s.lamp("tower", q + [0, .1, 0], .12, .04)
for x, z, k in ((tx - 1.9, tz - 1.35, "shroomG"), (tx + 1.1, tz - 2.3, "crystal"), (tx - .2, tz + 3.3, "crystal")): s.put(k, (x, 0, z), rnd(0, 360), 1.6, None, "hall"); halo(x, .35, z, "shroom" if k == "shroomG" else "crystal", .7)

# --- Balcony with a niche behind which something warm is beating --------------------------------------------
edge = [(x, -9.62 - .10 * abs(x) ** 1.7 + .12 * sin(x * 2.3)) for x in np.linspace(-3.45, 3.45, 17)]; poly = [(x, z) for x, z in edge] + [(q[0], q[2]) for q in (cave(t, BALC) * 1.01 for t in np.linspace(14.5, -14.5, 12))]
bt = patch(poly, .5, lambda p, d: BALC + .015 * noise(np.stack([p[:, 0], 0 * d, p[:, 1]], 1), 1.2, 7.), ROCK, "stone", deg=60, ring=False); bt.color("#8c7a80").paint(np.clip(.5 + fbm(bt.v, .6, 41.), 0, 1) * .7, "#746680"); s.add(bt, "hall")
rows = []
for y, o in ((BALC, 0.), (BALC - .10, .10), (BALC - .42, .06), (BALC - .62, -.35), (BALC - .70, -1.1), (BALC - .72, -2.6)): rows.append([(x * (1 + o * .02), y + .05 * noise(np.array([[x, y, 0.]]), 1.5, 3.)[0] * (o != 0), z + o + .10 * noise(np.array([[x, y * 2, 1.]]), 1.1, 8.)[0] * (o != 0)) for x, z in edge])
s.add(rockcolour(sheet(np.array(rows)[::-1], c=ROCK, kind="rock", two=False, deg=60), moss=.9), "hall")
for sg in (-1, 1): m = boulder((.95, 1.45, .85), 380, sd=3 + sg); s.add(m, "hall", (sg * 2.95, 1.25, -10.75)); solid(sg * 2.95, -10.6, r=.85, y1=BALC - .3)
hz = -11.9; hy = np.linspace(-.1, 2.05, 7); hx_ = np.linspace(-2.5, 2.5, 15); H = [[(x, y, hz - .55 * (1 - (x / 2.6) ** 2) + .35 * exp(-(x * x + (y - 1.0) ** 2 * 1.4) / .9)) for x in hx_] for y in hy]; s.add(sheet(H, c="#c9603a", kind="plain", two=False), "heart"); solid(0, -11.2, hx=2.6, hz=.4, y1=BALC - .4)
for k, (x0, x1, x2, x3) in enumerate(((-2.45, -2.0, -1.75, -2.2), (-1.75, -1.35, -1.45, -.9), (-.75, -1.0, -.55, -.25), (.95, .62, 1.02, .55), (1.6, 1.55, 1.25, 1.7), (2.5, 2.05, 1.9, 2.3))): s.add(root([(x0, -.05, hz + .16), (x1, .75, hz + .12), (x2, 1.45, hz + .04), (x3, 2.25, hz + .2)], [.13, .07, .06, .12], 5, .3, "#4f3a30", moss=0), "hall")
s.pane("heart", (0, 1.0, hz + .25), (0, .12, 1), (1.7, 0, 0), (0, .85, 0), 4 * 1.7 * .85 / pi * 3.2); s.meta["heart"] = [0, 1.05, hz]
ST = []; stairs = curve([(-3.12, 0, -5.75), (-3.18, 0, -7.4), (-2.95, 0, -8.8), (-2.42, 0, -10.05)], .02); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(stairs, axis=0), axis=1))]); n = 14
for k in range(n): # steps
    u = (k + .5) / n * L[-1]; p = np.array([np.interp(u, L, stairs[:, i]) for i in range(3)]); d = np.array([np.interp(u + .05, L, stairs[:, i]) for i in range(3)]) - p; yaw = np.degrees(np.arctan2(d[0], d[2])); y = BALC * (k + 1) / (n + 0.); h = .26 if k > 1 else y; m = box(1.12, h, L[-1] / n + .10, .035, (2, 1, 1), c=vary("#a08c80", .07, .015), kind="stone", base=True).wobble(.012, 5); s.add(m, "hall", (p[0], y - h, p[2]), yaw=yaw); ST.append([round(float(v), 3) for v in (p[0], p[2], y)])
s.meta["stairs"] = ST; m = root([stairs[0] + [-.62, -.1, 0], stairs[len(stairs) // 3] + [-.62, .75, 0], stairs[2 * len(stairs) // 3] + [-.60, 1.5, .1], stairs[-1] + [-.55, 2.35, .2]], [.12, .22, .24, .3], 7, .45); s.add(m, "hall")
rail = [(x, BALC, z - .16) for x, z in edge[5:]]; s.add(root([(x, BALC + .46 + .05 * sin(i * 2.), z) for i, (x, _, z) in enumerate(rail[::2])], [.06, .05, .06], 5, .45, moss=.4), "hall"); [s.add(root([(x, BALC - .05, z), (x + rnd(-.08, .08), BALC + .25, z + .03), (x + rnd(-.1, .1), BALC + .47, z)], [.05, .035, .04], 4, .25, moss=.3), "hall") for x, _, z in rail]
for i in range(3, len(edge) - 1): x, z = edge[i]; (i > 4) and solid(x, z - .05, hx=.24, hz=.07, y0=BALC - .2, y1=BALC + .5)
s.meta["balcony"] = [[round(float(v), 3) for v in q] for q in poly]

# --- The seven homes --------------------------------------------------------------------------------------------
YAW = dict(muffin=59., prut=47., sol=29., horn=0., mos=-29., boble=-47., fnug=-59.)
for id, make in dict(muffin=home_muffin, prut=home_prut, sol=home_sol, horn=lambda h: home_horn(h, BALC), mos=home_mos, boble=lambda h: home_boble(h, POOL, water, STREAM[0]), fnug=home_fnug).items(): make(Home(s, id, 11.0 if id == "horn" else 10.3, YAW[id], GLOW[id], halo))

# --- Together: lamp and table by the slide, light on the ribs, shelves, bridge ------------------------------------
x, z = LAMP; m = standlamp(2.05, .47, "#e8b45c", GLOW["lamp"], "#8a5230", "#d2544e", .26); s.add(m, "hall", (x, 0, z)); halo(x, 1.78, z, "lamp", 1.5); s.lamp("lamp", (x, 1.72, z), 1.5, .16); s.lamp("lamp", (x + .3, 2.3, z), .35, .12); solid(x, z, r=.16, y1=2.); s.spot("lampHide", x - .42, 0, z - .40, 55)
x, z = TABLE; s.add(turned(soft([(.34, 0), (.30, .04), (.07, .10), (.06, .40), (.18, .46)], 10), 14, c="#7a4a2c", gloss=.4) + turned([(.66, .46), (.70, .475), (.70, .505), (.67, .52), (0, .52)], 30, c="#c08a4a", kind="wood", gloss=.45, par=.3), "hall", (x, 0, z)); solid(x, z, r=.66, y1=.52); s.spot("table", x, .545, z, 0)
s.add(rug_disc(1.65, .02, "#c9563f", "knitrug", 0, 40, 5, bands=[(.30, "#e0b04a"), (.50, "#3f7a8a"), (.70, "#e8dcc0"), (.86, "#c9563f")]), "hall", (x, .004, z), ghost=True); m = s.chunks["hall"]["own"][-1]; m.uv = np.stack([np.arctan2(m.v[:, 0] - x, m.v[:, 2] - z) * 4.6, np.hypot(m.v[:, 0] - x, m.v[:, 2] - z) / .085], 1).astype(np.float32)
s.add(turned([(.15, 0), (.17, .012), (.19, .03), (.185, .034), (.14, .016), (0, .012)], 20, c="#f3ead8", gloss=.7, cap=False), "hall", (x, .52, z)); s.add(muffin("#e88aa8").size(2.4), "lastmuffin", (x, .535, z), yaw=20)
s.add(mug(.05, .09, "#4fa8c0"), "hall", (x + .36, .52, z + .18)); s.add(teapot(.095, "#e0b04a"), "hall", (x - .36, .52, z - .20), yaw=130); s.put("candle", (x - .12, .52, z - .42), 0, 1.3, None, "hall"); halo(x - .12, .70, z - .42, "candle", .2)
for a, c in ((20, "#d2544e"), (100, "#3f7a8a"), (165, "#e0b04a"), (235, "#6f9438"), (300, "#8f6fd8")): e = np.radians(a); s.put("cushion", (x + sin(e) * 1.16, .02, z + cos(e) * 1.16), a + rnd(-20, 20), 1.05, c, "hall")
for i, a in enumerate(order): # a jar of light on every rib, and shelves in the roots
    p = wallpoint(a, 2.45, 1.28); d = polar(a, 1.); part = "front" if abs(wrapd(a)) > 120 else "hall"; hook = wallpoint(a, 2.95, .5); s.add(root([hook, hook - d * .45 + [0, .16, 0], p + [0, .42, 0]], [.05, .035, .03], 5, .25, moss=0), part); s.put("jarlamp", p, 0, 1.75, None, part); s.add(tube([p + [0, .26, 0], p + [0, .42, 0]], .008, 3, "#8a7350", "rope", cap=False), part); halo(*(p + [0, .13, 0]), part, .85, i * .37); s.lamp("hall", p + [0, .12, 0], .34, .08)
for a in (-79., -47.5, 47.5, 79.): # shelves
    d = polar(a, 1.); yaw = np.degrees(np.arctan2(-d[0], -d[2])); b = wallpoint(a, 1.2, 1.12); w = lambda x, y, z=0.: np.array([b[0] - d[0] * z + (-d[2]) * x * 1., y, b[2] - d[2] * z + d[0] * x * 1.])
    for j, y in enumerate((.92, 1.42)): s.add(box(.95 - .12 * j, .045, .27, .012, (3, 1, 1), c="#a8743f", par=.3).wobble(.006, 4), "hall", w(0, y), yaw=yaw); s.put(f"books{j}", w(-.16 + .28 * j, y + .024), yaw, .98, None, "hall"); s.put("jar", w(.26 - .50 * j, y + .024), 0, 1.05, pick(["#ffd24a", "#7fd0e0", "#f3a0c0"]), "hall")
    solid(b[0], b[2], hx=.48, hz=.16, yaw=yaw, y0=.4, y1=1.8)
R_ = 1.30; cy = 5.55; cz = .5; s.bone("wheel", (0, cy + 5.2, cz)); a = np.linspace(0, 2 * pi, 25)[:-1]; q = [tube([(cos(t) * R_, 0, sin(t) * R_) for t in a], .075, 6, "#7a4a2c", "wood", closed=True, cap=False, flat=(1.3, .8), up=(0, 1, 0))] + [beam((0, 0, 0), (cos(t) * R_, 0, sin(t) * R_), .07, .06, .01, 2, c="#8a5733") for t in np.arange(8) * pi / 4] + [turned(soft([(0, -.16), (.13, -.10), (.17, 0), (.13, .10), (0, .16)], 7), 12, c="#8a5733")] + [rope([(cos(t) * R_, .05, sin(t) * R_), (0, 1.9, 0)], .014, sides=4, step=.7) for t in np.arange(4) * pi / 2 + pi / 4] + [rope([(0, 1.9, 0), (0, 7., 0)], .018, sides=4, step=1.7)]; s.add(join(q), "hall", (0, cy, cz), bone="wheel")
s.proto("jarlampW", jarlamp(GLOW["wheel"]))
for k in range(8): t = k * pi / 4 + pi / 8; p = np.array([cos(t) * R_, cy - .52, cz + sin(t) * R_]); s.put("jarlampW", p, 0, 1.9, None, "hall", "wheel"); s.add(tube([p + [0, .29, 0], p + [0, .50, 0]], .008, 3, "#8a7350", "rope", cap=False), "hall", bone="wheel"); halo(*(p + [0, .14, 0]), "wheel", .8, k * .29)
s.lamp("hall", (0, cy - .55, cz), 3.4, .5); s.lamp("hall", (0, cy + 1.2, cz), .8, .4)
bx, bz = 6.28, .18; BL, BH = 2.7, .30; n = 11; arch = lambda x: BH * (1 - (2 * x / BL) ** 2) + .05 # bridge
for k in range(n): x = (k + .5 - n / 2) * BL / n; s.add(box(BL / n - .02, .05, 1.16, .012, (1, 1, 2), c=vary("#b0803f", .10, .02), kind="wood", par=.3).wobble(.008, 3).turn(90, 0, 0).turn(-90, 0, 0).turn(0, 0, np.degrees(np.arctan(-8 * BH * x / BL ** 2))), "hall", (bx + x, arch(x) - .03, bz))
for sg in (-1, 1): xs = np.linspace(-BL / 2, BL / 2, 9); s.add(tube([(bx + x, arch(x) - .10, bz + sg * .50) for x in xs], .06, 5, "#7a5638", "bark"), "hall"); s.add(root([(bx + x * 1.02, arch(x) + .44, bz + sg * .56) for x in xs[::2]], .036, 5, .4, moss=.5), "hall"); [s.add(root([(bx + x, arch(x) - .08, bz + sg * .56), (bx + x * 1.02, arch(x) + .46, bz + sg * .56)], [.045, .04], 5, .3, moss=.4), "hall") for x in (-1.25, -.42, .42, 1.25)]; solid(bx, bz + sg * .60, hx=1.32, hz=.05, y0=.0, y1=.75)
s.meta["bridge"] = [bx, bz, BL / 2, .55, BH]
for a, r, k, sz in ((-47.5, 11.2, "crystal", 2.1), (-52., 11.7, "shroomG", 1.7), (46.5, 11.7, "crystal", 2.2), (42., 11.9, "shroomG", 2.0), (-79., 11.5, "shroomG", 1.8), (-84., 11.9, "crystal", 1.7), (79., 11.6, "crystal", 1.9), (74., 11.9, "shroomG", 1.6), (111., 11.8, "crystal", 1.9), (-111., 11.7, "crystal", 2.2), (-117., 12., "shroomG", 1.9), (-15., 11.6, "crystal", 1.5), (15.5, 11.5, "shroomG", 1.7)): p = polar(a, r); s.put(k, p, rnd(0, 360), sz, None, "hall"); halo(p[0], .22 * sz, p[2], "shroom" if k == "shroomG" else "crystal", .42 * sz)
for a, sz in ((-47.5, 1.3), (47.5, 1.2), (79., 1.2), (-79., 1.3), (111., 1.6), (143., 1.5), (-143., 1.4)): # ferns between the toes
    for e in (-6., 6.5): p = polar(a + e, 11.9 + rnd(-.3, .3)); s.put("fern", p, rnd(0, 360), sz * rnd(.8, 1.2), None, "hall")
for a, b in ((-111., -79.), (-79., -47.5), (-47.5, -16.), (16., 47.5), (47.5, 79.), (79., 111.)): # coloured bulbs from rib to rib
    m, at = fairy(garland(wallpoint(a, 4.35, 1.35), wallpoint(b, 4.35, 1.35), .75, 15), every=.55, r=.040, drop=.05); s.add(m, "hall", ghost=True); [halo(*q[:3], q[3], .30, q[4]) for q in at]
for a, b, pal in ((-143., -111., ("#d2544e", "#e0b04a", "#e8dcc0", "#3f7a8a")), (111., 143., ("#8f6fd8", "#e0b04a", "#e8dcc0", "#d2544e"))): s.add(bunting(wallpoint(a, 3.9, .7), wallpoint(b, 3.9, .7), .8, 11, pal, .30), "front", ghost=True)
# The side towards the lens: only seen when somebody turns round, but that is no excuse
def facing(a, y=0., off=.7): p = wallpoint(a, max(y, .3), off); return (p[0], y, p[2]), np.degrees(np.arctan2(-p[0], -p[2]))
p, yaw = facing(162., 0, .55); q = sheet([[(u * 1.45, 3.05 - .17 * (1 - u * u) - v * 2.05 + .05 * sin(u * 8.) * v, .05 * sin(u * 7. + v * 2) + .10 * v) for u in np.linspace(-1, 1, 15)] for v in np.linspace(1, 0, 6)], kind="cloth", par=PATCH, two=False); q.uv *= .42; s.add(q, "front", p, yaw=yaw)
s.add(rope([(-2.3, 3.45, -.1), (-1.45, 3.06, 0), (0, 2.90, 0), (1.45, 3.06, 0), (2.3, 3.45, -.1)], .014, step=.3).turn(0, yaw, 0).move(*p), "front")
def piano(): # crooked, and only a little out of tune
    c, k = "#7f3f36", "#96503f"; q = [box(1.36, 1.02, .40, .03, (2, 2, 1), c=c, base=True, gloss=.4), box(1.46, .06, .50, .02, (3, 1, 1), c=k, at=(0, 1.02, .02), base=True, gloss=.4), box(1.32, .07, .32, .02, (3, 1, 1), c=k, at=(0, .62, .33), base=True, gloss=.4), box(1.20, .06, .03, .008, c="#3a1c18", at=(0, .74, .215)), art("pageR", .34).turn(-14, 0, 0).move(-.18, .80, .27), art("pageL", .34).turn(-14, 0, 0).move(.18, .80, .27)]
    for i in range(14): x = -.546 + i * .084; q.append(sheet([[(x - .039, .690, .475), (x + .039, .690, .475)], [(x - .039, .703, .475), (x + .039, .703, .475)], [(x - .039, .703, .24), (x + .039, .703, .24)]], c=vary("#f3ead8", .04, 0), kind="paint", gloss=.6, two=False)); (i % 7 in (0, 1, 3, 4, 5)) and i < 13 and q.append(box(.044, .026, .14, .005, c="#2a201e", kind="paint", gloss=.6, at=(x + .042, .712, .31)))
    for x in (-.60, .60): q.append(turned(soft([(.05, 0), (.03, .10), (.045, .30), (.035, .60)], 7), 9, c=k, gloss=.4).move(x, 0, .42))
    return join(q).wobble(.02, 1.1)
p, yaw = facing(-162., 0, 1.15); at = lambda x, z: (p[0] + x * cos(np.radians(yaw)) + z * sin(np.radians(yaw)), p[2] - x * sin(np.radians(yaw)) + z * cos(np.radians(yaw)))
s.add(piano(), "front", p, yaw=yaw); solid(p[0], p[2], hx=.72, hz=.32, yaw=yaw, y1=1.1); x, z = at(0, .95); s.add(pouf(.24, .13, "#3f7a8a", kind="velvet", gores=8, button=GOLD).move(0, .36, 0) + turned(soft([(.17, 0), (.05, .06), (.04, .30), (.12, .37)], 8), 10, c="#96503f"), "front", (x, 0, z)); solid(x, z, r=.22, y1=.5)
for x_ in (-.52, .52): x, z = at(x_, .02); s.put("candle", (x, 1.08, z), 0, 1.5, None, "front"); halo(x, 1.30, z, "front", .24, .4 + x_)
q, yaw2 = facing(-162., 1.62, .62); s.add(framed("party", .98, .98, "#c9963c", .07, mat=.04).turn(-4, 0, 2), "front", q, yaw=yaw2); q, yaw2 = facing(-153.5, 1.95, .60); s.add(framed("hill", .60, .60, "#4a7f8a", .05).turn(-4, 0, -4), "front", q, yaw=yaw2); q, yaw2 = facing(-171.5, 2.05, .75); s.add(framed("map", .74, .72, "#b5533f", .05).turn(-4, 0, 3), "front", q, yaw=yaw2)
for a, sz, c, y, tw in ((-127.5, 1.25, "#4a7f8a", 0, 8), (-127.3, .86, "#b5533f", .56, -14)): q, yaw2 = facing(a, y, 1.35); m, lid = chest(c=c); lid = lid.move(0, .455, 0); s.add((m + (lid if lid.n[:, 1].mean() > 0 else lid.flip())).size(sz), "front", q, yaw=yaw2 + tw); solid(q[0], q[2], r=.55, y1=.95)
q, _ = facing(-127.3, 1.03, 1.38); s.add(globe().size(1.7), "front", q); q, yaw2 = facing(-133.5, 0, 1.3); s.add(plush("bear", "#c08a52", 420).size(2.6), "front", q, yaw=yaw2 + 15)
for a, y, off, w in ((-162., 1.5, 1.8, .55), (162., 2.1, 1.7, .50), (-127., 1.9, 2.3, .45), (126., 2.2, 1.6, .35)): q, _ = facing(a, y, off); s.lamp("hall", q, w, .15)
# Toys and cushions in front, low enough to look over
s.add(train().size(1.7), "hall", (-6.15, .0, 6.9), yaw=-35); s.add(ball(.23, "#d2544e", "#f3ead8", 6), "hall", (-5.1, .0, 7.7)); [s.add(block(.20, c, i), "hall", (-6.9 + x, y, 6.15 + z), yaw=a) for x, y, z, c, i, a in ((0, 0, 0, "#3f7a8a", 3, 12), (.24, 0, .06, "#d2544e", 5, -8), (.12, .20, .02, "#e0b04a", 1, 25), (.45, 0, .34, "#6f9438", 8, 40))]
for x, z, a, c, sz in ((1.55, 8.2, 25, "#8f6fd8", 1.25), (2.45, 8.75, -30, "#e0b04a", 1.15), (1.75, 9.15, 80, "#3f7a8a", 1.2)): s.put("cushion", (x, .01, z), a, sz, c, "hall")
s.add(basket(.30, .30, .0, "#b98a50", 18), "hall", (2.95, 0, 9.65)); [s.add(cushion(.36, .12, .36, c, p_, seg=6).turn(20 * k - 20, 30 * k, 12), "hall", (2.90 + .07 * k, .27 + .06 * k, 9.63 - .05 * k)) for k, (c, p_) in enumerate((("#ef7f9e", DOTS), ("#4fa8c0", STRIPE), ("#f3ead8", FLOWERS)))]
s.add(rug_disc(1.15, .018, "#6f58b8", "cloth", DOTS, 34, 5, bands=[(.62, "#e8dcc0"), (.74, "#3f7a8a"), (.92, "#e0b04a")]), "hall", (1.95, .004, 8.75), ghost=True)
for a, r, k, sz in ((172., 12.2, "shroomG", 1.6), (-160., 12.3, "fern", 1.6), (160., 12.0, "fern", 1.8), (-128., 12.5, "fern", 1.7), (-176., 12.4, "crystal", 1.7), (152., 12.5, "shroomR", 2.1), (-150., 12.0, "shroomR", 2.4), (-124., 11.7, "shroomR", 1.9), (125., 12.6, "fern", 1.6)): p = polar(a, r); s.put(k, p, rnd(0, 360), sz, None, "hall" if k in ("shroomG", "crystal") else "front"); k in ("shroomG", "crystal") and halo(p[0], .22 * sz, p[2], "shroom" if k == "shroomG" else "crystal", .42 * sz)
sx, sz, sr, sh = STAGE
s.spot("centre", 0, 0, .5, 0)
for i, (id, a) in enumerate(HOME.items()): p = polar(a, .75); s.spot(f"sing_{id}", sx + p[0] * 1.75, sh, sz + p[2] * .9 + .35, 0) # a semicircle on the stage

# --- December ------------------------------------------------------------------------------------------------------
X = "xmas"; T_ = (3.65, -5.15); TS = 2.65; m, fl = yuletree(1.28, .44, 7, 46); s.add(m.size(TS), X, (T_[0], 0, T_[1])); s.meta["tree"] = [T_[0], 1.6, T_[1]]
for k, (x, y, z) in enumerate(fl): p = (T_[0] + x * TS, y * TS, T_[1] + z * TS); s.add(flame(.10, GLOW["candle"]).size(1.2, 1, 1.2), X, (p[0], p[1] - .06, p[2])); halo(*p, "candle", .42, k * .3, XHALO)
for k in range(10): p = polar(k * 36 + rnd(-14, 14), rnd(.75, 1.15)); s.add(parcel(rnd(.24, .42), rnd(.16, .30), rnd(.2, .34), pick(["#c8322c", "#3f7a8a", "#e0b04a", "#6f9438", "#e8dcc0", "#8f6fd8"]), pick(["#efe6d2", "#c8322c", "#e0b04a"])), X, (T_[0] + p[0], 0, T_[1] + p[2]), yaw=rnd(0, 360)) if p[2] > -.7 else None
g = [(x, BALC + .40 - .16 * abs(sin(i * pi / 3)), z + .06) for i, (x, _, z) in enumerate(rail)]; s.add(spruce(g, .085, 46), X); [s.add(bow(.17), X, (g[i][0], g[i][1] + .02, g[i][2] + .10)) for i in range(0, len(g), 3)]
for i in range(8): p = ln[0] + (ln[-1] - ln[0]) * (i / 7.); p[1] = np.interp(i / 7 * 24, np.arange(25), ln[:, 1]); s.add(heartbag(.085), X, p - [0, .13, -.03])
for sg in (-1, 1): t = np.linspace(0, 2 * pi, 15); s.add(spruce([(cos(x) * .36, sin(x) * .36, 0) for x in t], .075, 70) + bow(.24).move(0, -.36, .07), X, wallpoint(sg * 16., 3.3, 1.08), yaw=-sg * 16.)
m, fl = wreath(.23); x, z = TABLE; s.add(m.size(2.2), X, (x, 2.35, z)); s.add(rope([(x, 3.4, z), (x, 11.5, z)], .012, "#c8322c", 4, 2.), X) # over the table
for a, b, c in fl: p = (x + a * 2.2, 2.35 + b * 2.2, z + c * 2.2); halo(*p, "candle", .40, 0, XHALO); s.add(flame(.09, GLOW["candle"]).size(1.2, 1, 1.2), X, (p[0], p[1] - .05, p[2]))
for i in range(5): a = (i - 2) * .46; s.add(stocking(["#c8322c", "#3f7a8a", "#e0b04a"][i % 3]).size(1.35), X, (sx + sin(a) * (sr + .09), sh - .02, sz + cos(a) * (sr + .09)), yaw=np.degrees(a))
for i, a in enumerate(order[1:-2]): p = wallpoint(a, 3.35, 1.0); s.add(strawstar(.16), X, p, yaw=np.degrees(np.arctan2(-p[0], -p[2])))
s.add(spruce([(cos(t) * 1.36, cy + .06, cz + sin(t) * 1.36) for t in np.linspace(0, 2 * pi, 29)], .10, 40), X, bone="wheel"); [s.add(tube([(0, .30, 0), (0, 0, 0)], .008, 4, "#c8322c", "cloth", cap=False) + heartbag(.13).move(0, -.13, 0), X, (cos(t) * 1.3, cy - .35, cz + sin(t) * 1.3), yaw=np.degrees(-t) + 90, bone="wheel") for t in np.arange(8) * pi / 4]
for m in s.chunks[X]["own"]: m.fl |= GHOST

# --- Stones along both banks, polished by the water -------------------------------------------------------------------
dice = kit.R.bit_generator.state # a late thought: nothing else may move because of it
for k in range(3): m = orb((.50, .27 + .05 * k, .40), 8, 5, "#ffffff", "stone"); m.v *= (1 + .16 * noise(m.v, 1.7, k * 7. + 2))[:, None].astype(np.float32); m.g[:] = .5; s.proto(f"pebble{k}", m.crease(180).tintable())
RIVER = ("#b4aa9a", "#8f9aa0", "#a88f7c", "#7f8a86", "#c2b8a6")
L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(STREAM, axis=0), axis=1))]); N_ = np.gradient(STREAM, axis=0); N_ = np.stack([-N_[:, 2], 0 * N_[:, 0], N_[:, 0]], 1); N_ /= np.linalg.norm(N_, axis=1, keepdims=True)
at = lambda t, o: np.array([np.interp(t, L, STREAM[:, i]) + o * np.interp(t, L, N_[:, i]) for i in range(3)])
for sg in (-1, 1):
    for o, sz in ((.52, .46), (.70, .34)): p = at(.42 if o < .6 else .62, sg * o); s.put("pebble1", (p[0], .02, p[2]), rnd(0, 360), sz, pick(RIVER), "hall") # the cheeks of the little fall
    t = .85
    while t < L[-1] - .7:
        o = rnd(.60, .74); p = at(t, sg * o); sz = rnd(.15, .34) * (1.2 if rnd() < .18 else .9)
        if (abs(p[2] - bz) > .74 or abs(p[0] - bx) > 1.5) and np.hypot(p[0] - s.meta["snow"][0], p[2] - s.meta["snow"][1]) > 2.95: s.put(f"pebble{int(rnd(0, 2.999))}", (p[0], float(ground(p[0], p[2])) + .02 * sz, p[2]), rnd(0, 360), (sz, sz * rnd(.8, 1.1), sz), vary(pick(RIVER), .10, .02), "hall")
        t += sz * .8 + (rnd(.0, .08) if rnd() < .6 else rnd(.2, .5))
kit.R.bit_generator.state = dice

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
def lenses(step=1.2):
    """Everywhere a lens can be: the whole cave, an arm's length from the rock."""
    dice = np.random.default_rng(3); g = np.arange(-14, 14.1, step); out = []
    for y in (.15, .5, 1.0, 1.7, 2.6, 3.8, 5.2, 7.0, 9.0, 11.0):
        x, z = [(a + dice.uniform(-.5, .5, a.shape) * step).ravel() for a in np.meshgrid(g, g)]; h = y * dice.uniform(.8, 1.15, len(x)); w = cave(np.degrees(np.arctan2(x, -z)), h); out.append(np.stack([x, h, z], 1)[np.hypot(x, z) < np.hypot(w[:, 0], w[:, 2]) - .3])
    return np.concatenate(out)
STANDS = ("hall", "floor", "heart", "muffin", "prut", "sol", "horn", "mos", "boble", "fnug") # always there; the front, the roof and the sheets are not
if __name__ == "__main__":
    q = "-q" in sys.argv; s.probes(np.linspace(-12, 12, 13), np.linspace(-12, 12, 13)); s.meta["halos"], s.meta["xmasHalos"] = HALO, XHALO
    s.bake(spp=4 if q else 32, bounces=3 if q else 4, per=2 if q else 4).look(lenses(), STANDS, leave=("horn", "sheets", "water")).shade([np.array((.06, .42, -.9)) / np.linalg.norm((.06, .42, -.9))], ("horn",), ("horn",)) # the moon, as in rooms.js
    s.write(f"{ROOT}/public/models/room_cellar.mdl", skip=(X,)).write(f"{ROOT}/public/models/room_cellar_xmas.mdl", only=(X,))
