"""A workshop for rooms: crisp little meshes (planks, jars, books, cloth, leaves), sculpted
lumps borrowed from sculpt.py, and baked light.

Every surface carries colour, a material kind (same numbers as sculpt.KIND), coordinates in
metres along and across the grain, and how much each *group* of lamps reaches it after a few
bounces. The game then only has to turn the groups up and down (src/render/room.js).

A Mesh is a bag of vertices and faces; faces have flags that decide how they are drawn.
A Set collects meshes in chunks (things that are drawn together), repeats prototypes,
bakes the light and writes one public/models/room_*.mdl.
"""
import ctypes, json, os, struct, subprocess, sys, tempfile, time, zlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(HERE, "..", "characters"))
import sculpt as S
from sculpt import rot, noise
KIND = dict(S.KIND); KIND.update(picture=60, crystal=61, mosaic=62, velvet=63, icing=64, rock=65, cavern=66, knitrug=67, earth=68, candle=69, leafy=70, candy=71, cake=72, waffle=73)
TWO, GHOST, NOCAST, GLASS, SHEET, SKIP = 1, 2, 4, 8, 16, 32  # face flags: two sided, light passes, no shadow, see-through, dust sheet, only for the light

R = np.random.default_rng(7)
def seed(n):
    global R; R = np.random.default_rng(n); return R
def rnd(a=0., b=1.): return float(R.uniform(a, b))
def pick(xs): return xs[int(R.integers(len(xs)))]
def hexc(h): return np.array(h, np.float32) if not isinstance(h, str) else S.hexc(h)
def mix(a, b, t): return hexc(a) * (1 - t) + hexc(b) * t
def shade(c, k): return np.clip(hexc(c) * k, 0, 1)
def vary(c, a=.06, hue=.02):
    """A neighbour of a colour: things made by hand never match."""
    return np.clip(hexc(c) * (1 + rnd(-a, a)) + np.array([rnd(-hue, hue), rnd(-hue, hue) * .5, rnd(-hue, hue)], np.float32), 0, 1)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Mesh:
    """v positions, f faces, n normals, uv metres (u along the grain), c colour, t tintable 0..1,
    k kind, g gloss, p parameter (translucency, pattern or glow group), b bone, fl face flags."""
    KEYS = ("v", "n", "uv", "c", "t", "k", "g", "p", "b")
    def __init__(s, v, f, uv=None, n=None, c="#ffffff", kind="plain", gloss=0., par=0., flags=0):
        s.v = np.asarray(v, np.float32).reshape(-1, 3); s.f = np.asarray(f, np.int32).reshape(-1, 3); m = len(s.v)
        s.uv = np.zeros((m, 2), np.float32) if uv is None else np.asarray(uv, np.float32).reshape(-1, 2).copy()
        s.c = np.tile(hexc(c)[None], (m, 1)).astype(np.float32) if np.ndim(hexc(c)) == 1 else np.asarray(c, np.float32).copy()
        s.t = np.zeros(m, np.float32); s.k = np.full(m, KIND[kind], np.uint8); s.g = np.full(m, gloss, np.float32); s.p = np.full(m, par, np.float32)
        s.b = np.zeros(m, np.int32); s.fl = np.full(len(s.f), flags, np.uint8); s.n = None if n is None else np.asarray(n, np.float32).reshape(-1, 3)
    def copy(s):
        o = object.__new__(Mesh)
        for k in Mesh.KEYS + ("f", "fl"): a = getattr(s, k); setattr(o, k, None if a is None else a.copy())
        return o
    def take(s, idx):
        for k in Mesh.KEYS:
            a = getattr(s, k)
            if a is not None: setattr(s, k, a[idx])
    # --- moving things about (all return self) ---
    def move(s, x=0, y=0, z=0): s.v = s.v + np.array([x, y, z], np.float32); return s
    def turn(s, rx=0, ry=0, rz=0, about=(0, 0, 0)):
        M = rot(rx, ry, rz); a = np.array(about, np.float32); s.v = (s.v - a) @ M.T + a
        if s.n is not None: s.n = s.n @ M.T
        return s
    def aim(s, d, up=(0, 1, 0)):
        """Turn +y towards direction d."""
        y = np.array(d, np.float32); y /= np.linalg.norm(y); u = np.array(up, np.float32)
        if abs(y @ u) > .99: u = np.array([0, 0, 1], np.float32)
        x = np.cross(y, u); x /= np.linalg.norm(x); z = np.cross(x, y); M = np.stack([x, y, z], 1); s.v = s.v @ M.T
        if s.n is not None: s.n = s.n @ M.T
        return s
    def size(s, x=1, y=None, z=None):
        y = x if y is None else y; z = x if z is None else z; k = np.array([x, y, z], np.float32); s.v = s.v * k
        if s.n is not None: s.n = s.n / k; s.n /= np.linalg.norm(s.n, axis=1, keepdims=True) + 1e-12
        if x * y * z < 0: s.f = s.f[:, ::-1]
        return s
    def flip(s): s.f = s.f[:, ::-1]; s.n = None if s.n is None else -s.n; return s
    def warp(s, fn, deg=38): s.v = np.asarray(fn(s.v.copy()), np.float32); return s.crease(deg)
    def wobble(s, amount=.004, freq=3., sd=None):
        sd = rnd(0, 50) if sd is None else sd
        s.v = s.v + np.stack([noise(s.v, freq, sd + i * 3.1) for i in range(3)], 1).astype(np.float32) * amount; return s.crease()
    def skew(s, amount=.012):
        """Pull the eight corners of the bounding box a little: nothing here is quite straight."""
        lo, hi = s.v.min(0), s.v.max(0); q = (s.v - lo) / np.maximum(hi - lo, 1e-6); d = R.uniform(-1, 1, (2, 2, 2, 3)) * amount * (hi - lo).max(); o = 0
        for i in (0, 1):
            for j in (0, 1):
                for k in (0, 1): o = o + (np.where(i, q[:, 0], 1 - q[:, 0]) * np.where(j, q[:, 1], 1 - q[:, 1]) * np.where(k, q[:, 2], 1 - q[:, 2]))[:, None] * d[i, j, k]
        s.v = (s.v + o).astype(np.float32); return s.crease()
    # --- looks ---
    def kind(s, k, gloss=None, par=None):
        s.k[:] = KIND[k]
        if gloss is not None: s.g[:] = gloss
        if par is not None: s.p[:] = par
        return s
    def color(s, c): s.c[:] = hexc(c); return s
    def paint(s, w, c):
        """Blend towards a colour by weights (an array, or a function of the positions)."""
        w = np.asarray(w(s.v) if callable(w) else w, np.float32).reshape(-1, 1); s.c = s.c * (1 - w) + hexc(c) * w; return s
    def dim(s, w): w = np.asarray(w(s.v) if callable(w) else w, np.float32).reshape(-1, 1); s.c = s.c * w; return s
    def mottle(s, amount=.08, freq=6.): s.c = np.clip(s.c * (1 + noise(s.v, freq, rnd(0, 60))[:, None] * amount), 0, 1); return s
    def tintable(s, t=1.): s.t[:] = t; return s
    def flag(s, bits): s.fl |= bits; return s
    def on(s, bone): s.b[:] = bone_id(bone); return s
    def uvs(s, scale=1., off=None): s.uv = s.uv * scale + (np.array([rnd(-6, 6), rnd(-6, 6)]) if off is None else np.array(off)); return s
    def __add__(s, o): return join([s, o])
    __radd__ = lambda s, o: s if o == 0 else join([o, s])
    @property
    def tris(s): return len(s.f)
    def crease(s, deg=38):
        """Area weighted normals, split where the surface folds sharper than `deg`."""
        c = np.cos(np.radians(deg)); a, b, d = s.v[s.f[:, 0]], s.v[s.f[:, 1]], s.v[s.f[:, 2]]; fn = np.cross(b - a, d - a); L = np.linalg.norm(fn, axis=1)
        ok = L > 1e-12
        if not ok.all(): s.f = s.f[ok]; s.fl = s.fl[ok]; fn = fn[ok]; L = L[ok]
        un = fn / L[:, None]; m = len(s.f)
        lo = s.v.min(0); q = np.round((s.v - lo) / max((s.v.max(0) - lo).max(), 1e-6) * 4e5).astype(np.int64); key = q[:, 0] * 1000003 * 1000003 + q[:, 1] * 1000003 + q[:, 2]
        _, w = np.unique(key, return_inverse=True); w = w.ravel()
        cv = s.f.ravel(); cw = w[cv]; cf = np.repeat(np.arange(m), 3); o = np.argsort(cw, kind="stable"); cnt = np.bincount(cw, minlength=w.max() + 1); st = np.cumsum(cnt) - cnt
        rep = cnt[cw[o]]; A = np.repeat(np.arange(3 * m), rep); B = np.repeat(st[cw[o]], rep) + np.arange(len(A)) - np.repeat(np.cumsum(rep) - rep, rep)
        fa, fb = cf[o][A], cf[o][B]; use = np.einsum("ij,ij->i", un[fa], un[fb]) > c
        N = np.stack([np.bincount(A[use], fn[fb[use], i], 3 * m) for i in range(3)], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-20
        nn = np.empty_like(N); nn[o] = N
        qn = np.round(nn * 60).astype(np.int64) + 64; k2 = cv.astype(np.int64) * 2097152 + qn[:, 0] * 16384 + qn[:, 1] * 128 + qn[:, 2]
        _, first, inv = np.unique(k2, return_index=True, return_inverse=True); src = cv[first]
        s.take(src); s.n = nn[first].astype(np.float32); s.f = inv.reshape(-1, 3).astype(np.int32); return s
    def box(s): return s.v.min(0), s.v.max(0)

def join(ms):
    ms = [m for m in ms if m is not None and len(m.v)]
    if not ms: return None
    o = object.__new__(Mesh); at = 0; f = []
    for m in ms:
        if m.n is None: m.crease()
    for k in Mesh.KEYS: setattr(o, k, np.concatenate([getattr(m, k) for m in ms]))
    for m in ms: f.append(m.f + at); at += len(m.v)
    o.f = np.concatenate(f); o.fl = np.concatenate([m.fl for m in ms]); return o

_bones = {"": 0}
def bone_id(name): return _bones.setdefault(name, len(_bones))

# --- Solids -----------------------------------------------------------------------------------
def box(w, h, d, r=.008, seg=(1, 1, 1), c="#ffffff", kind="wood", grain=None, at=(0, 0, 0), base=False, gloss=0., par=0., uv=True):
    """A block with softened edges, centred (or standing on y = 0 with base=True)."""
    H = np.array([w, h, d], np.float32) / 2; r = min(r, H.min() * .95); seg = [max(1, int(x)) for x in seg]; g = int(np.argmax(H)) if grain is None else grain
    P, UV, F, faces = [], [], [], {}; off = 0; o1 = np.array([rnd(-6, 6), rnd(-6, 6)])
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        for sg in (1, -1):
            gu, gv = np.linspace(-H[u] + r, H[u] - r, seg[u] + 1), np.linspace(-H[v] + r, H[v] - r, seg[v] + 1); q = np.zeros((len(gu), len(gv), 3), np.float32)
            q[..., u] = gu[:, None]; q[..., v] = gv[None]; q[..., a] = sg * H[a]; ids = off + np.arange(len(gu) * len(gv)).reshape(len(gu), len(gv)); off += ids.size; faces[a, sg] = ids; P.append(q.reshape(-1, 3))
            if a == g: t = np.stack([q[..., u] * .15, q[..., v]], -1) + (a + 1) * .37
            else: t = np.stack([q[..., g], q[..., u if v == g else v] + (a * 2 + sg) * .31], -1)
            UV.append(t.reshape(-1, 2)); A = ids[:-1, :-1].ravel(); B = ids[1:, :-1].ravel(); C = ids[1:, 1:].ravel(); D = ids[:-1, 1:].ravel(); F += [np.stack([A, B, C], 1), np.stack([A, C, D], 1)]
    if r > 1e-5:
        row = lambda a, sa, b, sb: (faces[a, sa][-1 if sb > 0 else 0, :] if b == (a + 1) % 3 else faces[a, sa][:, -1 if sb > 0 else 0])
        for a, b in ((0, 1), (1, 2), (2, 0)):
            for sa in (1, -1):
                for sb in (1, -1): p, q = row(a, sa, b, sb), row(b, sb, a, sa); F += [np.stack([p[:-1], p[1:], q[1:]], 1), np.stack([p[:-1], q[1:], q[:-1]], 1)]
        e = lambda s: -1 if s > 0 else 0
        for x in (1, -1):
            for y in (1, -1):
                for z in (1, -1): F.append(np.array([[faces[0, x][e(y), e(z)], faces[1, y][e(z), e(x)], faces[2, z][e(x), e(y)]]]))
    P, F = np.concatenate(P), np.concatenate(F); cen = P[F].mean(1); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); bad = np.einsum("ij,ij->i", fn, cen / H ** 2) < 0; F[bad] = F[bad][:, ::-1]
    m = Mesh(P, F, np.concatenate(UV) + o1, c=c, kind=kind, gloss=gloss, par=par).crease(60 if r > 1e-5 else 20)
    return m.move(at[0], at[1] + (H[1] if base else 0), at[2])

def beam(a, b, w, h, r=.012, seg=None, c="#8a6a48", kind="wood", wonk=.006, up=(0, 1, 0), **o):
    """A timber from a to b."""
    a, b = np.array(a, np.float32), np.array(b, np.float32); L = float(np.linalg.norm(b - a)); m = box(w, L, h, r, (1, seg or max(1, round(L / .3)), 1), c, kind, 1, **o)
    if wonk: s1, s2 = rnd(0, 9), rnd(0, 9); m.v[:, 0] += np.sin(m.v[:, 1] / L * 3.1 + s1) * wonk; m.v[:, 2] += np.sin(m.v[:, 1] / L * 2.6 + s2) * wonk; m.crease()
    return m.aim(b - a, up).move(*((a + b) / 2))

def turned(prof, seg=12, c="#ffffff", kind="plain", gloss=0., par=0., deg=40, grain="y", squash=1., cap=True, at=(0, 0, 0), arc=360., start=0.):
    """Something from the lathe: prof is a list of (radius, y) from bottom to top."""
    prof = np.array(prof, np.float32)
    if cap:
        if prof[0, 0] > 1e-4: prof = np.vstack([[0, prof[0, 1]], prof])
        if prof[-1, 0] > 1e-4: prof = np.vstack([prof, [0, prof[-1, 1]]])
    n = len(prof); th = np.radians(start + np.linspace(0, arc, seg + 1)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]); rm = max(prof[:, 0].max(), 1e-3)
    P = np.stack([prof[:, None, 0] * np.sin(th)[None], np.repeat(prof[:, 1:2], seg + 1, 1), prof[:, None, 0] * np.cos(th)[None] * squash], -1); ar = np.repeat((th * rm)[None], n, 0); al = np.repeat(L[:, None], seg + 1, 1)
    uv = np.stack([al, ar], -1) if grain == "y" else np.stack([ar, al], -1); i = np.arange(n * (seg + 1)).reshape(n, seg + 1); A, B, C, D = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    F = np.concatenate([np.stack([A, B, C], 1), np.stack([A, C, D], 1)]); m = Mesh(P, F, uv.reshape(-1, 2) + [rnd(-5, 5), 0], c=c, kind=kind, gloss=gloss, par=par).crease(deg); return m.move(*at)
def soft(pts, n=24):
    """Rounds off a lathe profile."""
    p = np.array(pts, np.float32); P = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); out = []
    for t in np.linspace(0, d[-1], n):
        i = min(int(np.searchsorted(d, t, "right")) - 1, len(p) - 2); u = (t - d[i]) / max(d[i + 1] - d[i], 1e-9); a, b, c, e = P[i:i + 4]; out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3))
    o = np.array(out, np.float32); o[:, 0] = np.maximum(o[:, 0], 0); return o
def curve(pts, step=.1, closed=False):
    """Even points along a smooth line."""
    p = np.array(pts, np.float32); P = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]; k = max(2, int(np.linalg.norm(c - b) / step) + 1)
        for t in np.arange(k) / k: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out, np.float32)

def frames(P, closed=False, up=None):
    T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12; ref = np.array(up if up is not None else ([0, 1, 0] if abs(T[0, 1]) < .9 else [1, 0, 0]), np.float32); X, Y = [], []
    for t in T:
        x = np.cross(ref, t); x /= np.linalg.norm(x) + 1e-12; y = np.cross(t, x); X.append(x); Y.append(y)
        if up is None: ref = y
    return T, np.array(X), np.array(Y)
def tube(pts, r, sides=8, c="#ffffff", kind="plain", gloss=0., par=0., flat=(1, 1), cap=True, closed=False, up=None, bump=None, deg=60, twist=0.):
    """A pipe, branch or rope along points; r may be a list. bump(u, angle) scales the radius."""
    P = np.array(pts, np.float32); n = len(P); r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(r))), np.atleast_1d(r)).astype(np.float32); T, X, Y = frames(P, closed, up); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    rows = list(range(n)); off = np.zeros(n); rr = r.copy()
    if cap and not closed: # round ends
        rows = [0, 0] + rows + [n - 1, n - 1]; off = np.concatenate([[-r[0] * .5, -r[0] * .36], off, [r[-1] * .36, r[-1] * .5]]); rr = np.concatenate([[r[0] * .02, r[0] * .7], rr, [r[-1] * .7, r[-1] * .02]])
    if closed: rows = rows + [0]; off = np.zeros(n + 1); rr = np.concatenate([rr, rr[:1]]); L = np.concatenate([L, [L[-1] + np.linalg.norm(P[0] - P[-1])]])
    th = np.linspace(0, 2 * np.pi, sides + 1); V, UV = [], []
    for k, i in enumerate(rows):
        l = L[min(k, len(L) - 1)] if closed else L[i] + off[k]; a = th + l * twist; w = rr[k] * (bump(l / max(L[-1], 1e-6), a) if bump else 1); V.append(P[i] + T[i] * off[k] + X[i][None] * (np.cos(a) * w * flat[0])[:, None] + Y[i][None] * (np.sin(a) * w * flat[1])[:, None]); UV.append(np.stack([np.full(sides + 1, l), th * r.max()], 1))
    m = len(V); i = np.arange(m * (sides + 1)).reshape(m, sides + 1); A, B, C, D = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    return Mesh(np.concatenate(V), np.concatenate([np.stack([A, B, C], 1), np.stack([A, C, D], 1)]), np.concatenate(UV) + [rnd(-5, 5), 0], c=c, kind=kind, gloss=gloss, par=par).crease(deg)
def orb(r, seg=12, rings=8, c="#ffffff", kind="plain", gloss=0., par=0., at=(0, 0, 0), lump=0., freq=3., top=0., bottom=180.):
    """A ball or part of one, optionally lumpy."""
    r = np.array([r] * 3 if np.isscalar(r) else r, np.float32); ph = np.radians(np.linspace(bottom, top, rings + 1)); th = np.linspace(0, 2 * np.pi, seg + 1); P = np.stack([np.sin(ph)[:, None] * np.sin(th)[None], np.repeat(np.cos(ph)[:, None], seg + 1, 1), np.sin(ph)[:, None] * np.cos(th)[None]], -1).reshape(-1, 3)
    i = np.arange(len(P)).reshape(rings + 1, seg + 1); A, B, C, D = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); uv = np.stack([np.tile(th * r[0], rings + 1), np.repeat(-ph * r[1], seg + 1)], 1); V = P * r
    if lump: V = V * (1 + noise(P, freq, rnd(0, 60))[:, None] * lump)
    return Mesh(V, np.concatenate([np.stack([A, B, C], 1), np.stack([A, C, D], 1)]), uv + [rnd(-5, 5), 0], c=c, kind=kind, gloss=gloss, par=par).crease(70).move(*at)
def sheet(P, c="#ffffff", kind="cloth", gloss=0., par=0., two=True, uv=None, deg=70, flags=0):
    """A surface from a grid of points (rows, columns, 3)."""
    P = np.asarray(P, np.float32); a, b = P.shape[:2]; i = np.arange(a * b).reshape(a, b); A, B, C, D = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    if uv is None:
        du = np.concatenate([np.zeros((a, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1); dv = np.concatenate([np.zeros((1, b)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)], 0); uv = np.stack([dv, du], -1)
    return Mesh(P, np.concatenate([np.stack([A, B, C], 1), np.stack([A, C, D], 1)]), uv, c=c, kind=kind, gloss=gloss, par=par, flags=(TWO if two else 0) | flags).crease(deg)
def ears(poly):
    """Triangulates a simple polygon."""
    p = [np.array(q, np.float64) for q in poly]; idx = list(range(len(p))); area = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in idx)
    if area < 0: idx.reverse()
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); out = []; guard = 0
    while len(idx) > 3 and guard < 4000:
        guard += 1; done = False
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if cr(p[i], p[j], p[l]) <= 1e-12: continue
            if any(cr(p[i], p[j], p[q]) >= 0 and cr(p[j], p[l], p[q]) >= 0 and cr(p[l], p[i], p[q]) >= 0 for q in idx if q not in (i, j, l)): continue
            out.append((i, j, l)); idx.pop(k); done = True; break
        if not done: break
    if len(idx) >= 3: out += [(idx[0], idx[k], idx[k + 1]) for k in range(1, len(idx) - 1)]
    return out
def cutout(poly, depth=.02, bevel=.004, c="#ffffff", kind="paint", gloss=0., par=0.):
    """A flat shape (in x, y) with thickness along z, front at +z."""
    p = np.array(poly, np.float64); a = np.roll(p, -1, 0) - p; area = (p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]).sum()
    if area < 0: p = p[::-1]; a = np.roll(p, -1, 0) - p
    n = np.stack([a[:, 1], -a[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; m = n + np.roll(n, 1, 0); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12; m /= np.maximum(.5, (m * n).sum(1, keepdims=True)); q = p - m * bevel; k = len(p); h = depth / 2
    rings = [(q, h), (p, h - bevel), (p, -h + bevel), (q, -h)]; V = np.concatenate([np.concatenate([x, np.full((k, 1), z)], 1) for x, z in rings]); T = np.array(ears(q)); F = [T, T[:, ::-1] + 3 * k]
    for r in range(3): i = np.arange(k); j = (i + 1) % k; F += [np.stack([r * k + i, (r + 1) * k + i, (r + 1) * k + j], 1), np.stack([r * k + i, (r + 1) * k + j, r * k + j], 1)]
    return Mesh(V, np.concatenate(F), V[:, :2] + [rnd(-5, 5), 0], c=c, kind=kind, gloss=gloss, par=par).crease(50)
def carved(shape, tris=1000, res=48, c="#ffffff", kind="plain", gloss=0., par=0., size=None):
    """A sculpted lump (see sculpt.py): a Shape, or a function that fills a sculpt Part."""
    m = S.Model("lump"); m.joint("a", None, (0, 0, 0)); q = m.part("p", "#ffffff" if not isinstance(c, str) else c, tris, res, soft=.02)
    if callable(shape) and not isinstance(shape, S.Shape): shape(q)
    else: q.add(shape, "a")
    lo, hi = q.bounds(); d = m.mesh(q, size or float((hi - lo).max())); o = Mesh(d["v"], d["f"], c=d["col"], n=d["n"], kind=kind, gloss=gloss, par=par); a = np.abs(o.n); k = a.argmax(1); uv = np.where((k == 0)[:, None], o.v[:, [2, 1]], np.where((k == 1)[:, None], o.v[:, [0, 2]], o.v[:, [0, 1]])); o.uv = uv.astype(np.float32); return o

# --- Shapes in the plane ----------------------------------------------------------------------
def star(r=.05, k=5, inner=.5, turn=90): a = np.radians(turn) + np.arange(2 * k) * np.pi / k; q = np.where(np.arange(2 * k) % 2, r * inner, r); return np.stack([np.cos(a) * q, np.sin(a) * q], 1)
def heart(r=.05, n=22): t = np.linspace(0, 2 * np.pi, n, endpoint=False); return np.stack([16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)], 1) * r / 16
def disc(r=.05, n=18, sx=1.): t = np.linspace(0, 2 * np.pi, n, endpoint=False); return np.stack([np.cos(t) * r * sx, np.sin(t) * r], 1)

# --- The set ----------------------------------------------------------------------------------
_lib = None
def baker():
    global _lib
    if _lib: return _lib
    so = os.path.join(tempfile.gettempdir(), f"room-bake-{int(os.path.getmtime(os.path.join(HERE, 'bake.c')))}.so")
    if not os.path.exists(so): subprocess.check_call(["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", "-shared", "-fPIC", os.path.join(HERE, "bake.c"), "-o", so, "-lm"])
    _lib = ctypes.CDLL(so); return _lib

class Set:
    LEVELS = 47  # steps of light
    DARK = .0  # weaker light than this (square root of its share of the strongest) is left out
    STEP = .0004  # metres
    FIXED = 6  # the first groups have a slot of their own in every vertex; the rest share two slots
    def __init__(s, name, groups):
        """groups: names of the light groups; at most six, plus up to ten that only matter close by."""
        s.name, s.groups = name, groups; s.chunks = {}; s.protos = {}; s.bones = {"": (None, (0, 0, 0))}; s.lights = []; s.meta = dict(spots={}, solids=[], lamps={}, points={}); s.extra = []
        _bones.clear(); _bones[""] = 0
    def chunk(s, name): return s.chunks.setdefault(name, dict(own=[], inst=[]))
    def add(s, m, chunk="main", at=None, yaw=0, bone=None, ghost=False):
        """ghost: does not stop the light while baking (things that will be moved away)."""
        if m is None: return m
        if ghost: m.fl |= GHOST
        if yaw: m.turn(0, yaw, 0)
        if at is not None: m.move(*at)
        if m.n is None: m.crease()
        if bone: m.on(bone)
        s.chunk(chunk)["own"].append(m); return m
    def proto(s, name, m):
        if m.n is None: m.crease()
        s.protos[name] = m; return name
    def put(s, name, at, yaw=0, size=1., tint=None, chunk="main", bone=None, turn=None, up=None):
        """One more copy of a prototype."""
        if name not in s.protos: raise KeyError(name)
        M = rot(0, yaw, 0) if turn is None else rot(*turn)
        if up is not None: q = Mesh(np.eye(3), [[0, 1, 2]], n=np.eye(3)).aim(up); M = q.n.T @ rot(0, yaw, 0)
        k = np.array([size] * 3 if np.isscalar(size) else size, np.float32); s.chunk(chunk)["inst"].append((name, (M * k[None]).astype(np.float32), np.array(at, np.float32), np.ones(3, np.float32) if tint is None else hexc(tint), bone_id(bone or "")))
    def bone(s, name, at, parent=None): bone_id(name); s.bones[name] = (parent, tuple(float(x) for x in at)); return name
    def spot(s, name, x, y, z, yaw=0.): s.meta["spots"][name] = [round(float(v), 3) for v in (x, y, z, np.radians(yaw))]
    def solid(s, x, z, r=None, hx=None, hz=None, yaw=0., y0=0., y1=1.):
        q = dict(x=x, z=z, y0=y0, y1=y1); q.update(dict(r=r) if r else dict(hx=hx, hz=hz, yaw=float(np.radians(yaw)))); s.meta["solids"].append({k: round(float(v), 3) for k, v in q.items()})
    # Lights for the bake
    def lamp(s, group, pos, power, size=.05, soft=.02): s.lights.append([0, *pos, size, 0, -1, 0, 0, 0, 0, 0, 0, 0, power, s.groups.index(group), 0, soft])
    def cone(s, group, pos, d, power, angle=60, size=.05, soft=.02): d = np.array(d, float); d /= np.linalg.norm(d); s.lights.append([3, *pos, size, *d, 0, 0, 0, 0, 0, 0, power, s.groups.index(group), np.cos(np.radians(angle)), soft])
    def pane(s, group, pos, d, u, v, power, soft=.05): d = np.array(d, float); d /= np.linalg.norm(d); s.lights.append([1, *pos, 0, *d, *u, *v, power, s.groups.index(group), 0, soft])
    def sun(s, group, d, power, size=.03): d = np.array(d, float); d /= np.linalg.norm(d); s.lights.append([2, 0, 0, 0, size, *d, 0, 0, 0, 0, 0, 0, power, s.groups.index(group), 0, 0])

    def expand(s):
        """Everything in place, in the order the game will rebuild it."""
        out = []
        for name, ch in s.chunks.items():
            ms = [join(ch["own"])] if ch["own"] else []
            ch["ownmesh"] = ms[0] if ms else None
            for p, M, t, tint, b in ch["inst"]:
                q = s.protos[p].copy(); q.v = q.v @ M.T + t; q.n = q.n @ np.linalg.inv(M); q.n /= np.linalg.norm(q.n, axis=1, keepdims=True) + 1e-12; q.c = q.c * (1 - q.t[:, None]) + q.c * tint * q.t[:, None]
                if np.linalg.det(M) < 0: q.f = q.f[:, ::-1]
                ms.append(q)
            out.append((name, ms))
        return out
    def probes(s, xs, zs, y=.7):
        """Where people walk: how much of every group arrives from above and from below. y: one height, or one per storey."""
        s.probe = (list(xs), list(zs), [float(v) for v in np.atleast_1d(y)]); return s
    def bake(s, spp=16, bounces=3, per=3, env=0., env_group=None, weights=None, ao=.45, blur=2, only=None):
        t0 = time.time(); ex = s.expand(); allm = [m for _, ms in ex for m in ms]; full = allm + s.extra; ng = len(s.groups)
        V = np.concatenate([m.v[m.f].reshape(-1, 9) for m in full]); fl = np.concatenate([m.fl for m in full]); alb = np.concatenate([(m.c[m.f].mean(1)) for m in full]) ** 2.2
        flags = ((fl & TWO) > 0) * 1 + ((fl & (GHOST | GLASS)) > 0) * 2
        P, D, W = [], [], []
        for m in allm:
            n = len(m.v); cv = m.f.ravel(); cf = np.repeat(np.arange(len(m.f)), 3); o = np.argsort(cv, kind="stable"); cnt = np.bincount(cv, minlength=n); st = np.cumsum(cnt) - cnt
            for k in range(per):
                j = cf[o[np.minimum(st + (R.random(n) * cnt).astype(int), len(o) - 1)]]; a = m.v[m.f[j]]; w = R.dirichlet((1, 1, 1), n) if k else np.full((n, 3), 1 / 3); q = (a * w[..., None]).sum(1); t = .30 if k else .08; d = q - m.v; L = np.linalg.norm(d, axis=1, keepdims=True); d = d * np.minimum(1, .12 / np.maximum(L * t, 1e-9)) * t
                P.append(m.v + d + m.n * .0035); D.append(m.n)
        npb = 0
        if getattr(s, "probe", None):
            xs, zs, ys = s.probe; U = np.array([[x, y, z] for y in ys for z in zs for x in xs], np.float32); reps = 24; dirs = [(0, 1, 0), (0, .3, 1), (0, .3, -1), (1, .3, 0), (-1, .3, 0), (0, -1, 0)]
            for d in dirs: d = np.array(d, np.float32) / np.linalg.norm(d); P.append(np.repeat(U, reps, 0) + R.normal(0, .06, (len(U) * reps, 3))); D.append(np.tile(d, (len(U) * reps, 1)))
            npb = len(U) * reps * len(dirs)
        P, D = np.concatenate(P).astype(np.float32), np.concatenate(D).astype(np.float32); L = np.array(s.lights, np.float32).reshape(-1, 18); gw = np.ones(ng, np.float32) if weights is None else np.array([weights.get(g, 1.) for g in s.groups], np.float32)
        import hashlib # an unchanged room keeps its light: baking takes minutes
        key = hashlib.md5(b"".join([V.tobytes(), alb.tobytes(), flags.astype(np.int32).tobytes(), P.tobytes(), L.tobytes(), repr((spp, bounces, env, ao, ng)).encode()])).hexdigest(); keep = os.path.join(tempfile.gettempdir(), f"room-light-{s.name}-{key}.npy")
        out = np.zeros((len(P), ng + 5), np.float32); lib = baker(); fp = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); V = np.ascontiguousarray(V, np.float32); alb = np.ascontiguousarray(alb, np.float32); flags = np.ascontiguousarray(flags, np.int32)
        if os.path.exists(keep): out = np.load(keep)
        else: lib.bake(len(V), fp(V), fp(alb), flags.ctypes.data_as(ctypes.POINTER(ctypes.c_int)), len(P), fp(P), fp(D), len(L), fp(L), ng, fp(gw), ctypes.c_float(env), -1 if env_group is None else s.groups.index(env_group), int(spp), int(bounces), ctypes.c_float(ao), 1234, fp(out)); np.save(keep, out)
        at = 0; s.lit = []
        for m in allm:
            n = len(m.v); q = out[at:at + n * per].reshape(per, n, -1); at += n * per; ok = (q[..., -1] < .28).astype(np.float32) + 1e-5; r = (q * ok[..., None]).sum(0) / ok.sum(0)[:, None]; bad = ok.max(0) < .5
            r = s.settle(m, r, bad, blur); s.lit.append(r)
        if npb: q = out[-npb:].reshape(len(dirs), -1, reps, ng + 5)[..., :ng].mean(2); up, dn = q[:5].mean(0), q[5]; s.meta["probes"] = dict(x=[round(float(v), 3) for v in xs], z=[round(float(v), 3) for v in zs], **(dict(y=[round(v, 3) for v in ys]) if len(ys) > 1 else {}), up=[[round(float(v), 4) for v in r] for r in up], down=[[round(float(v), 4) for v in r] for r in dn])
        s.ex = ex; print(f"  light: {len(V)} tris, {len(P)} points, {len(L)} lamps, {time.time() - t0:.0f} s"); return s
    def see(s, cams, solid, leave=()):
        """Which triangles of every mesh can be seen from any of these places, with their neighbours, so that no edge is
        ever missing. solid: chunks that can hide something (if they stand still); leave: chunks that always count as seen."""
        ms = [(n, m) for n, q in s.ex for m in q]; V = np.ascontiguousarray(np.concatenate([m.v[m.f].reshape(-1, 9) for _, m in ms]), np.float32); cams = np.ascontiguousarray(cams, np.float32); F = []
        for n, m in ms:
            still = m.b[m.f].max(1) == 0; covers = still & (n in solid) & ((m.fl & (GHOST | GLASS | SKIP)) == 0); F.append(((m.fl & TWO) > 0) * 1 + ~covers * 2 + (~still | (n in leave)) * 4)
        F = np.ascontiguousarray(np.concatenate(F), np.int32); import hashlib; keep = os.path.join(tempfile.gettempdir(), f"room-look-{s.name}-{hashlib.md5(V.tobytes() + F.tobytes() + cams.tobytes()).hexdigest()}.npy"); out = np.zeros(len(V), np.uint8)
        if os.path.exists(keep): out = np.load(keep)
        else: fp = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); baker().look(len(V), fp(V), F.ctypes.data_as(ctypes.POINTER(ctypes.c_int)), len(cams), fp(cams), out.ctypes.data_as(ctypes.POINTER(ctypes.c_ubyte))); np.save(keep, out)
        at = 0; seen = []
        for _, m in ms: q = out[at:at + len(m.f)] > 0; at += len(m.f); near = np.zeros(len(m.v), bool); near[m.f[q]] = True; seen.append(q | (near[m.f].sum(1) > 1))
        return seen
    def look(s, cams, solid, leave=()):
        """Leaves out what no lens can ever see: undersides, and backs against a wall. solid: chunks that are always
        there; leave: chunks that stay whole, because they cast shadows."""
        t0 = time.time(); s.seen = s.see(cams, solid, leave); print(f"  look: {sum(map(len, s.seen))} tris, {int(sum((~q).sum() for q in s.seen))} left out, {len(cams)} places, {time.time() - t0:.0f} s"); return s
    def shade(s, dirs, chunks, solid, big=.03):
        """Leaves out of the shadow map what the sun never touches first: it has no shadow of its own. dirs: where the sun
        can stand; chunks: those with a shadow; solid: those of them that are always there. Big triangles stay."""
        t0 = time.time(); seen = s.see(np.asarray(dirs, np.float32) * 400, solid); k = 0; lit = {}; n = 0
        for name, ms in s.ex:
            own = s.chunks[name]["ownmesh"] is not None
            for i, m in enumerate(ms):
                q = seen[k]; k += 1
                if name not in chunks: continue
                e = m.v[m.f]; q = q | (np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) > 2 * big)
                if own and i == 0: m.fl[~q] |= NOCAST; n += int((~q).sum())
                else: p = s.chunks[name]["inst"][i - own][0]; lit[p] = lit[p] | q if p in lit else q
        for p, q in lit.items(): s.protos[p].fl[~q] |= NOCAST
        print(f"  shade: {n} triangles and parts of {len(lit)} copied things need no shadow, {time.time() - t0:.0f} s"); return s

    @staticmethod
    def balls(ms, cell=2.4):
        """Where a chunk is, as small balls [x, y, z, r]: so the game can tell whether the lens sees any of it."""
        E = np.concatenate([m.v[m.f] for m in ms]); moves = np.concatenate([m.b[m.f].max(1) > 0 for m in ms]); w = np.unique(np.floor(E.mean(1) / cell).astype(int), axis=0, return_inverse=True)[1].ravel(); out = []
        for k in range(w.max() + 1): q = E[w == k].reshape(-1, 3); c = np.round((q.min(0) + q.max(0)) / 2, 1); out.append([round(float(v), 1) for v in (*c, np.linalg.norm(q - c, axis=1).max() + (1. if moves[w == k].any() else .3))])
        return out
    @staticmethod
    def settle(m, r, bad, blur):
        """Smooths noise along the surface and fills points that lie inside something else."""
        lo = m.v.min(0); q = np.round((m.v - lo) / max((m.v.max(0) - lo).max(), 1e-6) * 2e5).astype(np.int64); _, w = np.unique(q[:, 0] * 1000003 * 1000003 + q[:, 1] * 1000003 + q[:, 2], return_inverse=True); w = w.ravel()
        e = np.concatenate([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]); a, b = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]])
        k = np.einsum("ij,ij->i", m.n[a], m.n[b]) > .86; a2, b2 = a[k], b[k]; good = (~bad).astype(np.float32); n = len(m.v)
        # Two points in the same place that face the same way are one point: no seam down the middle of a sheet
        nw = int(w.max()) + 1; mean = np.stack([np.bincount(w, m.n[:, i], nw) for i in range(3)], 1); mean /= np.linalg.norm(mean, axis=1, keepdims=True) + 1e-9; one = (np.einsum("ij,ij->i", mean[w], m.n) > .93).astype(np.float32); cnt = np.bincount(w, one, nw); twin = (one > 0) & (cnt[w] > 1.5)
        def weld(v):
            if twin.any(): g = np.stack([np.bincount(w, v[:, i] * one, nw) for i in range(v.shape[1])], 1) / np.maximum(cnt, 1)[:, None]; v = v.copy(); v[twin] = g[w[twin]]
            return v
        def avg(v, wgt, A, B): ws = np.bincount(A, wgt[B], n); return np.stack([np.bincount(A, v[B, i] * wgt[B], n) for i in range(v.shape[1])], 1), ws
        for _ in range(12):
            if good.all(): break
            sm, ws = avg(r, good, a, b); new = (good < .5) & (ws > 0); r[new] = sm[new] / ws[new, None]; good = np.maximum(good, new)
        r = weld(r)
        for _ in range(blur): sm, ws = avg(r, np.ones(n, np.float32), a2, b2); r = weld((r * 1.5 + sm / np.maximum(ws, 1)[:, None] * 1.5) / 3 * (ws > 0)[:, None] + r * (ws == 0)[:, None])
        return r

    def write(s, path, tint=.75, only=None, skip=()):
        """only / skip: names of chunks; a second file then shares joints and light groups with the first."""
        ng = len(s.groups); fx = min(s.FIXED, ng); lit = np.concatenate(s.lit); gain = np.maximum(np.array([np.percentile(lit[:, g], 99.7) for g in range(ng)]), 1e-4) * 1.15
        def calm(v, tol=.95):
            """Whole numbers that stay the same as long as they are nearly right: packs much better."""
            o = np.zeros(v.shape, np.uint8)
            for c in range(v.shape[1]):
                last = -9; col = v[:, c].tolist(); r = []
                for x in col:
                    if x - last > tol or last - x > tol: last = int(x + .5)
                    r.append(last)
                o[:, c] = r
            return o
        def pairs(e, eps=.012):
            """Local groups: the two strongest per vertex, but the same two as long as nobody can see the difference."""
            q = e * e; w = np.arange(len(q)); top = np.argsort(-q, 1)[:, :2]; tot = q.sum(1); rest = (tot - q[w, top[:, 0]] - q[w, top[:, 1]]).tolist(); tot = tot.tolist(); A, B = np.zeros(len(q), np.int64), np.zeros(len(q), np.int64); a, b = 0, 1
            for i, (r, (x, y)) in enumerate(zip(q.tolist(), top.tolist())):
                if tot[i] - r[a] - r[b] - rest[i] > eps: a, b = (y, x) if x == b or y == a else (x, y)
                A[i], B[i] = a, b
            return A, B
        def enc(r):
            q = np.sqrt(np.clip(r[:, :ng] / gain, 0, 1)); q[q < s.DARK] = 0; o = np.zeros((len(r), 10), np.uint8); o[:, :fx] = calm(q[:, :fx] * s.LEVELS)
            if ng > fx:
                e = q[:, fx:]; a, b = pairs(e); w = np.arange(len(e)); o[:, 6:8] = calm(np.stack([e[w, a], e[w, b]], 1) * s.LEVELS); o[:, 9] = a * 16 + b
            o[:, 8:9] = calm(np.clip(r[:, ng + 3:ng + 4], 0, 1) * s.LEVELS, 1.7); return o
        def bounce(r):
            c = r[:, ng:ng + 3]; l = np.maximum(c @ [.3, .59, .11], 1e-5); return np.clip(c / l[:, None], .4, 1.8) ** (tint / 2.2)
        parts, protos, light, inst, chunks = [], {}, [], [], []; at = 0; k = 0; drawn = 0
        want = lambda n: n not in skip and (only is None or n in only); used = {i[0] for n, c in s.chunks.items() if want(n) for i in c["inst"]}
        def thin(m, seen):
            """Without the triangles nobody sees, and the points only they needed."""
            if seen is None or seen.all(): return m, slice(None)
            m = m.copy(); m.f, m.fl = m.f[seen], m.fl[seen]; u = np.unique(m.f); new = np.zeros(len(m.v), np.int32); new[u] = np.arange(len(u)); m.f = new[m.f]; m.take(u); return m, u
        looked = getattr(s, "seen", None); some = {}; q = 0 # a copied thing keeps what is seen of any of its copies
        for name, ms in s.ex:
            q += s.chunks[name]["ownmesh"] is not None
            for i in s.chunks[name]["inst"]:
                if looked: some[i[0]] = some[i[0]] | looked[q] if i[0] in some else looked[q].copy()
                q += 1
        rows = {}
        for n, m in s.protos.items():
            if n in used: protos[n] = len(parts); m, rows[n] = thin(m, some.get(n)); parts.append(m)
        for name, ms in s.ex:
            if not want(name): k += len(ms); continue
            ch = s.chunks[name]; own = -1; first = len(inst); j = 0
            if ch["ownmesh"] is not None: m = ch["ownmesh"].copy(); m.c = np.clip(m.c * bounce(s.lit[k]), 0, 1); own = len(parts); m, u = thin(m, looked and looked[k]); parts.append(m); light.append(enc(s.lit[k][u])); k += 1; drawn += m.tris
            for p, M, t, tc, b in ch["inst"]: b3 = bounce(s.lit[k]).mean(0); inst.append([protos[p], *M.ravel(), *t, *tc, b, *b3]); light.append(enc(s.lit[k][rows[p]])); k += 1; drawn += parts[protos[p]].tris
            chunks.append(dict(name=name, own=own, inst=[first, len(inst) - first], balls=s.balls(ms)))
        layer = lambda fl: np.where(fl & SHEET, 5, np.where(fl & GLASS, 4, np.where(fl & TWO, np.where(fl & NOCAST, 3, 2), np.where(fl & NOCAST, 0, 1))))
        P, N, C, UV, MT, I, table, ends = [], [], [], [], [], [], [], [0]; vo = io = 0
        for m in parts:
            keep = (m.fl & SKIP) == 0; f, la = m.f[keep], layer(m.fl[keep]); o = np.argsort(la, kind="stable"); f = f[o]; cnt = np.bincount(la, minlength=6); table.append([vo, len(m.v), io, *[int(x) for x in cnt]]); vo += len(m.v); io += len(f); ends.append(vo)
            P.append(m.v); N.append(m.n); C.append(np.concatenate([m.c, m.t[:, None]], 1)); UV.append(m.uv); MT.append(np.stack([m.k, np.clip(m.g * 255, 0, 255), np.clip(m.p * 255, 0, 255), m.b], 1)); I.append(f)
        P, N, C, UV, MT, I = map(np.concatenate, (P, N, C, UV, MT, I)); lo = P.min(0); sc = float((P.max(0) - lo).max()); u8 = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
        top = max(2000, int(np.ceil(sc / s.STEP))); top = min(top, 65535)
        whole = np.round((P - lo) / sc * top).astype(np.int64)
        def unexpected():
            """Normals: only where they differ from what the triangles suggest (seams). The game does the same sum."""
            out = np.zeros((len(P), 3)); at = 0
            for (v0, vn, f0, *cnt) in table: f = I[f0:f0 + sum(cnt)] + v0; a, b, c = whole[f[:, 0]], whole[f[:, 1]], whole[f[:, 2]]; n = np.cross(b - a, c - a).astype(np.float64); [np.add.at(out, f[:, k], n) for k in range(3)]
            l = np.sqrt((out * out).sum(1)); d = np.round(N * 31) - np.floor(out / np.where(l > 0, l, 1)[:, None] * 31 + .5); d[np.abs(d).max(1) <= 2] = 0; return d.astype(np.int8)
        paint = np.concatenate([calm(np.clip(C[a:b] * 63, 0, 63), 1.1) for a, b in zip(ends[:-1], ends[1:])])
        secs = dict(position=whole.astype("<u2"), normal=unexpected(), color=paint, uv=np.clip(np.round(UV * 1024) * 2, -32766, 32766).astype("<i2"), mat=u8(MT), index=I.astype("<u4"), light=np.concatenate(light), inst=np.array(inst, "<f4").reshape(len(inst), 20))
        names = sorted(_bones, key=_bones.get); body = b""; head = dict(name=s.name, count=len(P), index=len(I) * 3, lo=[round(float(x), 5) for x in lo], scale=sc, steps=top, levels=s.LEVELS, parts=table, chunks=chunks, bones=[[n, *(s.bones[n][:1]), [round(x, 4) for x in s.bones[n][1]]] for n in names], groups=s.groups, gain=[round(float(x), 5) for x in gain], meta=s.meta if only is None else {}, sections={})
        for key, a in secs.items():
            steps = key in ("position", "uv", "index") # these are stored as differences from row to row
            if not steps: raw = np.ascontiguousarray(a).view(np.uint8).reshape(len(a), -1) if len(a) else np.zeros((0, 1), np.uint8)
            else: d = np.diff(a.astype(np.int64), axis=0, prepend=0); bits = 8 * a.dtype.itemsize; raw = (d & ((1 << bits) - 1)).astype({8: "u1", 16: "<u2", 32: "<u4"}[bits]).view(np.uint8).reshape(len(a), -1)
            b = raw.T.tobytes(); head["sections"][key] = [len(body), raw.shape[1], len(a), str(a.dtype).lstrip("<"), int(steps)]; body += b
            if os.environ.get("SIZES"): print(f"    {key}: {len(b) / 1024:.0f} -> {len(zlib.compress(b, 9)) / 1024:.0f} KB")
        hj = json.dumps(head, separators=(",", ":")).encode(); blob = zlib.compress(struct.pack("<I", len(hj)) + hj + body, 9); open(path, "wb").write(blob)
        print(f"{os.path.basename(path)}: {drawn} tris drawn, {len(I)} stored, {sum(len(l) for l in light)} verts, {len(inst)} copies, {len(names)} joints, {len(blob) / 1024:.0f} KB"); return s
